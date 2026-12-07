# Release 7.1.1 Hotfix – Testbericht

Exact HEAD: *(nach Push aktualisieren)*  
Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Preview: Branch-Alias / immutable SHA nach Deploy

| Prüfung | Ergebnis |
|---|---|
| Read-only Inventar U9/U10 (Public REST) | PASS (`u9-u10-inventory-readonly.json`) |
| PDF-Layout Unit | PASS |
| Bambini Workflow Unit | PASS |
| Bambini Priority-2 Unit | PASS |
| Bambini Owner-Workflow | **PASS** |
| PDF-Matrix 14 Fälle + visuelle Moduskontrakte | **PASS** (erneut nach Bild-Integration) |
| Admin-Fidelity U8 / U9 / U10 / U13 / U15 | PASS (2 / 2 / 3 / 3 / 2) |
| PDF Owner Admin-Exporte 6/6 | **PASS** |
| Round-Robin secondary@standings Fix | PASS |
| Sponsor-Cup Image Unit (`test:sponsor-cup-images-711`) | **PASS** |
| Registry-Kategorien (7.0.4 / 7.0.5 / Design) inkl. `sponsor-cup` | PASS |
| Turnierbilder technische Visuals (lokal) | PASS (`artifacts/tournament-images/`) |
| Turnierbilder Preview-Deploy | PENDING Push |
| Turnierbilder Owner visuell | **OWNER-PENDING** |
| CI Type/Lint/Build/Node CL + PG + Inbox + E2E | PENDING finaler HEAD (Vorstand `1272c7e` SUCCESS) |
| Applications / Sponsoren SQL | BLOCKED (RLS / kein Service-Role) |
| E2E Live-Steuerung volle Assertions | NOT RUN (Seed); Priority-2 Units PASS |

## U9/U10 Fidelity (kurz)

- U9: `competition_format=null`, 2 Gruppen, layout `groups` via Topology (**nicht** Alter), **2 Seiten** — Owner **PASS**.
- U10: `champions-league` Top16 / 3 Felder, layout `cl-multi`, **3 Seiten** — Owner **PASS**.
- U8/U13/U15 unverändert PASS + Owner PASS.

## Turnierbilder (kurz)

Slug-Override für 6 Sponsor-Cups; Prod `image_url` bleibt `/ksk-u*`; keine Migration. Details: `TURNIERBILDER-ABNAHME.md`.
