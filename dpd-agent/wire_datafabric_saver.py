"""Replace BPMN.Variables save steps with DataFabricSaver coded agent StartAgentJob."""

import re
from pathlib import Path

BPMN = Path(__file__).parent / "Agentic Process" / "Process.bpmn"
text = BPMN.read_text(encoding="utf-8")

# --- variables: replace old save outputs with DataFabricSaver outputs ---
old_vars = """        <uipath:inputOutput id="pocStatus" name="pocStatus" type="string" elementId="Activity_updatePOC" />
        <uipath:inputOutput id="pocFraudFlag" name="pocFraudFlag" type="string" elementId="Activity_updatePOC" />
        <uipath:inputOutput id="pocFleetManagerNote" name="pocFleetManagerNote" type="string" elementId="Activity_updatePOC" />
        <uipath:inputOutput id="flagType" name="flagType" type="string" elementId="Activity_createFlag" />
        <uipath:inputOutput id="flagStatus" name="flagStatus" type="string" elementId="Activity_createFlag" />"""

new_vars = """        <uipath:inputOutput id="errorSaveDF" name="Error" type="jsonSchema" elementId="Activity_saveDF"><![CDATA[{"type":"object","properties":{"code":{"type":"string"},"message":{"type":"string"},"detail":{"type":"string"},"category":{"type":"string"},"status":{"type":"number"},"element":{"type":"string"}}}]]></uipath:inputOutput>
        <uipath:inputOutput id="saveSuccess" name="success" type="boolean" elementId="Activity_saveDF" />
        <uipath:inputOutput id="savePocUpdateTime" name="pocUpdateTime" type="string" elementId="Activity_saveDF" />
        <uipath:inputOutput id="saveFlagRecordId" name="flagRecordId" type="string" elementId="Activity_saveDF" />
        <uipath:inputOutput id="saveMessage" name="message" type="string" elementId="Activity_saveDF" />"""

if old_vars not in text:
    raise SystemExit("variables block not found")
text = text.replace(old_vars, new_vars)

# remove orphaned flagRecord variable if present
text = text.replace(
    '        <uipath:inputOutput id="flagRecord" name="flagRecord" type="json" elementId="Activity_createFlag" />\n',
    "",
)

# --- bindings ---
binding_insert = """        <uipath:binding id="bDataFabricSaverFolder" name="folderPath" type="string" resource="process" resourceSubType="Agent" resourceKey="DataFabricSaver" propertyAttribute="folderPath" />
        <uipath:binding id="bDataFabricSaverName" name="name" type="string" default="DataFabricSaver" resource="process" resourceSubType="Agent" resourceKey="DataFabricSaver" propertyAttribute="name" />
"""
if "bDataFabricSaverName" not in text:
    text = text.replace(
        '        <uipath:binding id="bRtDomfTN" name="FolderKey"',
        binding_insert + '        <uipath:binding id="bRtDomfTN" name="FolderKey"',
    )

# --- DecisionAgent outgoing ---
text = text.replace(
    "edge_Activity_d2mGAD-Activity_updatePOC",
    "edge_Activity_d2mGAD-Activity_saveDF",
)

# --- replace save block (task + gateway + create flag) ---
save_task = """    <bpmn:serviceTask id="Activity_saveDF" name="DataFabricSaver">
      <bpmn:extensionElements>
        <uipath:activity version="v1">
          <uipath:type value="Orchestrator.StartAgentJob" version="v2" />
          <uipath:context>
            <uipath:input name="name" type="string" value="=bindings.bDataFabricSaverName" />
            <uipath:input name="folderPath" type="string" value="=bindings.bDataFabricSaverFolder" />
            <uipath:input name="_label" type="string" value="Agent" />
            <uipath:inputSchema type="jsonSchema"><![CDATA[{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"recordId":{"type":"string"},"decision":{"type":"string"},"combinedScore":{"type":"string"},"riskLevel":{"type":"string"},"fleetManagerNote":{"type":"string"},"carRegistrationNum":{"type":"string"}},"required":["recordId","decision"]}]]></uipath:inputSchema>
          </uipath:context>
          <uipath:input name="JobArguments" type="json" target="bodyField"><![CDATA[{"recordId":"=vars.inRecordId","decision":"=vars.decision","combinedScore":"=vars.combinedScore","riskLevel":"=vars.riskLevel","fleetManagerNote":"=vars.fleetManagerNote","carRegistrationNum":"=vars.carRegistrationNum"}]]></uipath:input>
          <uipath:output name="Error" type="jsonSchema" source="=Error" var="errorSaveDF" />
          <uipath:output name="success" type="boolean" source="=success" var="saveSuccess" />
          <uipath:output name="pocUpdateTime" type="string" source="=pocUpdateTime" var="savePocUpdateTime" />
          <uipath:output name="flagRecordId" type="string" source="=flagRecordId" var="saveFlagRecordId" />
          <uipath:output name="message" type="string" source="=message" var="saveMessage" />
        </uipath:activity>
      </bpmn:extensionElements>
      <bpmn:incoming>edge_Activity_d2mGAD-Activity_saveDF</bpmn:incoming>
      <bpmn:outgoing>edge_Activity_saveDF-Event_SrMwa9</bpmn:outgoing>
    </bpmn:serviceTask>"""

pattern = (
    r'    <bpmn:task id="Activity_updatePOC".*?'
    r'    <bpmn:task id="Activity_createFlag".*?</bpmn:task>\n'
)
if not re.search(pattern, text, re.DOTALL):
    raise SystemExit("save block pattern not found")
text = re.sub(pattern, save_task + "\n", text, count=1)

# --- sequence flows ---
for old_flow in [
    '    <bpmn:sequenceFlow id="edge_Activity_updatePOC-Gateway_flagCreate" sourceRef="Activity_updatePOC" targetRef="Gateway_flagCreate" />\n',
    '    <bpmn:sequenceFlow id="edge_Gateway_flagCreate-Activity_createFlag" name="Reject or review" sourceRef="Gateway_flagCreate" targetRef="Activity_createFlag">\n      <bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">=js:vars.decision === \'AUTO-REJECT\' || vars.decision === \'MANUAL-REVIEW\'</bpmn:conditionExpression>\n    </bpmn:sequenceFlow>\n',
    '    <bpmn:sequenceFlow id="edge_Gateway_flagCreate-Event_SrMwa9" name="Approve" sourceRef="Gateway_flagCreate" targetRef="Event_SrMwa9" />\n',
    '    <bpmn:sequenceFlow id="edge_Activity_createFlag-Event_SrMwa9" sourceRef="Activity_createFlag" targetRef="Event_SrMwa9" />\n',
]:
    text = text.replace(old_flow, "")

if "edge_Activity_saveDF-Event_SrMwa9" not in text:
    text = text.replace(
        '    <bpmn:sequenceFlow id="edge_Activity_d2mGAD-Activity_saveDF"',
        '    <bpmn:sequenceFlow id="edge_Activity_saveDF-Event_SrMwa9" sourceRef="Activity_saveDF" targetRef="Event_SrMwa9" />\n'
        '    <bpmn:sequenceFlow id="edge_Activity_d2mGAD-Activity_saveDF"',
    )

# --- end event incoming ---
text = text.replace(
    '      <bpmn:incoming>edge_Gateway_flagCreate-Event_SrMwa9</bpmn:incoming>\n'
    '      <bpmn:incoming>edge_Activity_createFlag-Event_SrMwa9</bpmn:incoming>',
    '      <bpmn:incoming>edge_Activity_saveDF-Event_SrMwa9</bpmn:incoming>',
)

# --- diagram shapes ---
text = text.replace('S_Activity_updatePOC', 'S_Activity_saveDF')
text = text.replace('bpmnElement="Activity_updatePOC"', 'bpmnElement="Activity_saveDF"')
text = re.sub(
    r'      <bpmndi:BPMNShape id="S_Gateway_flagCreate".*?</bpmndi:BPMNShape>\n',
    "",
    text,
    count=1,
    flags=re.DOTALL,
)
text = re.sub(
    r'      <bpmndi:BPMNShape id="S_Activity_createFlag".*?</bpmndi:BPMNShape>\n',
    "",
    text,
    count=1,
    flags=re.DOTALL,
)

text = text.replace(
    'BPMNEdge_edge_Activity_d2mGAD-Activity_updatePOC',
    'BPMNEdge_edge_Activity_d2mGAD-Activity_saveDF',
)
text = text.replace(
    'edge_Activity_d2mGAD-Activity_updatePOC',
    'edge_Activity_d2mGAD-Activity_saveDF',
)
text = text.replace(
    'BPMNEdge_edge_Activity_createFlag-Event_SrMwa9',
    'BPMNEdge_edge_Activity_saveDF-Event_SrMwa9',
)
text = text.replace(
    'edge_Activity_createFlag-Event_SrMwa9',
    'edge_Activity_saveDF-Event_SrMwa9',
)

BPMN.write_text(text, encoding="utf-8")
print("BPMN patched: Activity_saveDF -> DataFabricSaver")
