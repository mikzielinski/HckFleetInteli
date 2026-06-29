# Driver App (Coded Web App)

Xelto Express — Driver Expense Manager. React/TypeScript coded web app for drivers to submit fleet expenses with invoice attachments to Data Fabric.

**Version:** 1.2.11  
**Source commit:** `dd3ed38` from [mikzielinski/dpdDriverApp](https://github.com/mikzielinski/dpdDriverApp)

See the **[main README](../README.md)** for the full hackathon solution overview, setup, and end-to-end demo instructions.

## Quick start

```powershell
cd driver-app
npm install
copy .env.example .env
# Set VITE_UIPATH_CLIENT_ID and other VITE_* values
npm run dev
```

**Hosted URL (staging):** https://mzpocevylrxu.staging.uipath.host/dpddriver/

**Package:** `DPDCarInvestigator.AppV2.DPDDriverExpense`

After a driver correction save, the app automatically re-triggers the Maestro **Agentic Process** on canonical folder 29.
