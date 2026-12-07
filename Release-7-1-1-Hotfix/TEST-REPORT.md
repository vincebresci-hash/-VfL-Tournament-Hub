# Release 7.1.1 Hotfix – Testbericht

Exact HEAD: `1c4d3a4` (Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes`)  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151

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
| Bambini E2E | NOT RUN |
| Playwright Desktop/Mobile full | NOT RUN (CI pending) |
| PostgreSQL contract | NOT RUN (CI pending) |
| Owner Admin-PDF Reexport | OWNER-PENDING |
| SQL-Prod-Inventar (Service Role) | BLOCKED |

## Bekannte Lücken bis TECHNISCHER GO

1. Isoliertes Bambini-E2E (Vorschau → Übernehmen → Reload → Scoring-Reject).
2. Admin-Fidelity/Owner für U9/U10 mit realen Konfigurationen.
3. Vollständige CI am finalen HEAD grün.
4. Immutable Preview-Links + Owner-Abnahme.
