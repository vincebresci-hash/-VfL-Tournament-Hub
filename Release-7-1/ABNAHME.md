# Release 7.1 – Abnahme (A–L + Owner Acceptance P1–P9)

Stand: 2026-12-06  
Branch: `feat/release-7-1-smart-tournament-control`  
PR #149: **bleibt Draft** — **kein Freigeben** für Produktion  
Freigabestatus: **TECHNISCHER GO – OWNER-ABNAHME BEREIT** (isolierte Gates) — **PRODUKTIONS-NO-GO** für Merge, Prod-Migration und Prod-Deploy ohne Freigabe

### Phasen G–K

| Phase | Inhalt | Unit/Contract | PG Runtime / E2E |
|-------|--------|---------------|------------------|
| G | Ergebnis-Reset Einzel/Voll, Admin-Board, Cascade | `test:release7-1-result-reset` **PASS** | PG + E2E **PASS** |
| H | Zentrale Live-Qualifikation CL/Classic | `test:release7-1-qualification` **PASS** | — |
| I | Sticky-Nav, Progress, Schedule-Filter | Code + LivePageView | E2E Control |
| J | Bracket auf Live, Platz-3→Finale, Meine Mannschaft | Quali-Test + Bracket-Order **PASS** | Screens KO |
| K | Polish + Migration-Hinweis ohne SQL | Docs | — |
| L | 52-Sim Reset-Baseline + Re-Sim | `test:release7-1-cl-sim` **PASS** (offline) | kein integrierter PG-52 |

### Owner Acceptance Polish P1–P9

| ID | Inhalt | Ergebnis |
|----|--------|----------|
| P1 | Zentraler Hint „Diese Funktion steht nach der nächsten Systemaktualisierung zur Verfügung.“; Reset disabled vor Click; Edit bleibt | **PASS** |
| P2 | Kompakte Ergebniszeile Desktop; Ungespielt≠0:0; aria Heimtore/Gasttore/Ergebnis speichern | **PASS** |
| P3 | Dynamische Quali unverändert zentral | **PASS** (reuse) |
| P4 | KO-Label `VF 1` (kein `VF VF 1`); Platzhalter; Liste | **PASS** |
| P5 | Keine Doppelung Nächstes/Nächste; Pause-Zustand; kein LIVE aus Uhr | **PASS** |
| P6 | Sticky Nav; leere Sidebar hide; keine Technik-Phrasen (Control HQ / Draft Verspätung / Hub-Live) | **PASS** |
| P7 | PG Baseline + Full-Reset vs Helper 5×2 | **PASS 163/163** lokal |
| P8 | Screenshots 360/390/768/1024/1440/1920 Admin/Public/Qual/KO | **PASS** 42/42 Harness |
| P9 | Docs DE + CI Exact HEAD | nach Push |

## Scope

SMART TOURNAMENT CONTROL A–L + Owner Acceptance. **Nicht** im Scope: Arena/TV (7.2), 7.3, Prod-Migration, Prod-Deploy, Merge ohne Freigabe, Normannia/Club-Identity.

## Umgebung / Grenzen

- Windows 11, Node 24, disposable PostgreSQL 17.11 (localhost-only).
- **Keine** Migration und **keine** mutierenden 7.1-Tests gegen Prod `ogopebvpojuvheimzged` oder Vercel Preview.

## Preview-Sicherheit

| Prüfung | Ergebnis |
|---------|----------|
| Vercel Preview | SSO-geschützt |
| Separates Preview-Supabase? | **Nein** nachweisbar → vermutet Prod-DB |
| Folge | **Keine** mutierenden 7.1-Tests / **kein** Schema-Apply gegen Preview |

## Technische Gates

| # | Gate | Ergebnis |
|---|------|----------|
| 1–9 | tsc / lint / build / Unit 7.1 HQ–Messages | **PASS** (CI) |
| 10 | `test:release7-1-cl-sim` | **PASS** offline 52 + Reset-Baseline |
| 10b | result-reset / qualification Contract | **PASS** |
| 10c | PG Result-Reset BEFORE/AFTER | **PASS** |
| 20–22 | PG Migrationen + RLS + Concurrency inkl. Full-Reset/Helper | **PASS 163/163** |
| 23–23b | Playwright Control + Result-Reset | **PASS (E2E CI)** |
| 25 | CI Exact HEAD | nach Push |

## Checkliste (Kurz)

- [x] Control HQ / Helper / Live / Reset / Quali / KO / Live-Center
- [x] Migration-Hinweis ohne SQL; Reset-Buttons vor Click disabled
- [x] Kompakte Ergebnisverwaltung; Ungespielt ≠ 0:0
- [x] Full-Reset vs Helper 5 Cases × beide Reihenfolgen
- [x] Screenshots 6 Viewports Pflichtflächen
- [x] 52-Sim **offline PASS**; integrierter PG-52 **nicht gelaufen**
- [x] Draft bleibt Draft; PRODUKTIONS-NO-GO

## Screenshots (P8)

| Datei-Muster | Inhalt |
|--------------|--------|
| `r71-admin-control-{360…1920}.png` | Turniersteuerung |
| `r71-admin-helper-field-*.png` | Helfer Feld |
| `r71-public-live-*.png` | Public Live Cards |
| `r71-public-qual-*.png` | Qualifikations-Tabelle |
| `r71-public-ko-list-*.png` | KO Bracket/Liste |

## Artefakte

- PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149 (Draft)
- Verdikt: `Release-7-1/TECHNICAL-GO-NO-GO.md`
- Matrix: `Release-7-1/REQUIREMENTS-MATRIX.md`, `TEST-MATRIX.md`, `STATUS.md`

## Technisches GO/NO-GO

**TECHNISCHER GO – OWNER-ABNAHME BEREIT** für Draft Preview / Owner Preview.  
**PRODUKTIONS-NO-GO** für Merge, Prod-Migration, Prod-Deploy ohne ausdrückliche Owner-Freigabe.  
Draft PR #149 wird **nicht** freigegeben.
