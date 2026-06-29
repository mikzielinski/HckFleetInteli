"""Prepare deploy-config for in-place upgrade on folder 29."""
import json
from pathlib import Path

path = Path(__file__).parent / "deploy-config-1.0.76.json"
data = json.loads(path.read_text(encoding="utf-8"))
resources = [r for r in data["resources"] if r.get("name") != "DataFabricSaver"]
for r in resources:
    if r.get("name") == "DataFabricSaver_1":
        r["name"] = "DataFabricSaver"
data["resources"] = resources
path.write_text(json.dumps(data, indent=2), encoding="utf-8")
print("Cleaned deploy-config")
