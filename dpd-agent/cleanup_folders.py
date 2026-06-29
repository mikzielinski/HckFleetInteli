"""Clean up DPDDataInvestigator orphaned folders and deploy registry entries."""
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).parent
CANONICAL_KEY = "5266330f-6d76-4cfa-a318-4cf18e02c8d3"
KEEP_DEPLOY = "DPDDataInvestigator-1.0.72"

def run(cmd):
    r = subprocess.run(cmd, shell=True, capture_output=True, text=True)
    return r.returncode, (r.stdout or "").strip(), (r.stderr or "").strip()


before_folders = json.loads((ROOT / "folder-list-before.json").read_text(encoding="utf-8-sig"))
folders_before = before_folders["Data"]

# All deploys from registry
_, deploy_out, _ = run("uip solution deploy list --output json 2>nul")
deploys = json.loads(deploy_out)["Data"] if deploy_out else []
dpd_deploys = [d for d in deploys if "DPDDataInvestigator" in d.get("Name", "")]

uninstall_results = []
for d in dpd_deploys:
    name = d.get("Name", "")
    if name == KEEP_DEPLOY:
        uninstall_results.append({"name": name, "action": "kept", "status": d.get("Status")})
        continue
    code, out, err = run(f'uip solution deploy uninstall "{name}" --output plain 2>&1')
    uninstall_results.append({
        "name": name,
        "action": "uninstall",
        "exitCode": code,
        "output": out or err,
    })

delete_results = []
for f in folders_before:
    key = f["Key"]
    if key == CANONICAL_KEY:
        delete_results.append({"key": key, "name": f["Name"], "action": "kept"})
        continue
    code, out, err = run(f'uip or folders delete "{key}" --output plain 2>&1')
    delete_results.append({
        "key": key,
        "name": f["Name"],
        "path": f["Path"],
        "exitCode": code,
        "output": out or err,
    })

# After state
_, deploy_after_out, _ = run("uip solution deploy list --output json 2>nul")
deploys_after = json.loads(deploy_after_out)["Data"] if deploy_after_out else []
dpd_after = [d for d in deploys_after if "DPDDataInvestigator" in d.get("Name", "")]

_, folders_after_out, _ = run("uip or folders list --all --name DPDDataInvestigator --limit 200 --output json 2>nul")
folders_after = json.loads(folders_after_out)["Data"] if folders_after_out else []

summary = {
    "canonical": {
        "folderKey": CANONICAL_KEY,
        "folderPath": "Shared/DPDDataInvestigator 29",
        "version": "1.0.75",
        "activeDeploy": KEEP_DEPLOY,
    },
    "before": {
        "folderCount": len(folders_before),
        "folders": [{"key": f["Key"], "name": f["Name"], "path": f["Path"]} for f in folders_before],
        "deployCount": len(dpd_deploys),
        "deploys": [{"name": d.get("Name"), "version": d.get("PackageVersion"), "status": d.get("Status"), "folderKey": d.get("FolderKey")} for d in dpd_deploys],
    },
    "actions": {
        "uninstalls": uninstall_results,
        "folderDeletes": delete_results,
    },
    "after": {
        "folderCount": len(folders_after),
        "folders": [{"key": f["Key"], "name": f["Name"], "path": f["Path"]} for f in folders_after],
        "deployCount": len(dpd_after),
        "deploys": [{"name": d.get("Name"), "version": d.get("PackageVersion"), "status": d.get("Status"), "folderKey": d.get("FolderKey")} for d in dpd_after],
    },
}

(ROOT / "folder-cleanup-summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
print(json.dumps({"foldersDeleted": sum(1 for r in delete_results if r.get("exitCode") == 0), "foldersFailed": sum(1 for r in delete_results if r.get("exitCode") not in (0, None) and r.get("action") != "kept"), "uninstallsOk": sum(1 for r in uninstall_results if r.get("exitCode") == 0), "remainingFolders": len(folders_after), "remainingDeploys": len(dpd_after)}, indent=2))
