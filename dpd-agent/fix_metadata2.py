"""Aggressively fix Update/Create SendTask metadata within each block."""
from pathlib import Path

bpmn_path = Path(__file__).parent / "Agentic Process" / "Process.bpmn"
text = bpmn_path.read_text(encoding="utf-8")


def replace_block(task_id: str, replacements: list[tuple[str, str]]) -> None:
    global text
    start = text.index(f'id="{task_id}"')
    end = text.index("</bpmn:sendTask>", start) + len("</bpmn:sendTask>")
    block = text[start:end]
    for old, new in replacements:
        block = block.replace(old, new)
    text = text[:start] + block + text[end:]
    print(f"Fixed {task_id}")


replace_block(
    "Activity_updatePOC",
    [
        ('"httpMethod":"GET"', '"httpMethod":"PATCH"'),
        ('"operation":"retrieve"', '"operation":"update"'),
        ('"operationType":"retrieve"', '"operationType":"update"'),
        ('value="PATCH"', 'value="PATCH"'),  # no-op keep
    ],
)

replace_block(
    "Activity_createFlag",
    [
        ('"httpMethod":"GET"', '"httpMethod":"POST"'),
        ('"operation":"retrieve"', '"operation":"create"'),
        ('"operationType":"retrieve"', '"operationType":"create"'),
        ('["entityName","DPDPOC"]', '["entityName","DPDVehicleFlags"]'),
        ('"id":"DPDPOC"', '"id":"DPDVehicleFlags"'),
        ('["DPDPOC"]', '["DPDVehicleFlags"]'),
    ],
)

bpmn_path.write_text(text, encoding="utf-8")
print("Done")
