# Studio Web Debug — Canonical Folder 29

## Why Save & Debug ran 1.0.60 on folder 22

Studio Web **Save & Debug** does **not** call Orchestrator folder `5266330f` directly. It:

1. Reads packaged resource definitions under `resources/solution_folder/`
2. Provisions **debug copies** of bound processes into a **sandbox folder**
3. Writes bindings into `userProfile/<userId>/debug_overwrites.json`

The stale source was **`resources/solution_folder/process/agent/DecisionAgent_1.json`**, which still declared a `FlagRecordCreator` runtime dependency. On debug, Studio tried to bind `process.FlagRecordCreator` → the last known folder (`Shared/DPDDataInvestigator 22` / `9d4950de`), which was deleted. That pulled **old DecisionAgent 1.0.60** packages without BPMN `js:` fallbacks → placeholder errors.

**CLI / Fleet Manager** use folder `5266330f` directly → **1.0.80+** works.

## Canonical runtime (production & CLI)

| Field | Value |
|-------|--------|
| folderPath | `Shared/DPDDataInvestigator 29` |
| folderKey | `5266330f-6d76-4cfa-a318-4cf18e02c8d3` |
| releaseKey | `6a044bd0-c1ea-4953-a292-653380fff89c` |

## How to run correctly

### Fleet Manager / Driver App (recommended)

Uses `MAESTRO_FOLDER_PATH` = `Shared/DPDDataInvestigator 29` and `MAESTRO_FOLDER_KEY` = `5266330f` in `src/config.ts`. `startAnalysis()` resolves the release in that folder via Orchestrator API.

### Studio Web — debug Agentic Process (BPMN)

1. Pull latest solution (`uip solution upload . --force` already done in CI)
2. Open **Agentic Process** (not standalone DecisionAgent debug unless needed)
3. In process bindings, confirm every agent `folderPath` = `Shared/DPDDataInvestigator 29`
4. **Test / Run** from BPMN uses bindings → folder 29 processes

### Studio Web — debug single agent (DecisionAgent)

After fix **1.0.81**: `DecisionAgent_1.json` has **no** FlagRecordCreator binding. Re-upload solution, then:

```powershell
python scripts/fix-debug-overwrites.py
```

If debug still points to an old sandbox:

1. Close Studio tab for the solution
2. Re-open solution from Orchestrator (fresh sync)
3. Run `fix-debug-overwrites.py` again
4. Debug **Agentic Process** end-to-end instead of isolated DecisionAgent when possible

### CLI smoke test (ground truth)

```powershell
$fk = '5266330f-6d76-4cfa-a318-4cf18e02c8d3'
$rk = '6a044bd0-c1ea-4953-a292-653380fff89c'
$feed = 'c85c826b-4e29-4b0a-bafc-236c5374d65b'
uip maestro bpmn process run "DPDDataInvestigator.agentic.Agentic.Process:1.0.81" $fk `
  --release-key $rk --feed-id $feed --inputs "@test-input.json" --output json
```

## Maintenance after each publish

```powershell
uip solution pack . dist --name DPDDataInvestigator --version X.Y.Z
uip solution publish dist\DPDDataInvestigator_X.Y.Z.zip --wait
# upload subprocess nupkgs from zip to feed, then:
uip or processes update-version <release-key> --package-version X.Y.Z --folder-key 5266330f-...
uip solution upload . --force
python scripts/fix-debug-overwrites.py
```

**Never** use `deploy run` for this solution — only `update-version` on folder 29.
