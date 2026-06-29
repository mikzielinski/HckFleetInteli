# DPD Data Investigator (DPDAgent)

> **Hackathon consolidated repo:** see the **[main README](../README.md)** for the full solution overview, judge setup, and end-to-end demo. Source commit: `eec1da6`.

Maestro agentic solution for DPD fleet expense fraud detection: invoice validation, form metadata analysis, market price intelligence, decision synthesis, and Data Fabric persistence.

**Solution ID:** `9f89a51b-1702-413f-e1cb-08deace5cd1a`  
**Current version:** `1.0.81` (see `DPDDataInvestigator.uipx` → `DocVersion`)

---

## Szybki start (PL)

1. Zaloguj się do staging:  
   `uip login --organization mzpocevylrxu --tenant DefaultTenant --authority https://staging.uipath.com/identity_`
2. W katalogu rozwiązania (ten folder z plikiem `.uipx`):  
   `uip solution upload . --force`
3. Spakuj i opublikuj (podmień `X.Y.Z` na wersję z `.uipx`):  
   `uip solution pack . dist --name DPDDataInvestigator --version X.Y.Z`  
   `uip solution publish dist\DPDDataInvestigator_X.Y.Z.zip --wait`
4. **Nigdy nie używaj `uip solution deploy run`** — tworzy nowe foldery Orchestratora.  
   Zamiast tego zaktualizuj wersje na **kanonicznym folderze 29** (`5266330f`):
   ```powershell
   $FK = "5266330f-6d76-4cfa-a318-4cf18e02c8d3"
   $VER = "X.Y.Z"
   uip or processes update-version 6a044bd0-c1ea-4953-a292-653380fff89c --package-version $VER --folder-key $FK
   uip or processes update-version 9a87b692-a85b-4bf9-91cb-bc1d82633391 --package-version $VER --folder-key $FK
   uip or processes update-version 78a94dc0-521e-413b-afc0-f1c925fd63fa --package-version $VER --folder-key $FK
   uip or processes update-version db35a129-c2c0-41cc-9780-c6d582280bcf --package-version $VER --folder-key $FK
   uip or processes update-version f8bee44c-ef63-4164-b4b7-8a65214c556d --package-version $VER --folder-key $FK
   uip or processes update-version efabef6c-b85b-486c-afd0-608102f33b5b --package-version $VER --folder-key $FK
   ```
5. Test:  
   `uip maestro bpmn process run "DPDDataInvestigator.agentic.Agentic.Process:X.Y.Z" $FK --release-key 6a044bd0-c1ea-4953-a292-653380fff89c --feed-id c85c826b-4e29-4b0a-bafc-236c5374d65b --inputs "@test-input.json" --output json`
6. Po publikacji: `python scripts/fix-debug-overwrites.py` (Studio Web debug → folder 29).

Powiązane repozytoria: [dpdDriverApp](https://github.com/mikzielinski/dpdDriverApp), [dpdFleetManager](https://github.com/mikzielinski/dpdFleetManager).

---

## Overview

The **Agentic Process** BPMN orchestrates a multi-agent pipeline triggered by a DPDPOC expense record ID (`InRecord_Id`). Each run:

1. Loads the expense record from **Data Fabric** (`DPDPOC` entity).
2. Branches on whether an invoice PDF attachment exists.
3. Runs specialized AI agents (invoice, form, price).
4. Synthesizes a fraud decision.
5. Persists results back to Data Fabric via the **DataFabricSaver** coded agent (Python / LangGraph / UiPath SDK).

Downstream consumers:

| Consumer | Role |
|----------|------|
| [dpdDriverApp](https://github.com/mikzielinski/dpdDriverApp) | Driver submits expenses; on correction save calls `startMaestroReanalysis` against folder 29 |
| [dpdFleetManager](https://github.com/mikzielinski/dpdFleetManager) | Fleet managers review AI results, flags, and driver corrections |

---

## Architecture

### BPMN flow

```mermaid
flowchart TD
    Start([Start: InRecord_Id]) --> GetRecord[Get Entity Record by ID<br/>DPDPOC]
    GetRecord --> GW{Invoice attachment<br/>present?}

    GW -->|Yes| Download[Download File from Record Field<br/>InvoiceRecipt]
    Download --> Invoice[DPDInvoiceValidation<br/>attachment checking]
    Invoice --> Form[FormInvestigator<br/>form metadata]

    GW -->|No| SetNoInv[Set missing invoice signals<br/>validationStatus=no_attachment]
    SetNoInv --> Form

    Form --> Price[Service Prices Investigator<br/>price intelligence]
    Price --> Decision[DecisionAgent<br/>fraud decision]
    Decision --> Save[DataFabricSaver<br/>coded agent Python]
    Save --> End([End])

    style SetNoInv fill:#fff3cd
    style Invoice fill:#d1ecf1
    style Decision fill:#f8d7da
    style Save fill:#d4edda
```

### Agents and projects

| Project | Type | Purpose |
|---------|------|---------|
| **Agentic Process** | BPMN (Maestro) | Orchestrates the full pipeline; entry point for production |
| **DPDInvoiceValidation** | Agent | Validates invoice PDF attachment (vendor, tax ID, document checks) |
| **FormInvestigator** | Agent | Analyzes driver form metadata for anomalies |
| **Service Prices Investigator** | Agent | Compares declared price vs regional market benchmarks |
| **DecisionAgent** | Agent | Combines signals → `AUTO-APPROVE` / `MANUAL-REVIEW` / `AUTO-REJECT` |
| **DataFabricSaver** | Coded agent (Python) | Writes `DPDPOC` status + creates/updates `DPDVehicleFlags` |

Legacy folders (`FlagRecordCreator`, `InvoiceDownloader`, etc.) remain in the solution tree for reference but are **not** bound in the current BPMN (removed in 1.0.80+).

---

## Dual paths: with invoice vs no attachment

After loading the DPDPOC record, an exclusive gateway checks `response.InvoiceRecipt`:

| Path | Condition | Steps skipped | `validationStatus` |
|------|-----------|---------------|-------------------|
| **With invoice** | `InvoiceRecipt.Name` is non-empty | — | `passed` / `warning` / `failed` (from DPDInvoiceValidation) |
| **No attachment** | `InvoiceRecipt` is null/undefined | DPDInvoiceValidation + download | `no_attachment` (set by BPMN task `Set missing invoice signals`) |

### Critical business rule

**Never AUTO-APPROVE without an invoice.**

- BPMN sets `isValid=false` and `validationStatus=no_attachment` on the no-attachment path.
- **DecisionAgent** (1.0.76+) blocks AUTO-APPROVE when `validationStatus=no_attachment`.
- **DataFabricSaver** (1.0.76+) enforces `MANUAL-REVIEW` if a stray AUTO-APPROVE slips through on `no_attachment`.

Verified test records:

| File | Record ID | Path |
|------|-----------|------|
| `test-input.json` | `4e72ce52-2113-4e16-89bd-019e06f75877` | With invoice (fraud → AUTO-REJECT) |
| `test-input-no-invoice.json` / `test-input-no-attachment.json` | `eaf339f7-3815-4b97-b7fb-019e06f75842` | No attachment → MANUAL-REVIEW |

---

## Prerequisites

| Tool | Notes |
|------|-------|
| **uip CLI** | `npm install -g @uipath/uipath-cli` or UiPath CLI bundle |
| **.NET SDK** | Required by `uip solution pack`; set `DOTNET_ROOT` if user-local install |
| **Python 3.11+** / **uv** | For DataFabricSaver local validate: `cd DataFabricSaver && uv sync` |
| **Staging org** | `mzpocevylrxu` / tenant `DefaultTenant` |
| **Authority** | `https://staging.uipath.com/identity_` |

Login:

```powershell
uip login --organization mzpocevylrxu --tenant DefaultTenant --authority https://staging.uipath.com/identity_
uip login status --output plain
```

OAuth scopes (Orchestrator + Data Fabric + Maestro) must be granted for the publishing account.

---

## Deploy

### CRITICAL: use `update-version`, never `deploy run`

`uip solution deploy run` creates **new** Orchestrator folders (`DPDDataInvestigator 2`, `3`, …). This solution already went through 16 duplicate folders (cleaned up). Always upgrade **in place** on the canonical folder.

| Setting | Value |
|---------|-------|
| Folder path | `Shared/DPDDataInvestigator 29` |
| Folder key | `5266330f-6d76-4cfa-a318-4cf18e02c8d3` |
| Feed ID | `c85c826b-4e29-4b0a-bafc-236c5374d65b` |
| Agentic Process release key | `6a044bd0-c1ea-4953-a292-653380fff89c` |

### Full publish pipeline

Replace `X.Y.Z` with the version in `DPDDataInvestigator.uipx` (`DocVersion`).

```powershell
cd <solution-root>   # folder containing DPDDataInvestigator.uipx

# 0. Bump DocVersion in DPDDataInvestigator.uipx first

# 1. Validate coded agent
uip agent validate ./DataFabricSaver

# 2. Sync source to Studio
uip solution upload . --force

# 3. Pack solution zip
uip solution pack . dist --name DPDDataInvestigator --version X.Y.Z --output plain

# 4. Publish solution to tenant feed
uip solution publish dist\DPDDataInvestigator_X.Y.Z.zip --wait --output plain

# 5. Upload subprocess nupkgs from the published zip to Orchestrator feed
#    (extract zip → uip or packages upload for each *.nupkg under resources/solution_folder/package/)
#    Or rely on solution publish if feed indexing succeeds on your tenant.

# 6. update-version — all 6 processes on canonical folder (ONE release-key + version per line)
$FK = "5266330f-6d76-4cfa-a318-4cf18e02c8d3"
$VER = "X.Y.Z"

uip or processes update-version 6a044bd0-c1ea-4953-a292-653380fff89c --package-version $VER --folder-key $FK   # Agentic Process
uip or processes update-version 9a87b692-a85b-4bf9-91cb-bc1d82633391 --package-version $VER --folder-key $FK   # DecisionAgent
uip or processes update-version 78a94dc0-521e-413b-afc0-f1c925fd63fa --package-version $VER --folder-key $FK   # DataFabricSaver
uip or processes update-version db35a129-c2c0-41cc-9780-c6d582280bcf --package-version $VER --folder-key $FK   # DPDInvoiceValidation
uip or processes update-version f8bee44c-ef63-4164-b4b7-8a65214c556d --package-version $VER --folder-key $FK   # FormInvestigator
uip or processes update-version efabef6c-b85b-486c-afd0-608102f33b5b --package-version $VER --folder-key $FK   # Service Prices Investigator

# 7. Re-upload solution + fix Studio debug bindings
uip solution upload . --force
python scripts/fix-debug-overwrites.py
```

### Verify deployed versions

```powershell
uip maestro bpmn process list --folder-key 5266330f-6d76-4cfa-a318-4cf18e02c8d3 --output plain
```

All six processes should show `ProcessVersion` = `X.Y.Z`.

---

## Canonical folder and release keys (1.0.81)

| Process | Release key |
|---------|-------------|
| Agentic Process | `6a044bd0-c1ea-4953-a292-653380fff89c` |
| DecisionAgent | `9a87b692-a85b-4bf9-91cb-bc1d82633391` |
| DataFabricSaver | `78a94dc0-521e-413b-afc0-f1c925fd63fa` |
| DPDInvoiceValidation | `db35a129-c2c0-41cc-9780-c6d582280bcf` |
| FormInvestigator | `f8bee44c-ef63-4164-b4b7-8a65214c556d` |
| Service Prices Investigator | `efabef6c-b85b-486c-afd0-608102f33b5b` |

Deploy registry label may still read `DPDDataInvestigator-1.0.72`; live processes are upgraded via `update-version` (see `folder-cleanup-final.json`).

---

## Test

### CLI smoke test (ground truth)

```powershell
$FK = "5266330f-6d76-4cfa-a318-4cf18e02c8d3"
$RK = "6a044bd0-c1ea-4953-a292-653380fff89c"
$FEED = "c85c826b-4e29-4b0a-bafc-236c5374d65b"

# With invoice
$run = uip maestro bpmn process run `
  "DPDDataInvestigator.agentic.Agentic.Process:1.0.81" $FK `
  --release-key $RK --feed-id $FEED `
  --inputs "@test-input.json" --output json 2>$null | ConvertFrom-Json

# No attachment
$run2 = uip maestro bpmn process run `
  "DPDDataInvestigator.agentic.Agentic.Process:1.0.81" $FK `
  --release-key $RK --feed-id $FEED `
  --inputs "@test-input-no-invoice.json" --output json 2>$null | ConvertFrom-Json

Start-Sleep -Seconds 150
uip maestro bpmn instance get $run.Data.JobKey --folder-key $FK --output json
uip maestro bpmn instance variables $run.Data.JobKey --folder-key $FK --output json
```

Save results to `test-status-X.Y.Z.json` (see existing `test-status-*.json` artifacts).

### Expected outcomes (1.0.81)

| Input | validationStatus | Typical decision |
|-------|------------------|------------------|
| `test-input.json` | `failed` (fraud signals) | `AUTO-REJECT` |
| `test-input-no-invoice.json` | `no_attachment` | `MANUAL-REVIEW` (never AUTO-APPROVE) |

---

## Studio Web debug

See **[STUDIO-DEBUG.md](./STUDIO-DEBUG.md)** for full detail.

**Problem:** Studio **Save & Debug** provisions sandbox copies and reads `userProfile/<userId>/debug_overwrites.json`. Stale bindings pointed to deleted folder 22 (`9d4950de`) and legacy **FlagRecordCreator** → old DecisionAgent 1.0.60 with placeholder errors.

**Fixes (1.0.80–1.0.81):**

1. `resources/solution_folder/process/agent/DecisionAgent_1.json` — removed `FlagRecordCreator` from `runtimeDependencies`.
2. `scripts/fix-debug-overwrites.py` — normalizes debug overwrites to folder 29.
3. Debug **Agentic Process** end-to-end (not isolated DecisionAgent) when possible.

After each publish:

```powershell
uip solution upload . --force
python scripts/fix-debug-overwrites.py
```

---

## Integration with Driver App and Fleet Manager

| App | Repo | Integration |
|-----|------|-------------|
| **Driver App** | [dpdDriverApp](https://github.com/mikzielinski/dpdDriverApp) | `startMaestroReanalysis()` on driver correction save; `MAESTRO_FOLDER_KEY=5266330f` |
| **Fleet Manager** | [dpdFleetManager](https://github.com/mikzielinski/dpdFleetManager) | Polls Maestro instances / reads Data Fabric for AI results; auto-starts analysis on driver correction |

Both apps target **Shared/DPDDataInvestigator 29** — the same canonical folder as this solution.

---

## Data Fabric entities

| Entity | Entity ID (staging) | Written by | Key fields |
|--------|---------------------|------------|------------|
| **DPDPOC** | `4e2e38d9-bf4a-f111-8ef3-000d3a261acd` | DataFabricSaver | `Status`, `FraudFlag`, `FleetManagerNote`, `UpdateTime` |
| **DPDVehicleFlags** | `8d83c3fe-c34a-f111-8ef3-000d3a261acd` | DataFabricSaver | `Severity`, `AIConfidenceScore`, `FlagType`, `FlagStatus`, `CarRegistration` |

### Status mapping (DecisionAgent → DPDPOC)

| Decision | DPDPOC Status |
|----------|---------------|
| `AUTO-APPROVE` | `Approved` |
| `MANUAL-REVIEW` | `Under Review` |
| `AUTO-REJECT` | `Rejected` |

`FraudFlag` = `true` for any non-AUTO-APPROVE decision.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| Placeholder / `{{` errors in DecisionAgent debug | Studio bound old 1.0.60 on folder 22 via FlagRecordCreator | Use 1.0.81+; run `fix-debug-overwrites.py`; debug Agentic Process |
| `no matching package` on update-version | Nupkg not in feed yet | Upload agent nupkgs from solution zip; retry |
| New `DPDDataInvestigator N` folder appeared | Used `deploy run` | Delete duplicate folders; only `update-version` on `5266330f` |
| AUTO-APPROVE on no-invoice record | DecisionAgent < 1.0.76 | Upgrade to 1.0.76+; verify `validationStatus=no_attachment` path |
| Status stuck after Driver Corrected | DataFabricSaver < 1.0.77 | Unconditional Status overwrite in 1.0.77+ |
| SQL read-back fails after save | Agent runtime limitation | 1.0.79+ trusts `update_records` response |
| `fileInvoice Field required` | BPMN attachment wiring | Ensure download output uses `target="=orchestrator.JobAttachments"` and JobArguments includes `fileInvoice` |

Folder cleanup history: `folder-cleanup-final.json` (16 duplicate folders removed, canonical folder 29 retained).

---

## Version history (1.0.72 – 1.0.81)

| Version | Highlights |
|---------|------------|
| **1.0.72** | Canonical folder 29 established; end-to-end save works; AUTO-REJECT on fraud test record |
| **1.0.74** | DecisionAgent invoice field resolution fixed in BPMN `js:` mappings |
| **1.0.75** | Dual-path BPMN (with/without invoice); **bug:** no-attachment path could AUTO-APPROVE |
| **1.0.76** | **Never AUTO-APPROVE without invoice**; `update-version` on folder 29 (no new deploy) |
| **1.0.77** | DataFabricSaver unconditional Status overwrite (Driver Corrected → Rejected) |
| **1.0.79** | Trust `update_records` response when SQL read-back unavailable |
| **1.0.80** | Removed FlagRecordCreator bindings; BPMN `js:` fallbacks; folder 29 pinned in bindings |
| **1.0.81** | `DecisionAgent_1.json` runtimeDependencies cleaned; Studio debug fix script; current stable |

Artifacts: `test-status-*.json`, `deploy-canonical-*.json`, `folder-cleanup-final.json`.

---

## Repository layout

```
DPDDataInvestigator.uipx      # Solution manifest (DocVersion)
Agentic Process/              # BPMN orchestration (Process.bpmn)
DPDInvoiceValidation/         # Invoice validation agent
FormInvestigator/             # Form metadata agent
Service Prices Investigator/  # Price intelligence agent
DecisionAgent/                # Decision synthesis agent
DataFabricSaver/              # Python coded agent (LangGraph + UiPath SDK)
resources/solution_folder/    # Packaged resource definitions for Studio/Orchestrator
scripts/                      # fix-debug-overwrites.py, helpers
STUDIO-DEBUG.md               # Studio Web debug guide
test-input*.json              # CLI test payloads
```

---

## License

Internal DPD / Xelto POC — contact repository owner for usage terms.
