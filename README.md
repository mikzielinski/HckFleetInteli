# HckFleetInteli — DPD Fleet Intelligence Platform

**Hackathon / judging repository** consolidating three UiPath components into one end-to-end fleet expense fraud detection solution.

| Component | Folder | Version | Source |
|-----------|--------|---------|--------|
| **Driver App** | `driver-app/` | 1.2.11 | [dpdDriverApp](https://github.com/mikzielinski/dpdDriverApp) @ `dd3ed38` |
| **DPD Agent (Maestro)** | `dpd-agent/` | 1.0.81 | DPDDataInvestigator @ `eec1da6` |
| **Fleet Manager** | `fleet-manager/` | 2.2.2 | [dpdFleetManager](https://github.com/mikzielinski/dpdFleetManager) @ `f286860` |

**Staging org:** `mzpocevylrxu` · **Tenant:** `DefaultTenant` · **Authority:** `https://staging.uipath.com/identity_`

---

## 1. Project Description

### Problem

Fleet operators receive thousands of driver expense submissions (fuel, maintenance, tolls). Manual review is slow, inconsistent, and vulnerable to fraud — inflated prices, missing invoices, mismatched vendor details, and repeat offenders across vehicles.

### Solution

**HckFleetInteli** is an AI-powered fleet expense intelligence platform built on UiPath. It automates invoice validation, form anomaly detection, and market price benchmarking, then synthesizes a fraud decision and persists results to Data Fabric — all orchestrated by a Maestro agentic BPMN process.

Three applications share a single Data Fabric data model:

```mermaid
flowchart LR
    subgraph Driver["Driver App (Coded Web App)"]
        D1[Submit expense + invoice]
        D2[Correction save]
    end

    subgraph Maestro["DPD Agent (Maestro BPMN)"]
        M1[Agentic Process]
        M2[Invoice / Form / Price agents]
        M3[DecisionAgent]
        M4[DataFabricSaver coded agent]
    end

    subgraph Fleet["Fleet Manager (Coded Web App)"]
        F1[Review AI results]
        F2[Start / poll analysis]
        F3[Vehicle flags & insights]
    end

    subgraph DF["Data Fabric"]
        E1[(DPDPOC)]
        E2[(DPDVehicleFlags)]
    end

    D1 --> E1
    D2 -->|startMaestroReanalysis| M1
    F2 -->|startAnalysis| M1
    M1 --> M2 --> M3 --> M4
    M4 --> E1
    M4 --> E2
    E1 --> F1
    E2 --> F3
```

### End-to-end flow

1. **Driver submits expense** — The Driver App creates a `DPDPOC` record in Data Fabric with vehicle, company, service details, net price, and optional invoice attachment (`InvoiceRecipt`).
2. **Maestro agentic process analyzes** — Triggered manually from Fleet Manager, automatically after a driver correction, or via CLI. The **Agentic Process** BPMN loads the record, branches on invoice presence, and runs specialized AI agents:
   - **DPDInvoiceValidation** — validates PDF invoice (vendor, tax ID, document integrity)
   - **FormInvestigator** — detects form metadata anomalies
   - **Service Prices Investigator** — compares declared price vs regional benchmarks
   - **DecisionAgent** — synthesizes signals into `AUTO-APPROVE`, `MANUAL-REVIEW`, or `AUTO-REJECT`
   - **DataFabricSaver** (coded agent) — writes status, fraud flag, fleet manager note, and vehicle flags back to Data Fabric
3. **Fleet Manager reviews and decides** — Fleet managers see AI analysis results, invoice preview, vehicle flag history, and compliance insights. They can start analysis, monitor Maestro instances, and export reports.
4. **Data Fabric as system of record** — Both apps read/write the same entities; Maestro is the intelligence layer between submission and review.

### Critical business rule

**Never AUTO-APPROVE without an invoice.** Records with no attachment always route to `MANUAL-REVIEW` (enforced in BPMN, DecisionAgent 1.0.76+, and DataFabricSaver 1.0.76+).

### Integration between components

| Trigger | Source | Target | Mechanism |
|---------|--------|--------|-----------|
| New expense | Driver App | Data Fabric | `DPDPOC` entity create via Data Fabric API |
| Driver correction | Driver App | Maestro | `startMaestroReanalysis()` → Agentic Process on folder 29 |
| Manual analysis | Fleet Manager | Maestro | `startAnalysis()` → same Agentic Process |
| Auto-resume polling | Fleet Manager | Maestro | `findRecentInstanceForRecord()` polls recent instances |
| Persist decision | Maestro | Data Fabric | DataFabricSaver coded agent |
| Display results | Fleet Manager / Driver App | Data Fabric | Read `DPDPOC` status + `DPDVehicleFlags` |

All three components target the **same canonical Orchestrator folder**:

| Setting | Value |
|---------|-------|
| Folder path | `Shared/DPDDataInvestigator 29` |
| Folder key | `5266330f-6d76-4cfa-a318-4cf18e02c8d3` |
| Feed ID | `c85c826b-4e29-4b0a-bafc-236c5374d65b` |
| Agentic Process release key | `6a044bd0-c1ea-4953-a292-653380fff89c` |
| Process input | `InRecord_Id` (DPDPOC record GUID) |

---

## 2. UiPath Components

| Component | Used in | Purpose |
|-----------|---------|---------|
| **Maestro / Agentic Process (BPMN)** | `dpd-agent/` | End-to-end orchestration; exclusive gateway for invoice/no-invoice paths |
| **Agent Builder agents** | `dpd-agent/` | DPDInvoiceValidation, FormInvestigator, Service Prices Investigator, DecisionAgent |
| **Coded Agents (Python / LangGraph)** | `dpd-agent/DataFabricSaver/` | Persist decisions to Data Fabric via UiPath SDK |
| **Coded Web Apps (React / TypeScript / Vite)** | `driver-app/`, `fleet-manager/` | Driver submission UI and fleet manager dashboard |
| **Data Fabric entities** | All components | `DPDPOC` (`4e2e38d9-bf4a-f111-8ef3-000d3a261acd`), `DPDVehicleFlags` (`8d83c3fe-c34a-f111-8ef3-000d3a261acd`) |
| **Orchestrator folders & releases** | Maestro + apps | Canonical folder 29; six process releases (see below) |
| **UiPath CLI (`uip`)** | Deploy & test | Solution pack/publish, coded app deploy, Maestro BPMN run, `update-version` |
| **External Application (OAuth 2.0 PKCE)** | Both coded apps | Non-confidential app with Data Fabric + Orchestrator scopes |
| **Document Understanding / invoice validation** | DPDInvoiceValidation agent | PDF attachment validation within Agent Builder |
| **Integration Service** | Not used | All integration via Data Fabric API and Orchestrator/Maestro APIs |

### Orchestrator process releases (v1.0.81)

| Process | Release key |
|---------|-------------|
| Agentic Process | `6a044bd0-c1ea-4953-a292-653380fff89c` |
| DecisionAgent | `9a87b692-a85b-4bf9-91cb-bc1d82633391` |
| DataFabricSaver | `78a94dc0-521e-413b-afc0-f1c925fd63fa` |
| DPDInvoiceValidation | `db35a129-c2c0-41cc-9780-c6d582280bcf` |
| FormInvestigator | `f8bee44c-ef63-4164-b4b7-8a65214c556d` |
| Service Prices Investigator | `efabef6c-b85b-486c-afd0-608102f33b5b` |

### Hosted app URLs (staging)

| App | URL | Package |
|-----|-----|---------|
| Driver App | https://mzpocevylrxu.staging.uipath.host/dpddriver/ | `DPDCarInvestigator.AppV2.DPDDriverExpense` |
| Fleet Manager | https://mzpocevylrxu.staging.uipath.host/dpdmonitoring/ | `DPDCarInvestigator.AppV2.DPDAppMonitor` |

---

## 3. Agent Type

This solution uses **both Coded Agents AND low-code / agentic (Maestro BPMN orchestration)**.

### Maestro BPMN orchestration

| Name | Type | Role |
|------|------|------|
| **Agentic Process** | BPMN (Process Orchestration) | Entry point; loads DPDPOC record, branches on invoice attachment, chains all agents, invokes DataFabricSaver |

### Agent Builder agents (low-code / agentic)

| Name | Role |
|------|------|
| **DPDInvoiceValidation** | Validates invoice PDF attachment — vendor identity, tax ID, document checks |
| **FormInvestigator** | Analyzes driver form metadata for inconsistencies and anomalies |
| **Service Prices Investigator** | Compares declared net price against regional market benchmarks |
| **DecisionAgent** | Combines all agent signals into final decision: `AUTO-APPROVE`, `MANUAL-REVIEW`, or `AUTO-REJECT` |

### Coded agents (Python / LangGraph)

| Name | Role |
|------|------|
| **DataFabricSaver** | Writes `DPDPOC` status (`Approved` / `Under Review` / `Rejected`), `FraudFlag`, `FleetManagerNote`; creates/updates `DPDVehicleFlags` records via UiPath SDK `entities.update_records` |

---

## 4. Setup Instructions

### Prerequisites

| Tool | Version | Notes |
|------|---------|-------|
| UiPath Automation Cloud account | — | Staging org access (`mzpocevylrxu`) |
| **UiPath CLI** (`uip`) | 1.195+ | `npm install -g @uipath/cli` |
| **Node.js** | 18+ | For coded web apps |
| **Python** | 3.11+ | For DataFabricSaver validation |
| **uv** | latest | Python dependency manager (`cd dpd-agent/DataFabricSaver && uv sync`) |
| **.NET SDK** | 8+ | Required by `uip solution pack` |

### Step 1 — Clone repository

```powershell
git clone https://github.com/mikzielinski/HckFleetInteli.git
cd HckFleetInteli
```

### Step 2 — UiPath CLI login

```powershell
uip login --organization mzpocevylrxu --tenant DefaultTenant --authority https://staging.uipath.com/identity_
uip login status --output plain
```

### Step 3 — Configure OAuth / External Application

Both coded apps use OAuth 2.0 PKCE with a **Non-Confidential External Application**.

**Required user scopes:**

```
DataFabric.Schema.Read DataFabric.Data.Read DataFabric.Data.Write PIMS OR.Execution OR.Jobs OR.Folders.Read
```

(Driver App does not require `PIMS`; Fleet Manager does.)

**Redirect URIs to register:**

| App | Redirect URI |
|-----|--------------|
| Driver App | `https://mzpocevylrxu.staging.uipath.host/dpddriver/` |
| Driver App (local) | `http://localhost:5173` |
| Fleet Manager | `https://mzpocevylrxu.staging.uipath.host/dpdmonitoring` |
| Fleet Manager (local) | `http://localhost:5173` |

Copy `.env.example` → `.env` in each app folder and set `VITE_UIPATH_CLIENT_ID` to your External Application client ID:

```powershell
cd driver-app
copy .env.example .env
# Edit .env — set VITE_UIPATH_CLIENT_ID

cd ..\fleet-manager
copy .env.example .env
# Edit .env — set VITE_UIPATH_CLIENT_ID
```

> **Note:** This repo includes `.env.example` files only. No secrets, tokens, or `.env` files are committed.

### Step 4 — Data Fabric entities (staging)

Entities are pre-provisioned in the staging org:

| Entity | Entity ID | Key fields |
|--------|-----------|------------|
| **DPDPOC** | `4e2e38d9-bf4a-f111-8ef3-000d3a261acd` | `CarRegistration`, `CompanyName`, `TaxID`, `ServiceName`, `NetPrice`, `InvoiceRecipt`, `Status`, `FraudFlag`, `FleetManagerNote` |
| **DPDVehicleFlags** | `8d83c3fe-c34a-f111-8ef3-000d3a261acd` | `CarRegistration`, `Severity`, `FlagType`, `FlagStatus`, `AIConfidenceScore` |

Judges with access to org `mzpocevylrxu` can use these entities directly. For other orgs, recreate entities with matching field schemas.

### Step 5 — Deploy Maestro solution (folder 29 pattern)

> **CRITICAL:** Never use `uip solution deploy run` — it creates duplicate Orchestrator folders. Always use `update-version` on the canonical folder.

```powershell
cd dpd-agent

# Validate coded agent
uip agent validate ./DataFabricSaver

# Sync to Studio Web
uip solution upload . --force

# Pack and publish (version from DPDDataInvestigator.uipx → DocVersion = 1.0.81)
uip solution pack . dist --name DPDDataInvestigator --version 1.0.81
uip solution publish dist\DPDDataInvestigator_1.0.81.zip --wait

# Update all 6 processes on canonical folder 29
$FK = "5266330f-6d76-4cfa-a318-4cf18e02c8d3"
$VER = "1.0.81"

uip or processes update-version 6a044bd0-c1ea-4953-a292-653380fff89c --package-version $VER --folder-key $FK
uip or processes update-version 9a87b692-a85b-4bf9-91cb-bc1d82633391 --package-version $VER --folder-key $FK
uip or processes update-version 78a94dc0-521e-413b-afc0-f1c925fd63fa --package-version $VER --folder-key $FK
uip or processes update-version db35a129-c2c0-41cc-9780-c6d582280bcf --package-version $VER --folder-key $FK
uip or processes update-version f8bee44c-ef63-4164-b4b7-8a65214c556d --package-version $VER --folder-key $FK
uip or processes update-version efabef6c-b85b-486c-afd0-608102f33b5b --package-version $VER --folder-key $FK

# Fix Studio Web debug bindings
uip solution upload . --force
python scripts/fix-debug-overwrites.py
```

Verify:

```powershell
uip maestro bpmn process list --folder-key 5266330f-6d76-4cfa-a318-4cf18e02c8d3 --output plain
```

See [dpd-agent/README.md](./dpd-agent/README.md) and [dpd-agent/STUDIO-DEBUG.md](./dpd-agent/STUDIO-DEBUG.md) for detailed deploy and troubleshooting.

### Step 6 — Deploy coded apps

**Driver App:**

```powershell
cd driver-app
npm install
npm run deploy:staging
# Or: .\.uipath\deploy-dpddriver.ps1
```

**Fleet Manager:**

```powershell
cd fleet-manager
npm install
npm run deploy:staging
# Or: .\.uipath\deploy-dpdmonitoring.ps1
```

For local development without deploy:

```powershell
npm run dev
# Set VITE_BYPASS_AUTH=true in .env for mock data (Driver App / Fleet Manager)
```

### Step 7 — Test with sample record IDs

Pre-existing staging records for CLI smoke tests:

| Scenario | Record ID | Input file |
|----------|-----------|------------|
| With invoice (fraud → AUTO-REJECT) | `4e72ce52-2113-4e16-89bd-019e06f75877` | `dpd-agent/test-input.json` |
| No attachment (→ MANUAL-REVIEW) | `eaf339f7-3815-4b97-b7fb-019e06f75842` | `dpd-agent/test-input-no-invoice.json` |

CLI test:

```powershell
cd dpd-agent
$FK = "5266330f-6d76-4cfa-a318-4cf18e02c8d3"
$RK = "6a044bd0-c1ea-4953-a292-653380fff89c"
$FEED = "c85c826b-4e29-4b0a-bafc-236c5374d65b"

uip maestro bpmn process run `
  "DPDDataInvestigator.agentic.Agentic.Process:1.0.81" $FK `
  --release-key $RK --feed-id $FEED `
  --inputs "@test-input.json" --output json
```

Wait ~150 seconds, then check instance variables:

```powershell
uip maestro bpmn instance variables <JobKey> --folder-key $FK --output json
```

Expected: `validationStatus=failed`, decision `AUTO-REJECT` for the fraud record; `validationStatus=no_attachment`, decision `MANUAL-REVIEW` for the no-invoice record.

### Step 8 — End-to-end demo

1. Open **Driver App** at https://mzpocevylrxu.staging.uipath.host/dpddriver/
2. Log in with UiPath account (or use local dev with `VITE_BYPASS_AUTH=true`)
3. Submit a new expense with vehicle registration, service details, and invoice attachment
4. Open **Fleet Manager** at https://mzpocevylrxu.staging.uipath.host/dpdmonitoring/
5. Find the new record, click **Start Analysis** (or wait for auto-trigger after driver correction)
6. Observe Maestro instance progress; after completion, review AI decision, fraud flag, and vehicle flags
7. Optionally: edit the expense in Driver App (correction save) → Maestro re-analysis triggers automatically → Fleet Manager polls and displays updated results

---

## Repository structure

```
HckFleetInteli/
├── README.md                 # This file — main judging document
├── .gitignore
├── docs/
│   └── ARCHITECTURE.md       # Architecture summary
├── driver-app/               # Driver Expense Manager (React coded app v1.2.11)
│   ├── README.md
│   ├── .env.example
│   └── src/
├── fleet-manager/            # Fleet Manager dashboard (React coded app v2.2.2)
│   ├── README.md
│   ├── .env.example
│   ├── docs/                 # Detailed app docs (OAuth, deploy, testing)
│   └── src/
└── dpd-agent/                # Maestro solution DPDDataInvestigator v1.0.81
    ├── README.md             # Detailed deploy, test, troubleshooting
    ├── STUDIO-DEBUG.md
    ├── DPDDataInvestigator.uipx
    ├── Agentic Process/      # BPMN orchestration
    ├── DPDInvoiceValidation/
    ├── FormInvestigator/
    ├── Service Prices Investigator/
    ├── DecisionAgent/
    ├── DataFabricSaver/      # Python coded agent
    ├── test-input*.json
    └── scripts/
```

---

## Secrets and excluded files

This repository intentionally **does not include**:

- `.env` files (use `.env.example` as template)
- OAuth tokens, API keys, or credentials
- `node_modules/`, `dist/`, build artifacts (`.nupkg`, `.zip`)
- Machine-specific Studio debug state (`userProfile/`)
- UiPath CLI auth cache (`.uipath/.auth`)

Judges must create their own External Application and configure `.env` locally.

---

## License

Internal DPD / Xelto POC — contact repository owner for usage terms.
