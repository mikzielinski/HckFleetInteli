# Demo — Public E2E Mockup (no UiPath)

> **DEMO / MOCKUP** — This folder is a **standalone simulation** for public demos on GitHub Pages.  
> It does **not** connect to UiPath Automation Cloud, Data Fabric, Maestro, or OAuth.

## What this is

| | Production apps (`driver-app/`, `fleet-manager/`) | This `Demo/` app |
|---|---------------------------------------------------|------------------|
| Backend | UiPath Data Fabric + Maestro | **None** — in-browser mock |
| Auth | OAuth 2.0 PKCE | **None required** |
| Data | Real `DPDPOC` entity | **33 pre-seeded POC records** + localStorage |
| AI analysis | Agentic BPMN process | **~3 s simulated delay** with mock decisions |

The demo reproduces the full expense flow for judges and visitors:

1. **Driver view** — submit expense (optional fake PDF), archive with status pills, correction flow
2. **Fleet Manager view** — claims register, colored decision statuses, detail panel, invoice mock preview
3. **Start Analysis** — “Analiza w toku” banner with instance id, then AUTO-APPROVE / MANUAL-REVIEW / AUTO-REJECT
4. **Manager actions** — Approve, Reject, Ask for invoice
5. **Driver correction** — Action Required → driver corrects → Driver Corrected → re-analysis

## Live demo (GitHub Pages)

**URL:** https://mikzielinski.github.io/HckFleetInteli/Demo/

No UiPath account required. State persists in your browser via `localStorage` until you click **Reset demo** or clear site data.

## Run locally

```powershell
cd Demo
npm install
npm run dev
```

Open http://localhost:5173 — Vite dev server uses `/` base path locally; production build uses `/HckFleetInteli/Demo/`.

```powershell
npm run build
npm run preview
```

## Technical notes

- **Stack:** Vite + React + TypeScript
- **State:** `localStorage` key `hckfleetinteli-demo-v1`
- **Business rule (simulated):** records without invoice → `MANUAL-REVIEW` (never AUTO-APPROVE)
- **Deploy:** `.github/workflows/deploy-pages.yml` builds only this folder

## Disclaimer

All labels, banners, and footers state that this is a **mockup**. Do not use for production fleet operations.
