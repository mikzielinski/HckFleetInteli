"""1.0.75: Dual-path attachment routing — skip invoice validation when missing."""
from pathlib import Path
import re

bpmn_path = Path(__file__).parent / "Agentic Process" / "Process.bpmn"
text = bpmn_path.read_text(encoding="utf-8")

SET_NO_INVOICE_TASK = """    <bpmn:task id="Activity_setNoInvoice" name="Set missing invoice signals">
      <bpmn:extensionElements>
        <uipath:mapping version="v1">
          <uipath:type value="BPMN.Variables" version="v1" />
          <uipath:output name="isValid" type="boolean" source="=js:false" var="isValid" />
          <uipath:output name="validationStatus" type="string" source="=js:'no_attachment'" var="validationStatus" />
          <uipath:output name="validationChecks" type="string" source="=js:JSON.stringify([{name:'Document Presence',status:'failed',critical:true,message:'No invoice file attachment on the expense record. Invoice validation was not performed.'}])" var="validationChecks" />
          <uipath:output name="summary" type="string" source="=js:'No invoice attachment was provided on this expense record. Invoice document validation was skipped; decision relies on form metadata and price check.'" var="summary" />
          <uipath:output name="invoiceVendorAddress" type="string" source="=js:'N/A'" var="invoiceVendorAddress" />
          <uipath:output name="invoiceVendorCity" type="string" source="=js:'N/A'" var="invoiceVendorCity" />
        </uipath:mapping>
      </bpmn:extensionElements>
      <bpmn:incoming>edge_dRmY7p</bpmn:incoming>
      <bpmn:outgoing>edge_setNoInvoice-CV3Wcf</bpmn:outgoing>
    </bpmn:task>"""

# Insert task before Activity_CV3Wcf
if 'id="Activity_setNoInvoice"' not in text:
    text = text.replace(
        '    <bpmn:serviceTask id="Activity_CV3Wcf" name="Validate Form Entry">',
        SET_NO_INVOICE_TASK + '\n    <bpmn:serviceTask id="Activity_CV3Wcf" name="Validate Form Entry">',
        1,
    )

# CyTQFO: only from download path
text = re.sub(
    r'(<bpmn:serviceTask id="Activity_CyTQFO"[^>]*>.*?<bpmn:incoming>)edge_dRmY7p</bpmn:incoming>\s*<bpmn:incoming>edge_v2PXzE</bpmn:incoming>',
    r'\1edge_v2PXzE</bpmn:incoming>',
    text,
    count=1,
    flags=re.DOTALL,
)

# CV3Wcf: add second incoming from setNoInvoice
if 'edge_setNoInvoice-CV3Wcf' not in text.split('Activity_CV3Wcf')[1].split('</bpmn:serviceTask>')[0]:
    text = text.replace(
        '      <bpmn:incoming>edge_HBr2gT</bpmn:incoming>\n      <bpmn:outgoing>edge_5nc4vu</bpmn:outgoing>\n    </bpmn:serviceTask>\n    <bpmn:serviceTask id="Activity_5a49Ni"',
        '      <bpmn:incoming>edge_HBr2gT</bpmn:incoming>\n      <bpmn:incoming>edge_setNoInvoice-CV3Wcf</bpmn:incoming>\n      <bpmn:outgoing>edge_5nc4vu</bpmn:outgoing>\n    </bpmn:serviceTask>\n    <bpmn:serviceTask id="Activity_5a49Ni"',
        1,
    )

# sequenceFlow: missing branch -> setNoInvoice
text = re.sub(
    r'(<bpmn:sequenceFlow id="edge_dRmY7p"[^>]*targetRef=")Activity_CyTQFO(")',
    r'\1Activity_setNoInvoice\2',
    text,
    count=1,
)

# Add merge flow setNoInvoice -> CV3Wcf
if 'id="edge_setNoInvoice-CV3Wcf"' not in text:
    text = text.replace(
        '    <bpmn:sequenceFlow id="edge_HBr2gT" sourceRef="Activity_CyTQFO" targetRef="Activity_CV3Wcf" />',
        '    <bpmn:sequenceFlow id="edge_HBr2gT" sourceRef="Activity_CyTQFO" targetRef="Activity_CV3Wcf" />\n'
        '    <bpmn:sequenceFlow id="edge_setNoInvoice-CV3Wcf" sourceRef="Activity_setNoInvoice" targetRef="Activity_CV3Wcf" />',
        1,
    )

# Diagram: shape for setNoInvoice (left of gateway, below present path)
if 'S_Activity_setNoInvoice' not in text:
    shape = """      <bpmndi:BPMNShape id="S_Activity_setNoInvoice" bpmnElement="Activity_setNoInvoice">
        <dc:Bounds x="560" y="322.8524843921977" width="100" height="80" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="560" y="407.8524843921977" width="100" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
"""
    text = text.replace(
        '      <bpmndi:BPMNShape id="S_Activity_CV3Wcf"',
        shape + '      <bpmndi:BPMNShape id="S_Activity_CV3Wcf"',
        1,
    )

# Diagram: reroute edge_dRmY7p gateway -> setNoInvoice (down then right)
text = re.sub(
    r'(<bpmndi:BPMNEdge id="BPMNEdge_edge_dRmY7p"[^>]*>)\s*<di:waypoint x="489" y="241" />\s*<di:waypoint x="489" y="216" />\s*<di:waypoint x="720" y="216" />',
    r'\1\n        <di:waypoint x="489" y="241" />\n        <di:waypoint x="489" y="362.8524843921977" />\n        <di:waypoint x="560" y="362.8524843921977" />',
    text,
    count=1,
)

# Diagram: edge setNoInvoice -> CV3Wcf
if 'BPMNEdge_edge_setNoInvoice-CV3Wcf' not in text:
    text = text.replace(
        '      <bpmndi:BPMNEdge id="BPMNEdge_edge_HBr2gT"',
        '      <bpmndi:BPMNEdge id="BPMNEdge_edge_setNoInvoice-CV3Wcf" bpmnElement="edge_setNoInvoice-CV3Wcf">\n'
        '        <di:waypoint x="660" y="362.8524843921977" />\n'
        '        <di:waypoint x="720" y="362.8524843921977" />\n'
        '      </bpmndi:BPMNEdge>\n'
        '      <bpmndi:BPMNEdge id="BPMNEdge_edge_HBr2gT"',
        1,
    )

bpmn_path.write_text(text, encoding="utf-8")
print("Applied dual-path BPMN patch (1.0.75)")
