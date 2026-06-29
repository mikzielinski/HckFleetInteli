"""Replace ScriptTask save step with Update/Create EntityRecord SendTasks."""
from pathlib import Path
import re

bpmn_path = Path(__file__).parent / "Agentic Process" / "Process.bpmn"
text = bpmn_path.read_text(encoding="utf-8")

get_match = re.search(
    r'(    <bpmn:sendTask id="Activity_sNRNNt" name="Get Entity Record by ID">.*?</bpmn:sendTask>)',
    text,
    re.DOTALL,
)
if not get_match:
    raise SystemExit("GetEntityRecord template not found")
get_template = get_match.group(1)


def make_send_task(
    task_id,
    name,
    object_name,
    http_method,
    path,
    entity_name,
    body_json,
    query_json,
    var_response,
    var_error,
):
    block = get_template
    block = block.replace('id="Activity_sNRNNt"', f'id="{task_id}"')
    block = block.replace('name="Get Entity Record by ID"', f'name="{name}"')
    block = block.replace('value="GET"', f'value="{http_method}"')
    block = block.replace('value="/v2/{entityName}/GetEntityRecord"', f'value="{path}"')
    block = block.replace('value="GetEntityRecordByIdCurated"', f'value="{object_name}"')
    block = block.replace('"objectName":"GetEntityRecordByIdCurated"', f'"objectName":"{object_name}"')
    block = block.replace('"path":"/v2/{entityName}/GetEntityRecord"', f'"path":"{path}"')
    block = block.replace('"httpMethod":"GET"', f'"httpMethod":"{http_method}"')
    op = "create" if "Create" in object_name else "update"
    block = block.replace('"operation":"retrieve"', f'"operation":"{op}"')
    block = block.replace("GetEntityRecordByIdCurated", object_name)
    block = block.replace("Get Entity Record by ID", name)
    block = block.replace(
        "Reads an existing record for the selected entity from Data Fabric",
        "Writes a record in Data Fabric",
    )
    block = block.replace(
        "Get-Entity-Record-By-ID",
        object_name.replace("Curated", "").replace("EntityRecord", "-Entity-Record"),
    )
    block = re.sub(
        r'\[\["entityName",\[\{"id":"DPDPOC"',
        f'[["entityName",[{{"id":"{entity_name}"',
        block,
        count=1,
    )
    block = re.sub(
        r'parameterValues":\[\["entityName","DPDPOC"\]\]',
        f'parameterValues":[["entityName","{entity_name}"]]',
        block,
        count=1,
    )

    inputs = (
        f'          <uipath:input name="pathParameters" type="json" target="pathParameters">'
        f'<![CDATA[{{"entityName":"{entity_name}"}}]]></uipath:input>\n'
    )
    if query_json:
        inputs += (
            f'          <uipath:input name="queryParameters" type="json" target="queryParameters">'
            f"<![CDATA[{query_json}]]></uipath:input>\n"
        )
    if body_json:
        inputs += (
            f'          <uipath:input name="body" type="json" target="body">'
            f"<![CDATA[{body_json}]]></uipath:input>\n"
        )

    block = re.sub(
        r'<uipath:input name="pathParameters" type="json" target="pathParameters"><!\[CDATA\[\{"entityName":"DPDPOC"\}\]\]></uipath:input>\s*'
        r'<uipath:input name="queryParameters" type="json" target="queryParameters"><!\[CDATA\[\{"recordId":"=Guid\.Parse\(vars\.inRecordId\)","expansionLevel":3\}\]\]></uipath:input>',
        inputs.rstrip() + "\n",
        block,
        count=1,
    )

    outputs = (
        f'          <uipath:output name="response" type="jsonSchema" source="=response" var="{var_response}" />\n'
        f'          <uipath:output name="Error" type="jsonSchema" source="=Error" var="{var_error}" />'
    )
    block = re.sub(
        r"          <uipath:output name=\"response\".*?<uipath:output name=\"Error\" type=\"jsonSchema\" source=\"=Error\" var=\"error6\" />",
        outputs,
        block,
        count=1,
        flags=re.DOTALL,
    )
    block = re.sub(
        r"      <bpmn:incoming>.*?</bpmn:incoming>\s*      <bpmn:outgoing>.*?</bpmn:outgoing>",
        "      <bpmn:incoming>__IN__</bpmn:incoming>\n      <bpmn:outgoing>__OUT__</bpmn:outgoing>",
        block,
        count=1,
        flags=re.DOTALL,
    )
    return block


update_body = (
    '{"Status":"=js:vars.decision === \'AUTO-REJECT\' ? \'Rejected\' : '
    "(vars.decision === 'MANUAL-REVIEW' ? 'Under Review' : 'Approved')\","
    '"FraudFlag":"=js:vars.decision === \'AUTO-APPROVE\' ? \'false\' : \'true\'",'
    '"FleetManagerNote":"=vars.fleetManagerNote"}'
)
update_query = '{"recordId":"=Guid.Parse(vars.inRecordId)"}'

create_body = (
    '{"RelatedCostRecordID":"=vars.inRecordId","RecordID":"=vars.inRecordId",'
    '"FlagType":"=js:vars.decision === \'AUTO-REJECT\' ? \'UnauthorizedService\' : \'SuspiciousDocument\'",'
    '"FlagStatus":"=js:vars.decision === \'AUTO-REJECT\' ? \'Rejected\' : '
    "(Number(vars.combinedScore) >= 80 ? 'Escalated' : 'Under Review')\","
    '"Severity":"=js:({low:\'Low\',medium:\'Medium\',high:\'High\',critical:\'Critical\'})'
    "[String(vars.riskLevel||'low').toLowerCase()] || 'Low'\","
    '"AIConfidenceScore":"=vars.combinedScore","Description":"=vars.fleetManagerNote",'
    '"RequiresAction":"Place expense on hold pending manager approval and document review.",'
    '"AssignedTo":"Fleet Manager","FllagedatDate":"=js:new Date().toISOString().slice(0,10)",'
    '"CarRegistration":"=vars.carRegistrationNum"}'
)

update_task = make_send_task(
    "Activity_updatePOC",
    "Update DPDPOC record",
    "UpdateEntityRecordCurated",
    "PATCH",
    "/v2/{entityName}/UpdateEntityRecord",
    "DPDPOC",
    update_body,
    update_query,
    "updatePocResponse",
    "error7",
)
create_task = make_send_task(
    "Activity_createFlag",
    "Create DPDVehicleFlags record",
    "CreateEntityRecordCurated",
    "POST",
    "/v2/{entityName}/CreateEntityRecord",
    "DPDVehicleFlags",
    create_body,
    None,
    "createFlagResponse",
    "error8",
)

update_task = update_task.replace("__IN__", "edge_Activity_d2mGAD-Activity_updatePOC").replace(
    "__OUT__", "edge_Activity_updatePOC-Gateway_flagCreate"
)
create_task = create_task.replace("__IN__", "edge_Gateway_flagCreate-Activity_createFlag").replace(
    "__OUT__", "edge_Activity_createFlag-Event_SrMwa9"
)

replacement = (
    update_task
    + "\n    <bpmn:exclusiveGateway id=\"Gateway_flagCreate\" name=\"Create flag?\">\n"
    + "      <bpmn:incoming>edge_Activity_updatePOC-Gateway_flagCreate</bpmn:incoming>\n"
    + "      <bpmn:outgoing>edge_Gateway_flagCreate-Activity_createFlag</bpmn:outgoing>\n"
    + "      <bpmn:outgoing>edge_Gateway_flagCreate-Event_SrMwa9</bpmn:outgoing>\n"
    + "    </bpmn:exclusiveGateway>\n"
    + create_task
    + "\n"
)

text = re.sub(
    r"    <bpmn:scriptTask id=\"Activity_saveDF\".*?</bpmn:scriptTask>\n",
    replacement,
    text,
    count=1,
    flags=re.DOTALL,
)

# Variables
text = text.replace('elementId="Activity_saveDF"', 'elementId="Activity_updatePOC"', 3)
if 'id="updatePocResponse"' not in text:
    text = text.replace(
        '<uipath:inputOutput id="error7"',
        '<uipath:inputOutput id="updatePocResponse" name="response" type="jsonSchema" elementId="Activity_updatePOC" />\n'
        '        <uipath:inputOutput id="createFlagResponse" name="response" type="jsonSchema" elementId="Activity_createFlag" />\n'
        '        <uipath:inputOutput id="error8" name="Error" type="jsonSchema" elementId="Activity_createFlag">'
        '<![CDATA[{"type":"object","properties":{"code":{"type":"string"},"message":{"type":"string"},'
        '"detail":{"type":"string"},"category":{"type":"string"},"status":{"type":"number"},'
        '"element":{"type":"string"}}}]]></uipath:inputOutput>\n'
        '        <uipath:inputOutput id="error7"',
        1,
    )
text = text.replace(
    'id="flagRecord" name="flagRecord" type="json" elementId="Activity_updatePOC"',
    'id="flagRecord" name="flagRecord" type="json" elementId="Activity_createFlag"',
)

# Sequence flows
text = text.replace(
    '    <bpmn:sequenceFlow id="edge_Activity_d2mGAD-Activity_saveDF" sourceRef="Activity_d2mGAD" targetRef="Activity_saveDF" />\n'
    '    <bpmn:sequenceFlow id="edge_Activity_saveDF-Event_SrMwa9" sourceRef="Activity_saveDF" targetRef="Event_SrMwa9" />',
    '    <bpmn:sequenceFlow id="edge_Activity_d2mGAD-Activity_updatePOC" sourceRef="Activity_d2mGAD" targetRef="Activity_updatePOC" />\n'
    '    <bpmn:sequenceFlow id="edge_Activity_updatePOC-Gateway_flagCreate" sourceRef="Activity_updatePOC" targetRef="Gateway_flagCreate" />\n'
    '    <bpmn:sequenceFlow id="edge_Gateway_flagCreate-Activity_createFlag" name="Reject or review" sourceRef="Gateway_flagCreate" targetRef="Activity_createFlag">\n'
    '      <bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">=js:vars.decision === \'AUTO-REJECT\' || vars.decision === \'MANUAL-REVIEW\'</bpmn:conditionExpression>\n'
    '    </bpmn:sequenceFlow>\n'
    '    <bpmn:sequenceFlow id="edge_Gateway_flagCreate-Event_SrMwa9" name="Approve" sourceRef="Gateway_flagCreate" targetRef="Event_SrMwa9" />\n'
    '    <bpmn:sequenceFlow id="edge_Activity_createFlag-Event_SrMwa9" sourceRef="Activity_createFlag" targetRef="Event_SrMwa9" />',
)

# End event incoming
text = text.replace(
    '      <bpmn:incoming>edge_Activity_saveDF-Event_SrMwa9</bpmn:incoming>',
    '      <bpmn:incoming>edge_Gateway_flagCreate-Event_SrMwa9</bpmn:incoming>\n'
    '      <bpmn:incoming>edge_Activity_createFlag-Event_SrMwa9</bpmn:incoming>',
)

# Diagram
text = text.replace('S_Activity_saveDF', 'S_Activity_updatePOC')
text = text.replace('bpmnElement="Activity_saveDF"', 'bpmnElement="Activity_updatePOC"')
text = text.replace('edge_Activity_d2mGAD-Activity_saveDF', 'edge_Activity_d2mGAD-Activity_updatePOC')
text = text.replace('edge_Activity_saveDF-Event_SrMwa9', 'edge_Activity_createFlag-Event_SrMwa9')
if "S_Gateway_flagCreate" not in text:
    text = text.replace(
        '      <bpmndi:BPMNShape id="S_Event_SrMwa9"',
        '      <bpmndi:BPMNShape id="S_Gateway_flagCreate" bpmnElement="Gateway_flagCreate">\n'
        '        <dc:Bounds x="1390" y="337.8524843921977" width="50" height="50" />\n'
        '      </bpmndi:BPMNShape>\n'
        '      <bpmndi:BPMNShape id="S_Activity_createFlag" bpmnElement="Activity_createFlag">\n'
        '        <dc:Bounds x="1490" y="322.8524843921977" width="100" height="80" />\n'
        '      </bpmndi:BPMNShape>\n'
        '      <bpmndi:BPMNShape id="S_Event_SrMwa9"',
    )
    text = text.replace(
        '<dc:Bounds x="1450" y="344.8524843921977" width="36" height="36" />',
        '<dc:Bounds x="1630" y="344.8524843921977" width="36" height="36" />',
    )

bpmn_path.write_text(text, encoding="utf-8")
print("Patched", bpmn_path)
