"""Build 1.0.57 save step: IS SendTasks with UpdateEntityRecordV2 (not Curated) + metadata fixes."""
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


def transform_metadata(block: str, *, object_name: str, http_method: str, operation: str,
                       schema_segment: str, entity_name: str, display_name: str) -> str:
    block = block.replace("GetEntityRecordByIdCurated", object_name)
    block = block.replace("Get Entity Record by ID", display_name)
    block = block.replace('value="GET"', f'value="{http_method}"', 1)
    block = block.replace('"httpMethod":"GET"', f'"httpMethod":"{http_method}"')
    block = block.replace('"operation":"retrieve"', f'"operation":"{operation}"')
    block = block.replace('"operationType":"retrieve"', f'"operationType":"{operation}"')
    block = block.replace("/GetEntityRecord/metadata", f"/{schema_segment}/metadata")
    block = block.replace("/GetEntityRecord", f"/{schema_segment}")
    block = re.sub(
        r'parameterValues":\[\["entityName","DPDPOC"\]\]',
        f'parameterValues":[["entityName","{entity_name}"]]',
        block,
        count=1,
    )
    block = re.sub(
        r'\[\["entityName",\[\{"id":"DPDPOC"',
        f'[["entityName",[{{"id":"{entity_name}"',
        block,
        count=1,
    )
    block = block.replace(
        "Reads an existing record for the selected entity from Data Fabric",
        display_name,
    )
    return block


def make_send_task(task_id, name, object_name, http_method, path, entity_name,
                   schema_segment, operation, body_json, query_json, var_response, var_error,
                   incoming, outgoing):
    block = get_template
    block = block.replace('id="Activity_sNRNNt"', f'id="{task_id}"')
    block = block.replace('name="Get Entity Record by ID"', f'name="{name}"')
    block = block.replace('value="/v2/{entityName}/GetEntityRecord"', f'value="{path}"')
    block = block.replace('value="GetEntityRecordByIdCurated"', f'value="{object_name}"')
    block = transform_metadata(
        block,
        object_name=object_name,
        http_method=http_method,
        operation=operation,
        schema_segment=schema_segment,
        entity_name=entity_name,
        display_name=name,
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
        r'          <uipath:output name="response".*?<uipath:output name="Error" type="jsonSchema" source="=Error" var="error6" />',
        outputs,
        block,
        count=1,
        flags=re.DOTALL,
    )
    block = re.sub(
        r"      <bpmn:incoming>.*?</bpmn:incoming>\s*      <bpmn:outgoing>.*?</bpmn:outgoing>",
        f"      <bpmn:incoming>{incoming}</bpmn:incoming>\n      <bpmn:outgoing>{outgoing}</bpmn:outgoing>",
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
    "UpdateEntityRecordV2",
    "PATCH",
    "/v2/{entityName}/UpdateEntityRecord",
    "DPDPOC",
    "UpdateEntityRecord",
    "update",
    update_body,
    update_query,
    "updatePocResponse",
    "error7",
    "edge_Activity_d2mGAD-Activity_updatePOC",
    "edge_Activity_updatePOC-Gateway_flagCreate",
)
create_task = make_send_task(
    "Activity_createFlag",
    "Create DPDVehicleFlags record",
    "CreateEntityRecordCurated",
    "POST",
    "/v2/{entityName}/CreateEntityRecord",
    "DPDVehicleFlags",
    "CreateEntityRecord",
    "create",
    create_body,
    None,
    "createFlagResponse",
    "error8",
    "edge_Gateway_flagCreate-Activity_createFlag",
    "edge_Activity_createFlag-Event_SrMwa9",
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
    r"    <bpmn:scriptTask id=\"Activity_updatePOC\".*?</bpmn:scriptTask>\n"
    r"    <bpmn:exclusiveGateway id=\"Gateway_flagCreate\".*?</bpmn:exclusiveGateway>\n"
    r"    <bpmn:scriptTask id=\"Activity_createFlag\".*?</bpmn:scriptTask>",
    replacement.rstrip(),
    text,
    count=1,
    flags=re.DOTALL,
)

if 'id="updatePocResponse"' not in text:
    text = text.replace(
        '<uipath:inputOutput id="pocStatus"',
        '<uipath:inputOutput id="updatePocResponse" name="response" type="jsonSchema" elementId="Activity_updatePOC" />\n'
        '        <uipath:inputOutput id="createFlagResponse" name="response" type="jsonSchema" elementId="Activity_createFlag" />\n'
        '        <uipath:inputOutput id="error7" name="Error" type="jsonSchema" elementId="Activity_updatePOC">'
        '<![CDATA[{"type":"object","properties":{"code":{"type":"string"},"message":{"type":"string"},'
        '"detail":{"type":"string"},"category":{"type":"string"},"status":{"type":"number"},'
        '"element":{"type":"string"}}}]]></uipath:inputOutput>\n'
        '        <uipath:inputOutput id="error8" name="Error" type="jsonSchema" elementId="Activity_createFlag">'
        '<![CDATA[{"type":"object","properties":{"code":{"type":"string"},"message":{"type":"string"},'
        '"detail":{"type":"string"},"category":{"type":"string"},"status":{"type":"number"},'
        '"element":{"type":"string"}}}]]></uipath:inputOutput>\n'
        '        <uipath:inputOutput id="pocStatus"',
        1,
    )

# Remove old scriptTask variable declarations if still present
for old in ("pocStatus", "pocFraudFlag", "pocFleetManagerNote", "flagRelatedId", "flagRecordId",
            "flagType", "flagStatus", "flagSeverity", "flagScore", "flagDesc", "flagAction",
            "flagAssignee", "flagDate", "flagCarReg"):
    text = re.sub(
        rf'\s*<uipath:inputOutput id="{old}".*?elementId="Activity_(updatePOC|createFlag)" />\n',
        "\n",
        text,
    )

bpmn_path.write_text(text, encoding="utf-8")
print("Wrote", bpmn_path)
