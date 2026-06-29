#!/usr/bin/env python3
"""Normalize Studio debug_overwrites to canonical folder 29 — no FlagRecordCreator."""
from __future__ import annotations

import json
import sys
from pathlib import Path

CANONICAL_KEY = "5266330f-6d76-4cfa-a318-4cf18e02c8d3"
CANONICAL_FQN = "Shared/DPDDataInvestigator 29"
STALE_KEYS = {"9d4950de-c1c2-4a24-98dd-bbf3d31ace2b"}
AGENT_RESOURCE_KEYS = {
    "11e4c1fc-c922-4ad5-8c29-7efe80ed9f02",  # FormInvestigator
    "f1a22b02-4cba-4623-a999-81dc52890789",  # Service Prices Investigator
    "5edb3eb8-3ba1-4426-9f27-985af9c65c31",  # DecisionAgent (solution ref)
    "9a87b692-a85b-4bf9-91cb-bc1d82633391",  # DecisionAgent (process)
    "db35a129-c2c0-41cc-9780-c6d582280bcf",  # DPDInvoiceValidation
    "63ffb5c7-4187-4b76-9c93-ed4143bfb30c",  # DataFabricSaver (legacy ref)
    "78a94dc0-521e-413b-afc0-f1c925fd63fa",  # DataFabricSaver
    "6a044bd0-c1ea-4953-a292-653380fff89c",  # Agentic Process (if present)
    "f8bee44c-ef63-4164-b4b7-8a65214c556d",  # FormInvestigator process
    "efabef6c-b85b-486c-afd0-608102f33b5b",  # Service Prices process
}


def fix_file(path: Path) -> int:
    if not path.exists():
        return 0
    data = json.loads(path.read_text(encoding="utf-8"))
    removed = 0
    for tenant in data.get("tenants", []):
        kept = []
        for entry in tenant.get("resources", []):
            o = entry.get("overwrite", {})
            name = (o.get("resourceName") or "").lower()
            key = o.get("resourceKey") or entry.get("solutionResourceKey") or ""
            if "flagrecord" in name or "flagrecord" in json.dumps(o).lower():
                removed += 1
                continue
            if o.get("folderKey") in STALE_KEYS:
                removed += 1
                continue
            rk = entry.get("solutionResourceKey") or o.get("resourceKey")
            if rk in AGENT_RESOURCE_KEYS or (o.get("kind") or "").lower() == "process":
                o["folderKey"] = CANONICAL_KEY
                o["folderFullyQualifiedName"] = CANONICAL_FQN
                o["folderPath"] = CANONICAL_KEY
            kept.append(entry)
        tenant["resources"] = kept
    path.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    return removed


def main() -> None:
    root = Path(__file__).resolve().parents[1]
    paths = [
        root / "userProfile" / "03bb2b4d-6670-47f1-aa82-0cb38ab38c97" / "debug_overwrites.json",
        root / "DecisionAgent" / "userProfile" / "03bb2b4d-6670-47f1-aa82-0cb38ab38c97" / "debug_overwrites.json",
        root / "Agentic Process" / "userProfile" / "03bb2b4d-6670-47f1-aa82-0cb38ab38c97" / "debug_overwrites.json",
    ]
    total = 0
    for p in paths:
        n = fix_file(p)
        if n:
            print(f"removed {n} stale entries from {p}")
        total += n
    print(f"done; removed {total} total stale overwrite entries")


if __name__ == "__main__":
    main()
