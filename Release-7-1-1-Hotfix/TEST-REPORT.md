# Release 7.1.1 Hotfix – Testbericht

Exact HEAD: `dab082d` (Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes`)  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Preview: https://vf-l-tournament-32bxtwcj1-briefscan-s-projects.vercel.app

| Prüfung | Ergebnis |
|---|---|
| TypeScript (`tsc --noEmit`) | PASS |
| ESLint | PASS (0 errors; vorbestehende Warnings) |
| Production Build | PASS |
| `pdf-layout.test.mjs` | PASS |
| league-admin-preview-checks | PASS |
| competition-format-guard-checks | PASS |
| plan-apply-checks | PASS |
| plan-preview-checks | PASS |
| PDF-Matrix (11 Fälle inkl. RR + U15/U13) | PASS |
| Admin-Fidelity U8 / U13 / U15 | PASS (2 / 3 / 2 Seiten) |
| CI Type/Lint/Build/Node CL | PASS (`47820101445`) |
| CI PostgreSQL contract | PASS (`47820101445`) |
| CI Playwright E2E (Release 7.0/7.1 suite) | PASS (`47820101424`, 9m21s) |
| Bambini Workflow E2E (dediziert) | NOT RUN |
| Owner Admin-PDF Reexport | OWNER-PENDING |
| SQL-Prod-Inventar (Service Role) | BLOCKED |

## Bekannte Lücken bis TECHNISCHER GO

1. Isoliertes Bambini-E2E (Vorschau → Übernehmen → Reload → Scoring-Reject).
2. Admin-Fidelity/Owner für U9/U10 mit realen Konfigurationen.
3. Owner-Abnahme der Admin-PDF-Exporte und des Bambini-Workflows.
