# HckFleetInteli — DPD Fleet Intelligence Platform

**Hackathon / judging repository** consolidating three UiPath components into one end-to-end fleet expense fraud detection solution.

| Component | Folder | Version | Source |
|-----------|--------|---------|--------|
| **Driver App** | `driver-app/` | 1.2.11 | [dpdDriverApp](https://github.com/mikzielinski/dpdDriverApp) @ `dd3ed38` |
| **DPD Agent (Maestro)** | `dpd-agent/` | 1.0.81 | DPDDataInvestigator @ `eec1da6` |
| **Fleet Manager** | `fleet-manager/` | 2.2.2 | [dpdFleetManager](https://github.com/mikzielinski/dpdFleetManager) @ `f286860` |

**Staging org:** `mzpocevylrxu` · **Tenant:** `DefaultTenant` · **Authority:** `https://staging.uipath.com/identity_`

---

## Live Demo (GitHub Pages) — MOCKUP, no UiPath account

> **DEMO / MOCKUP only** — The [`Demo/`](./Demo/) app is a **public simulation** for judges and visitors. It does **not** use UiPath OAuth, Data Fabric, or Maestro. All data is simulated in the browser.

| | Production (`driver-app/`, `fleet-manager/`) | [`Demo/`](./Demo/) mockup |
|---|-----------------------------------------------|---------------------------|
| Auth | UiPath OAuth required | **None** |
| Backend | Data Fabric + Maestro | **localStorage / in-memory** |
| Purpose | Staging / production POC | Public E2E walkthrough |

**URL:** https://mikzielinski.github.io/HckFleetInteli/Demo/


### Publikacja na GitHub Pages (jednorazowo + pierwszy deploy)

1. **Settings → Pages → Build and deployment → Source:** wybierz **GitHub Actions** (nie „Deploy from a branch”).
2. **Actions → Deploy Demo to GitHub Pages → Run workflow** (przycisk **Run workflow**, gałąź `main`). Przy pierwszym uruchomieniu zaakceptuj środowisko **github-pages**, jeśli GitHub o to poprosi.
3. Poczekaj na zielony checkmark przy workflow, potem odśwież **Settings → Pages** — adres: **https://mikzielinski.github.io/HckFleetInteli/Demo/** (strona główna repozytorium przekierowuje do demo).

Kolejne pushy do `Demo/` lub `.github/workflows/deploy-pages.yml` na `main` budują stronę automatycznie.

Switch between **Kierowca** (driver) and **Menedżer floty** (fleet manager) in the header. Purple **DEMO / MOCKUP** banner and footer watermark make clear this is not the real UiPath-hosted apps.

See [Demo/README.md](./Demo/README.md) for local run instructions (`cd Demo && npm install && npm run dev`).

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

Both coded apps authenticate via **OAuth 2.0 Authorization Code + PKCE** using a **Non-Confidential External Application** (no client secret).

1. Create or reuse an External Application in UiPath Admin (see **[External Application (OAuth) Setup](#external-application-oauth-setup)** below for full steps, scopes, and redirect URIs).
2. Copy `.env.example` → `.env` in each app folder and set `VITE_UIPATH_CLIENT_ID` to your Application ID:

```powershell
cd driver-app
copy .env.example .env
# Edit .env — set VITE_UIPATH_CLIENT_ID (and other VITE_UIPATH_* if using another org)

cd ..\fleet-manager
copy .env.example .env
# Edit .env — set VITE_UIPATH_CLIENT_ID
```

3. Rebuild after any OAuth env change: `npm run build` (Vite embeds `VITE_*` at build time).

> **Note:** This repo ships `.env.example` only. The sample `client_id` is a **public PKCE identifier** (safe to commit). No client secrets, tokens, or `.env` files are in the repository.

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

## External Application (OAuth) Setup

Reference for judges and anyone standing up the coded web apps in a new UiPath lab. Values below match `uipath.json`, `.env.example`, and `src/utils/oauthRedirect.ts` in each app.

### Authentication model

| Element | Value |
|---------|-------|
| Application type | **Non-Confidential** (public client — no client secret) |
| Flow | **Authorization Code + PKCE** (`code_challenge_method=S256`) |
| SDK | `@uipath/uipath-typescript` (`UiPath` + `setMultiLogin()` on Fleet Manager) |
| Token use | End-user access token for Data Fabric and Orchestrator/Maestro APIs |

**Identity endpoints (staging org `mzpocevylrxu`):**

| Step | URL |
|------|-----|
| Authorize | `https://staging.api.uipath.com/mzpocevylrxu/identity_/connect/authorize` |
| Token | `https://staging.api.uipath.com/mzpocevylrxu/identity_/connect/token` |

For production, replace the API host with `https://cloud.uipath.com` and use your production org name.

### Create External Application in UiPath Admin

1. Open **Admin → External Applications**:
   - **Staging (this repo):** [staging External Apps portal](https://staging.uipath.com/mzpocevylrxu/portal_/admin/external-apps/oauth)
   - **Another org (staging):** `https://staging.uipath.com/<org-name>/portal_/admin/external-apps/oauth`
   - **Production:** `https://cloud.uipath.com/<org-name>/portal_/admin/external-apps/oauth`
2. **Add Application** → type **Non-Confidential**.
3. Enable **Authorization Code** and **PKCE** (no client secret).
4. Copy the **Application ID** — this is `VITE_UIPATH_CLIENT_ID` in each app's `.env` (staging sample: `98aa3ef7-06e0-431b-9997-1963d708bd45`).
5. Under **User scopes**, enable the scopes listed in the table below.
6. Under **Redirect URL**, register every URI from the [Redirect URIs](#redirect-uris) section (exact match required).
7. Ensure test users belong to the target org and tenant (`DefaultTenant` on staging).

You may use **one External Application for both coded apps** (same `client_id` in both `.env.example` files) or separate apps per coded web app — either way, register redirect URIs for **both** app paths.

### Required OAuth scopes (User scopes)

| Scope | Driver App | Fleet Manager | Purpose |
|-------|:----------:|:-------------:|---------|
| `DataFabric.Schema.Read` | ✓ | ✓ | Read entity schemas |
| `DataFabric.Data.Read` | ✓ | ✓ | Read `DPDPOC` / `DPDVehicleFlags` |
| `DataFabric.Data.Write` | ✓ | ✓ | Create/update expense records |
| `OR.Execution` | ✓ | ✓ | Start Maestro / Orchestrator processes |
| `OR.Jobs` | ✓ | ✓ | Poll job status |
| `OR.Folders.Read` | ✓ | ✓ | Resolve folder context |
| `PIMS` | — | ✓ | Process inventory (Fleet Manager only) |

**Scope strings in `.env` / `uipath.json`:**

| App | `VITE_UIPATH_SCOPE` |
|-----|---------------------|
| Driver App | `DataFabric.Schema.Read DataFabric.Data.Read DataFabric.Data.Write OR.Execution OR.Jobs OR.Folders.Read` |
| Fleet Manager | `DataFabric.Schema.Read DataFabric.Data.Read DataFabric.Data.Write PIMS OR.Execution OR.Jobs OR.Folders.Read` |

Fleet Manager must use the **build-time** `VITE_UIPATH_SCOPE` only — do not rely on the broader scope list injected via hosted meta tags (Identity rejects unknown scopes).

### PKCE flow (how login works)

```mermaid
sequenceDiagram
  participant User
  participant App as Coded Web App
  participant IdP as UiPath Identity
  participant API as Data Fabric / Orchestrator

  User->>App: Open hosted or localhost URL
  App->>App: resolveRedirectUri()
  User->>App: Sign in
  App->>IdP: GET /authorize (client_id, redirect_uri, scope, PKCE challenge)
  IdP->>User: Login form
  User->>IdP: Authenticate
  IdP->>App: Redirect to redirect_uri ?code=...
  App->>IdP: POST /token (code, code_verifier, same redirect_uri)
  IdP->>App: access_token (+ refresh)
  App->>API: API calls with Bearer token
```

- **No client secret** — PKCE `code_verifier` / `code_challenge` protects the public client.
- The **`redirect_uri` sent to `/authorize` must be identical** to the one sent to `/token` and to every Redirect URL registered in Admin (character-for-character; trailing slash matters).
- Query strings and hash fragments are **not** part of `redirect_uri` (e.g. `?origin=orchestratorFolder` is stripped).
- On OAuth failure, open a **clean** app URL without `?errorCode=` parameters.

### Redirect URIs

Apps resolve `redirect_uri` in this order (`src/utils/oauthRedirect.ts`):

1. Hosted meta tag `<meta name="uipath:redirect-uri" content="...">` (injected after `uip codedapp` deploy)
2. Build-time `VITE_UIPATH_REDIRECT_URI` (optional; usually empty on hosted)
3. `window.location.origin` + normalized pathname (typical for `npm run dev`)

Path normalization removes trailing `/` (except root) and `/index.html` suffixes.

#### Hosted staging (`mzpocevylrxu`)

Register **both** org-name and org-GUID hosts, **with and without** trailing slash (and optionally `/index.html`):

| App | Primary path | Example URIs |
|-----|--------------|--------------|
| Driver App | `/dpddriver/` | `https://mzpocevylrxu.staging.uipath.host/dpddriver`<br>`https://mzpocevylrxu.staging.uipath.host/dpddriver/`<br>`https://c9ffe0f3-25c8-4539-a40f-1cb8e9248fd2.staging.uipath.host/dpddriver`<br>`https://c9ffe0f3-25c8-4539-a40f-1cb8e9248fd2.staging.uipath.host/dpddriver/` |
| Fleet Manager | `/dpdmonitoring` | `https://mzpocevylrxu.staging.uipath.host/dpdmonitoring`<br>`https://mzpocevylrxu.staging.uipath.host/dpdmonitoring/`<br>`https://c9ffe0f3-25c8-4539-a40f-1cb8e9248fd2.staging.uipath.host/dpdmonitoring`<br>`https://c9ffe0f3-25c8-4539-a40f-1cb8e9248fd2.staging.uipath.host/dpdmonitoring/` |

Hosted URLs for demo:

- Driver App: https://mzpocevylrxu.staging.uipath.host/dpddriver/
- Fleet Manager: https://mzpocevylrxu.staging.uipath.host/dpdmonitoring/

Each app's login error screen lists the full candidate list from `getHostedRedirectUriCandidates()` — copy those URIs into External Application if unsure.

#### Local development (Vite)

```
http://localhost:5173
http://localhost:5173/
```

Optional `.env` override (both apps use port `5173` by default; run only one at a time, or change Vite port and register that URI):

```env
VITE_UIPATH_REDIRECT_URI=http://localhost:5173
```

For UI-only work without OAuth, set `VITE_BYPASS_AUTH=true` in `.env`.

#### Studio Web designer preview (optional)

Designer URLs differ from hosted Orchestrator URLs. If you test inside Studio Web, add the designer URL (origin + pathname, no query) to Redirect URLs, e.g.:

```
https://staging.uipath.com/mzpocevylrxu/studio_/designer/<UIPATH_PROJECT_ID>
```

Project IDs: Driver App `d4ce6c5b-1d51-4b4f-b26d-b039fa98b260`, Fleet Manager `28ac09c2-3a5c-4ba8-a78c-80883f38e6b5`. For end-to-end judging, prefer the **hosted** URLs above.

### Where `client_id` and OAuth settings go

| Location | Purpose |
|----------|---------|
| `driver-app/.env` → `VITE_UIPATH_CLIENT_ID` | Application ID for Driver App build |
| `fleet-manager/.env` → `VITE_UIPATH_CLIENT_ID` | Application ID for Fleet Manager build |
| `driver-app/uipath.json` → `clientId` | Package metadata (deploy) |
| `fleet-manager/uipath.json` → `clientId` | Package metadata (deploy) |
| `driver-app/.env.example` / `fleet-manager/.env.example` | Committed template (staging public `client_id`) |

Also set in `.env` (see `.env.example` in each app):

| Variable | Staging example |
|----------|-----------------|
| `VITE_UIPATH_ORG_NAME` | `mzpocevylrxu` |
| `VITE_UIPATH_TENANT_NAME` | `DefaultTenant` |
| `VITE_UIPATH_BASE_URL` | `https://staging.api.uipath.com` |
| `VITE_UIPATH_SCOPE` | Per-app scope string (table above) |
| `VITE_UIPATH_REDIRECT_URI` | Optional; leave empty for hosted deploy |

After changing any `VITE_UIPATH_*` value: `npm run build` and redeploy (`npm run deploy:staging` or `uip codedapp push`).

### Deploying to another UiPath lab

When moving beyond org `mzpocevylrxu`, treat OAuth as **org-specific** — create a **new** External Application in the target org; do not reuse staging `client_id` unless that app is registered in the target org.

1. **External Application** in the target org's Admin portal with PKCE + scopes from the table above.
2. **Redirect URIs** following the hosted pattern:

   ```
   https://<org-name>.staging.uipath.host/<app-path>
   https://<org-name>.staging.uipath.host/<app-path>/
   https://<org-guid>.staging.uipath.host/<app-path>
   https://<org-guid>.staging.uipath.host/<app-path>/
   ```

   | Coded app | `<app-path>` |
   |-----------|----------------|
   | Driver App | `dpddriver` |
   | Fleet Manager | `dpdmonitoring` |

   On **production** Automation Cloud, use `https://<org-name>.uipath.host/...` (no `.staging` segment).

3. **Update `.env`** in both apps: `VITE_UIPATH_CLIENT_ID`, `VITE_UIPATH_ORG_NAME`, `VITE_UIPATH_TENANT_NAME`, `VITE_UIPATH_BASE_URL`, scopes, and optionally `VITE_UIPATH_REDIRECT_URI`.
4. **Rebuild and deploy** both coded apps; verify meta `uipath:redirect-uri` in hosted page source matches a registered Redirect URL.
5. **Data Fabric entities** and **Orchestrator folder 29** must exist in the target org (or update entity IDs / folder keys in app config — see [Step 4](#step-4--data-fabric-entities-staging) and `dpd-agent/README.md`).

Fleet Manager-specific troubleshooting and production migration: [fleet-manager/docs/OAUTH-AND-REDIRECT.md](./fleet-manager/docs/OAUTH-AND-REDIRECT.md).

### OAuth checklist

- [ ] Non-Confidential External Application with Authorization Code + PKCE
- [ ] User scopes match app (Driver vs Fleet Manager `PIMS`)
- [ ] All redirect URIs registered (org name + org GUID hosts; slash variants)
- [ ] `VITE_UIPATH_CLIENT_ID` in `.env` matches Application ID
- [ ] `npm run build` with current `.env`, then deploy
- [ ] Test user is member of org and tenant
- [ ] Test in incognito on hosted URL (no stale `?errorCode=` query params)

---

## Repository structure

```
HckFleetInteli/
├── README.md                 # This file — main judging document
├── Demo/                     # Public E2E MOCKUP (GitHub Pages) — no UiPath backend
│   └── README.md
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
