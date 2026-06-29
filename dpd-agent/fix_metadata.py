"""Fix Update/Create SendTask metadata cloned from GetEntityRecord."""
import re
from pathlib import Path

bpmn_path = Path(__file__).parent / "Agentic Process" / "Process.bpmn"
text = bpmn_path.read_text(encoding="utf-8")


def fix_block(block: str, *, entity: str, object_name: str, http_method: str, path: str, operation: str) -> str:
    block = block.replace("/v2/{entityName}/GetEntityRecord", path)
    block = block.replace("/standard-objects/{entityName}/GetEntityRecord/metadata", path.replace("/v2/", "/standard-objects/").replace("UpdateEntityRecord", "UpdateEntityRecord/metadata").replace("CreateEntityRecord", "CreateEntityRecord/metadata"))
    # Fix schema metadata URL patterns
    block = block.replace("GetEntityRecord/metadata", f"{object_name.replace('Curated', '')}/metadata")
    block = block.replace("GetEntityRecordByIdCurated", object_name)
    block = block.replace("Get-Entity-Record-By-ID", object_name.replace("Curated", "").replace("EntityRecord", "-Entity-Record"))
    block = re.sub(r'"operation":"retrieve"', f'"operation":"{operation}"', block)
    block = re.sub(r'"operationType":"retrieve"', f'"operationType":"{operation}"', block)
    # instanceParameters and essentialConfiguration httpMethod/path
    block = re.sub(
        rf'("objectName":"{object_name}"[^}}]*?"httpMethod":")GET(")',
        rf"\g<1>{http_method}\2",
        block,
    )
    block = re.sub(
        rf'("objectName":"{object_name}"[^}}]*?"path":")/v2/\{{entityName\}}/[^"]+(")',
        rf"\g<1>{path}\2",
        block,
        count=2,
    )
    # Top-level essentialConfiguration after objectName
    block = block.replace(
        f'"objectName":"{object_name}","operation":"retrieve"',
        f'"objectName":"{object_name}","operation":"{operation}"',
    )
    block = block.replace(
        f'"packageVersion":"1.0.0","httpMethod":"GET","path":"/v2/{{entityName}}/GetEntityRecord"',
        f'"packageVersion":"1.0.0","httpMethod":"{http_method}","path":"{path}"',
    )
    # entity in cached lookup for create task
    if entity != "DPDPOC":
        block = block.replace('"id":"DPDPOC"', f'"id":"{entity}"')
        block = block.replace('["entityName","DPDPOC"]', f'["entityName","{entity}"]')
        block = block.replace('["DPDPOC"]', f'["{entity}"]')
    block = block.replace(f'value="{http_method if http_method != "PATCH" else "PATCH"}"', f'value="{http_method}"')
    return block


def extract_send_task(task_id: str) -> tuple[str, int, int]:
    start = text.index(f'id="{task_id}"')
    end = text.index("</bpmn:sendTask>", start) + len("</bpmn:sendTask>")
    return text[start:end], start, end


for task_id, entity, object_name, http_method, path, operation in [
    ("Activity_updatePOC", "DPDPOC", "UpdateEntityRecordCurated", "PATCH", "/v2/{entityName}/UpdateEntityRecord", "update"),
    ("Activity_createFlag", "DPDVehicleFlags", "CreateEntityRecordCurated", "POST", "/v2/{entityName}/CreateEntityRecord", "create"),
]:
    block, start, end = extract_send_task(task_id)
    fixed = fix_block(block, entity=entity, object_name=object_name, http_method=http_method, path=path, operation=operation)
    text = text[:start] + fixed + text[end:]
    print(f"Fixed {task_id}")

bpmn_path.write_text(text, encoding="utf-8")
print("Done")
