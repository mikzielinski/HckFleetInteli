"""Fix escaped httpMethod/operation inside IS metadata configuration strings."""
from pathlib import Path

bpmn_path = Path(__file__).parent / "Agentic Process" / "Process.bpmn"
text = bpmn_path.read_text(encoding="utf-8")


def fix_block(task_id: str, replacements: list[tuple[str, str]]) -> None:
    global text
    start = text.index(f'id="{task_id}"')
    end = text.index("</bpmn:sendTask>", start) + len("</bpmn:sendTask>")
    block = text[start:end]
    for old, new in replacements:
        count = block.count(old)
        block = block.replace(old, new)
        print(f"  {task_id}: {old!r} -> {count}x")
    text = text[:start] + block + text[end:]


fix_block(
    "Activity_updatePOC",
    [
        ('\\"httpMethod\\":\\"GET\\"', '\\"httpMethod\\":\\"PATCH\\"'),
        ('\\"operation\\":\\"retrieve\\"', '\\"operation\\":\\"update\\"'),
        ('\\"operationType\\":\\"retrieve\\"', '\\"operationType\\":\\"update\\"'),
        ("Get-Entity-Record-By-ID", "Update-Entity-Record"),
    ],
)

fix_block(
    "Activity_createFlag",
    [
        ('\\"httpMethod\\":\\"GET\\"', '\\"httpMethod\\":\\"POST\\"'),
        ('\\"operation\\":\\"retrieve\\"', '\\"operation\\":\\"create\\"'),
        ('\\"operationType\\":\\"retrieve\\"', '\\"operationType\\":\\"create\\"'),
        ('[\\"entityName\\",\\"DPDPOC\\"]', '[\\"entityName\\",\\"DPDVehicleFlags\\"]'),
        ('\\"id\\":\\"DPDPOC\\"', '\\"id\\":\\"DPDVehicleFlags\\"'),
        ("/GetEntityRecord/metadata", "/CreateEntityRecord/metadata"),
        ("/GetEntityRecord", "/CreateEntityRecord"),
        ("GetEntityRecordByIdCurated", "CreateEntityRecordCurated"),
        ("Get-Entity-Record-By-ID", "Create-Entity-Record"),
    ],
)

bpmn_path.write_text(text, encoding="utf-8")
print("Done")
