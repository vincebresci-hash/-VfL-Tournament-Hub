# Release 7.1.1 Hotfix – Testbericht

Exact HEAD: `dd8cb2253f63211e27c07720a8ce822ddb6cc754`  
Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Preview: https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app

| Prüfung | Ergebnis |
|---|---|
| Read-only Inventar U9/U10 (Public REST) | PASS (`u9-u10-inventory-readonly.json`) |
| PDF-Layout Unit | PASS |
| Bambini Workflow Unit | PASS (5) |
| Bambini Priority-2 Unit | PASS (7) |
| PDF-Matrix 14 Fälle + visuelle Moduskontrakte | PASS |
| Admin-Fidelity U8 / U9 / U10 / U13 / U15 | PASS (2 / 2 / 3 / 3 / 2) |
| Round-Robin secondary@standings Fix | PASS (Document + Matrix) |
| CI Type/Lint/Build/Node CL + PG + Inbox + E2E | PENDING Push `dd8cb22` (Vorstand `48459cd` SUCCESS) |
| Owner Admin-PDF Reexport | OWNER-PENDING |
| Applications / Sponsoren SQL | BLOCKED (RLS / kein Service-Role) |

## U9/U10 Fidelity (kurz)

- U9: `competition_format=null`, 2 Gruppen, 20+4, layout `groups`, **2 Seiten** — Abschnitte: Spielplan \| Tabellen+Endrunde+Partner.
- U10: `champions-league` Top16 / 3 Felder / 45+16, layout `cl-multi`, **3 Seiten** — Liga \| Gesamttabelle+Endrunde \| Bracket+Partner.
- U8/U13/U15 unverändert PASS.
