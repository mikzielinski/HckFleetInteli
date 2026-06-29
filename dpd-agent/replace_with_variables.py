"""Replace IS SendTasks with BPMN.Variables + datafabric output targets."""
from pathlib import Path

bpmn_path = Path(__file__).parent / "Agentic Process" / "Process.bpmn"
text = bpmn_path.read_text(encoding="utf-8")

FLAG_JS = (
    "=js:(function(){"
    "const d=vars.decision||'';const cs=String(vars.combinedScore||'0');"
    "const rl=vars.riskLevel||'low';const cap=(l)=>({low:'Low',medium:'Medium',high:'High',critical:'Critical'})"
    "[String(l).toLowerCase()]||'Low';"
    "let flagStatus='Approved',flagType='Cleared';"
    "if(d==='AUTO-REJECT'){flagStatus='Rejected';flagType='UnauthorizedService';}"
    "else if(d==='MANUAL-REVIEW'){flagStatus=Number(cs)>=80?'Escalated':'Under Review';flagType='SuspiciousDocument';}"
    "return {RelatedCostRecordID:vars.inRecordId,RecordID:vars.inRecordId,FlagType:flagType,"
    "FlagStatus:flagStatus,Severity:cap(rl),AIConfidenceScore:cs,Description:vars.fleetManagerNote||'',"
    "RequiresAction:'Place expense on hold pending manager approval and document review.',"
    "AssignedTo:'Fleet Manager',FllagedatDate:new Date().toISOString().slice(0,10),"
    "CarRegistration:vars.carRegistrationNum||''};})()"
)

update_task = f"""    <bpmn:serviceTask id="Activity_updatePOC" name="Save DPDPOC to Data Fabric">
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
    </bpmn:serviceTask>"""

create_task = f"""    <bpmn:serviceTask id="Activity_createFlag" name="Create DPDVehicleFlags record">
      <bpmn:extensionElements>
        <uipath:mapping version="v1">
          <uipath:type value="BPMN.Variables" version="v1" />
          <uipath:output name="flagRecord" type="json" source="{FLAG_JS}" var="flagRecord" target="=datafabric.DPDVehicleFlags" action="create" />
        </uipath:mapping>
      </bpmn:extensionElements>
      <bpmn:incoming>edge_Gateway_flagCreate-Activity_createFlag</bpmn:incoming>
      <bpmn:outgoing>edge_Activity_createFlag-Event_SrMwa9</bpmn:outgoing>
    </bpmn:serviceTask>"""

import re

text = re.sub(
    r"    <bpmn:sendTask id=\"Activity_updatePOC\".*?</bpmn:sendTask>\n"
    r"    <bpmn:exclusiveGateway id=\"Gateway_flagCreate\".*?</bpmn:exclusiveGateway>\n"
    r"    <bpmn:sendTask id=\"Activity_createFlag\".*?</bpmn:sendTask>",
    update_task + "\n    <bpmn:exclusiveGateway id=\"Gateway_flagCreate\" name=\"Create flag?\">\n"
    "      <bpmn:incoming>edge_Activity_updatePOC-Gateway_flagCreate</bpmn:incoming>\n"
    "      <bpmn:outgoing>edge_Gateway_flagCreate-Activity_createFlag</bpmn:outgoing>\n"
    "      <bpmn:outgoing>edge_Gateway_flagCreate-Event_SrMwa9</bpmn:outgoing>\n"
    "    </bpmn:exclusiveGateway>\n" + create_task,
    text,
    count=1,
    flags=re.DOTALL,
)

# Remove obsolete IS-specific variables
for obsolete in ["updatePocResponse", "createFlagResponse", "error7", "error8"]:
    text = re.sub(rf'\s*<uipath:inputOutput id="{obsolete}".*?(?:/>|></uipath:inputOutput>)\n', "\n", text, count=1)

bpmn_path.write_text(text, encoding="utf-8")
print("Replaced SendTasks with Variables tasks")
