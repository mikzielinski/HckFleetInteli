# Fleet Manager (Coded Web App)

DPD Fleet Manager — React/TypeScript coded web app for fleet managers to review driver expenses, inspect invoices, and trigger or monitor Maestro AI analysis.

**Version:** 2.2.2  
**Source commit:** `f286860` from [mikzielinski/dpdFleetManager](https://github.com/mikzielinski/dpdFleetManager)

See the **[main README](../README.md)** for the full hackathon solution overview, setup, and end-to-end demo instructions.

**OAuth / redirect URIs:** [External Application (OAuth) Setup](../README.md#external-application-oauth-setup) in the main README. Fleet Manager–specific detail: [docs/OAUTH-AND-REDIRECT.md](./docs/OAUTH-AND-REDIRECT.md).

## Quick start

```powershell
cd fleet-manager
npm install
copy .env.example .env
# Set VITE_UIPATH_CLIENT_ID and other VITE_* values
npm run dev
```

**Hosted URL (staging):** https://mzpocevylrxu.staging.uipath.host/dpdmonitoring/

**Package:** `DPDCarInvestigator.AppV2.DPDAppMonitor`
