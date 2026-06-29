"""1.0.59: BPMN.Variables on bpmn:Task (registry-correct element) + datafabric targets."""
from pathlib import Path
import re

bpmn_path = Path(__file__).parent / "Agentic Process" / "Process.bpmn"
text = bpmn_path.read_text(encoding="utf-8")

replacement = """    <bpmn:task id="Activity_updatePOC" name="Save DPDPOC to Data Fabric">
      <bpmn:extensionElements>
        <uipath:mapping version="v1">
          <uipath:type value="BPMN.Variables" version="v1" />
          <uipath:output name="Status" type="string" source="=js:vars.decision === 'AUTO-REJECT' ? 'Rejected' : (vars.decision === 'MANUAL-REVIEW' ? 'Under Review' : 'Approved')" var="pocStatus" target="=datafabric.DPDPOC[vars.inRecordId].Status" action="update" />
          <uipath:output name="FraudFlag" type="string" source="=js:vars.decision === 'AUTO-APPROVE' ? 'false' : 'true'" var="pocFraudFlag" target="=datafabric.DPDPOC[vars.inRecordId].FraudFlag" action="update" />
          <uipath:output name="FleetManagerNote" type="string" source="=vars.fleetManagerNote" var="pocFleetManagerNote" target="=datafabric.DPDPOC[vars.inRecordId].FleetManagerNote" action="update" />
        </uipath:mapping>
      </bpmn:extensionElements>
      <bpmn:incoming>edge_Activity_d2mGAD-Activity_updatePOC</bpmn:incoming>
      <bpmn:outgoing>edge_Activity_updatePOC-Gateway_flagCreate</bpmn:outgoing>
    </bpmn:task>
    <bpmn:exclusiveGateway id="Gateway_flagCreate" name="Create flag?">
      <bpmn:incoming>edge_Activity_updatePOC-Gateway_flagCreate</bpmn:incoming>
      <bpmn:outgoing>edge_Gateway_flagCreate-Activity_createFlag</bpmn:outgoing>
      <bpmn:outgoing>edge_Gateway_flagCreate-Event_SrMwa9</bpmn:outgoing>
    </bpmn:exclusiveGateway>
    <bpmn:task id="Activity_createFlag" name="Create DPDVehicleFlags record">
      <bpmn:extensionElements>
        <uipath:mapping version="v1">
          <uipath:type value="BPMN.Variables" version="v1" />
          <uipath:output name="RelatedCostRecordID" type="string" source="=vars.inRecordId" var="flagRelatedId" target="=datafabric.DPDVehicleFlags.RelatedCostRecordID" action="create" />
          <uipath:output name="RecordID" type="string" source="=vars.inRecordId" var="flagRecordId" target="=datafabric.DPDVehicleFlags.RecordID" action="create" />
          <uipath:output name="FlagType" type="string" source="=js:vars.decision === 'AUTO-REJECT' ? 'UnauthorizedService' : 'SuspiciousDocument'" var="flagType" target="=datafabric.DPDVehicleFlags.FlagType" action="create" />
          <uipath:output name="FlagStatus" type="string" source="=js:vars.decision === 'AUTO-REJECT' ? 'Rejected' : (Number(vars.combinedScore) &gt; 79 ? 'Escalated' : 'Under Review')" var="flagStatus" target="=datafabric.DPDVehicleFlags.FlagStatus" action="create" />
          <uipath:output name="Severity" type="string" source="=js:({low:'Low',medium:'Medium',high:'High',critical:'Critical'})[String(vars.riskLevel||'low').toLowerCase()] || 'Low'" var="flagSeverity" target="=datafabric.DPDVehicleFlags.Severity" action="create" />
          <uipath:output name="AIConfidenceScore" type="string" source="=vars.combinedScore" var="flagScore" target="=datafabric.DPDVehicleFlags.AIConfidenceScore" action="create" />
          <uipath:output name="Description" type="string" source="=vars.fleetManagerNote" var="flagDesc" target="=datafabric.DPDVehicleFlags.Description" action="create" />
          <uipath:output name="RequiresAction" type="string" source="Place expense on hold pending manager approval and document review." var="flagAction" target="=datafabric.DPDVehicleFlags.RequiresAction" action="create" />
          <uipath:output name="AssignedTo" type="string" source="Fleet Manager" var="flagAssignee" target="=datafabric.DPDVehicleFlags.AssignedTo" action="create" />
          <uipath:output name="FllagedatDate" type="string" source="=js:new Date().toISOString().slice(0,10)" var="flagDate" target="=datafabric.DPDVehicleFlags.FllagedatDate" action="create" />
          <uipath:output name="CarRegistration" type="string" source="=vars.carRegistrationNum" var="flagCarReg" target="=datafabric.DPDVehicleFlags.CarRegistration" action="create" />
        </uipath:mapping>
      </bpmn:extensionElements>
      <bpmn:incoming>edge_Gateway_flagCreate-Activity_createFlag</bpmn:incoming>
      <bpmn:outgoing>edge_Activity_createFlag-Event_SrMwa9</bpmn:outgoing>
    </bpmn:task>"""

text = re.sub(
    r"    <bpmn:sendTask id=\"Activity_updatePOC\".*?</bpmn:sendTask>\n"
    r"    <bpmn:exclusiveGateway id=\"Gateway_flagCreate\".*?</bpmn:exclusiveGateway>\n"
    r"    <bpmn:sendTask id=\"Activity_createFlag\".*?</bpmn:sendTask>",
    replacement.rstrip(),
    text,
    count=1,
    flags=re.DOTALL,
)

for obsolete in ["updatePocResponse", "createFlagResponse", "error7", "error8"]:
    text = re.sub(
        rf'\s*<uipath:inputOutput id="{obsolete}"[^>]*(?:/>|>.*?</uipath:inputOutput>)\n',
        "\n",
        text,
        count=1,
        flags=re.DOTALL,
    )

# Restore variable declarations for globals
if 'id="pocStatus"' not in text:
    text = text.replace(
        '<uipath:inputOutput id="error6"',
        '<uipath:inputOutput id="pocStatus" name="pocStatus" type="string" elementId="Activity_updatePOC" />\n'
        '        <uipath:inputOutput id="pocFraudFlag" name="pocFraudFlag" type="string" elementId="Activity_updatePOC" />\n'
        '        <uipath:inputOutput id="pocFleetManagerNote" name="pocFleetManagerNote" type="string" elementId="Activity_updatePOC" />\n'
        '        <uipath:inputOutput id="flagType" name="flagType" type="string" elementId="Activity_createFlag" />\n'
        '        <uipath:inputOutput id="flagStatus" name="flagStatus" type="string" elementId="Activity_createFlag" />\n'
        '        <uipath:inputOutput id="error6"',
        1,
    )

bpmn_path.write_text(text, encoding="utf-8")
print("Applied bpmn:task Variables mapping")
