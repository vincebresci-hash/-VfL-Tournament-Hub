# Release 7.1.1 Hotfix – Testbericht

Exact HEAD: `af754bc` (Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes`)  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Preview: https://vf-l-tournament-glv4p715c-briefscan-s-projects.vercel.app

| Prüfung | Ergebnis |
|---|---|
| TypeScript / ESLint / Production Build | PASS |
| PDF-Layout + Bambini-Workflow Unit | PASS |
| PDF-Matrix (11 Fälle) | PASS |
| Admin-Fidelity U8 / U13 / U15 | PASS (2 / 3 / 2) |
| CI Type/Lint/Build/Node CL + PG + Inbox | PASS |
| CI Playwright E2E inkl. Bambini workflow | PASS (`47823964204`) |
| Owner Admin-PDF Reexport | OWNER-PENDING |
| U9/U10 Admin-Fidelity | NOT RUN |
| SQL-Prod-Inventar (Service Role) | BLOCKED |

## Bekannte Lücken bis TECHNISCHER GO

1. Admin-Fidelity/Owner für U9/U10 mit realen Konfigurationen.
2. Owner-Abnahme der Admin-PDF-Exporte und des Bambini-Workflows.
3. Vollständiges lesendes SQL-Inventar (Service-Role lokal nicht verfügbar).
