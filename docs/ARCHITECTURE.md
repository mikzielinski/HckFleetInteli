# Architecture Summary

See the **[main README](../README.md)** for the full project description, component list, and setup instructions.

## Data flow

```
Driver App ──create──▶ DPDPOC (Data Fabric)
                              │
         Driver correction / Fleet Manager startAnalysis
                              ▼
                    Agentic Process (Maestro BPMN)
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
    DPDInvoiceValidation  FormInvestigator  Service Prices Investigator
              │               │               │
              └───────────────┼───────────────┘
                              ▼
                       DecisionAgent
                              ▼
                    DataFabricSaver (coded agent)
                              │
              ┌───────────────┴───────────────┐
              ▼                               ▼
         DPDPOC (status)              DPDVehicleFlags
              │                               │
              └───────────────┬───────────────┘
                              ▼
                       Fleet Manager UI
```

## Technology stack

| Layer | Technology |
|-------|------------|
| Driver / Fleet UI | React 18, TypeScript, Vite, `@uipath/uipath-typescript` |
| Maestro orchestration | BPMN (Agentic Process), Agent Builder |
| Coded agent | Python 3.11, LangGraph, UiPath SDK (`uipath.platform`) |
| Data | UiPath Data Fabric entities |
| Auth | OAuth 2.0 PKCE (External Application) — see [External Application (OAuth) Setup](../README.md#external-application-oauth-setup) |
| Deploy | UiPath CLI (`uip`) — solution pack/publish, codedapp deploy, `update-version` |

## Canonical deployment targets

All components share Orchestrator folder **Shared/DPDDataInvestigator 29** (`5266330f-6d76-4cfa-a318-4cf18e02c8d3`).

Solution version **1.0.81** is the current stable release.
