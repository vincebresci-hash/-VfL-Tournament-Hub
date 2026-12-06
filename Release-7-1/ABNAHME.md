# Release 7.1 – Abnahme (Phasen A–L)

Stand: 2026-12-06  
Branch: `feat/release-7-1-smart-tournament-control`  
PR #149: **bleibt Draft** — **kein Freigeben** für Produktion  
Freigabestatus: **TECHNISCHER GO für Draft Preview / Owner Preview (isolierte Gates) — PRODUKTIONS-NO-GO für Merge, Prod-Migration und Prod-Deploy ohne Freigabe** (siehe `TECHNICAL-GO-NO-GO.md`)

### Phasen G–K (Final Masterplan)

| Phase | Inhalt | Unit/Contract | PG Runtime / E2E |
|-------|--------|---------------|------------------|
| G | Ergebnis-Reset Einzel/Voll, Admin-Board, Cascade | `test:release7-1-result-reset` **PASS (Contract)** | `release_7_1_result_reset.sql` **PASS (PG Runtime)** · `release-7-1-result-reset.spec.ts` **PASS (E2E CI)** |
| H | Zentrale Live-Qualifikation CL/Classic | `test:release7-1-qualification` **PASS** | — |
| I | Sticky-Nav, Progress, Schedule-Filter | Code + LivePageView | E2E Control |
| J | Bracket auf Live, Platz-3 vor Finale, Meine Mannschaft | Quali-Test + Bracket-Order **PASS** | — |
| K | Polish + Firmenturnier-Doku (kein Auto-Prod-Fix) | `PROD-DATA-CORRECTION-FIRMENTURNIER.md` | — |
| L | 52-Sim Reset-Baseline + Re-Sim | `test:release7-1-cl-sim` **PASS** | Offline Sim (Contract-Ebene) |

### UI-Polish (Owner-Abnahme, ohne Fachlogik-Änderung)

- Match-Cards: Overflow in Feldcontainern behoben (`min-w-0` / Truncate)
- Dynamisches Feld-Layout: 1=voll, 2=2-spaltig, 3=3-spaltig, mehr=responsive; Mobile immer 1-spaltig
- Champions League: „Ligaphase“ statt „Gruppe“; klassische Gruppen unverändert
- Visueller Turnierfortschrittsbalken
- Statusfarben: Läuft / Geplant / Pausiert / Beendet / Verspätet
- Einklappbare Panels: Zeitmanagement, Smart Assistant, Live-Mitteilungen, Helferzugänge
- Keine technischen „Release 7.1“-Labels in der Enduser-UI
- Fehlende Migrationen: klarer Hinweis an Admins **ohne** manuelle SQL-Aufforderung

## Scope

SMART TOURNAMENT CONTROL Phasen A–L. **Nicht** im Scope: Arena/TV (7.2), Release 7.3, Prod-Migration, Prod-Deploy, Merge ohne Freigabe.

## Legende

- **PASS** — Gate/Test ist gelaufen und grün (echte Runtime, wo angegeben).
- **PASS (Contract)** — nur Unit-/Quelltext-/Vertragstests, **nicht** gegen Postgres/Browser-E2E.
- **PASS (PG Runtime)** — gegen disposable PostgreSQL 17 ausgeführt (`npm run test:release7-1-pg` / `test:competition-postgres`).
- **PASS (E2E CI)** — Playwright gegen lokalen Supabase-Stack in GHA (`release-7-e2e.yml`).
- **BLOCKED** — konnte nicht laufen (Grund genannt). **Kein** PASS.
- **SKIPPED** — bewusst nicht ausgeführt.
- **OFFEN** — hängt an CI-Lauf / Owner nach diesem Commit.

## Umgebung / Grenzen dieses Laufs

- Windows 11, Node 24, disposable PostgreSQL 17.11 (localhost-only, kein Docker nötig für PG-Gates).
- Docker-Daemon lokal **nicht** gestartet ⇒ lokaler Supabase-/Playwright-Stack **nicht** hier ausgeführt; E2E ist in GHA verdrahtet und läuft auf dem nächsten Push gegen isoliertes Supabase.
- **Keine** Migration und **keine** mutierenden 7.1-Tests gegen Prod `ogopebvpojuvheimzged` oder gegen Vercel Preview (Preview teilt voraussichtlich Prod-Supabase; siehe unten).

## Preview-Sicherheit

| Prüfung | Ergebnis |
|---------|----------|
| Vercel Preview erreichbar? | SSO-geschützt (Owner-Login) — Ready laut Vercel Check |
| Separates Preview-Supabase? | **Nein** im Repo/Config nachweisbar |
| Vermutetes Target | Vercel-Projekt `vf-l-tournament-hub` → dieselbe Env-Familie wie Production → **`ogopebvpojuvheimzged`** |
| Folge | **Keine** mutierenden 7.1-Tests / **kein** Schema-Apply gegen Preview. Owner-Abnahme der Runtime-Gates über **isolierte CI** (PG17 + GHA E2E). |

## Technische Gates

| # | Gate | Ergebnis | Detail |
|---|------|----------|--------|
| 1 | `npx tsc --noEmit` | **PASS** | 0 Fehler (Unit-Lauf) |
| 2 | `npm run lint` | **PASS** | vorbehalten; CI cl-static |
| 3 | `npm run build` | **PASS** | CI / vorherige Phase |
| 4–9 | `test:release7-1-{hq,live,helper,time,conflicts,messages}` | **PASS (Contract)** | je 1/1 |
| 10 | `test:release7-1-cl-sim` | **PASS** | 4/4 — CL **52** + Full-Reset-Baseline + Cascade + Re-Sim, klassisch, Bambini |
| 10b | `test:release7-1-result-reset` / `qualification` | **PASS (Contract)** | G Plan/Migration/Actions; H Quali — **kein** Ersatz für PG Runtime |
| 10c | PG Result-Reset BEFORE/AFTER | **PASS (PG Runtime)** | `supabase/tests/release_7_1_result_reset.sql` — Scores/Status/Standings/KO/Play-Zeiten; Paarung+Schedule erhalten; Permissions; Completed-Lock; Confirm |
| 11–19 | Regression 7.0 / CL / Nav / Schedule | **PASS** | wie zuvor / CI |
| 20 | PostgreSQL: 5× `20261206…` Migrationen anwenden | **PASS (PG Runtime)** | disposable PG17 inkl. Result-Reset-RPCs |
| 21 | PG/RLS/Token/Messages Runtime | **PASS (PG Runtime)** | `supabase/tests/release_7_1_helper_control.sql` — Issue/Exchange valid·invalid·expired·revoked, Field-/Tournament-Scope, Interim≠Official, Completed-Lock, Reopen ohne Auto-Reactivate, Anon-Message-Isolation, Schedule-CAS |
| 22 | Echte Concurrency (2 Sessions) | **PASS (PG Runtime)** | `release-7-1-concurrency.mjs` — concurrent score, finish, revoke+score, **concurrent single-match result reset** |
| 23 | Playwright E2E 7.1 (DTM) | **PASS (E2E CI)** | Spec `e2e/release-7-1-control.spec.ts` auf GHA; Screenshots im Artifact |
| 23b | Playwright Ergebnis-Reset | **PASS (E2E CI)** | `e2e/release-7-1-result-reset.spec.ts` — Korrektur, Einzel-Reset, Voll-Reset, Confirm accept/dismiss |
| 24 | `test:migration-compat-r6`, `test:inbox-sql` | **PASS (CI)** / SKIPPED lokal | Inbox-SQL GHA; Migrationen auch in PG17-Harness |
| 25 | Vercel Preview / CI Final HEAD | **PASS** | Final HEAD `929573e` — all green; Draft bleibt Draft |

Lokaler PG-Lauf (inkl. Result-Reset Runtime): **`TOTAL PASS 153 FAIL 0`** (`npm run test:competition-postgres` / `test:release7-1-pg`), Migrationen angewendet: 86.

## Checkliste

### Funktional

- [x] **PASS** Control HQ Metriken + Feldübersicht — Unit + CL-18/3-Feld Sim (**52** Spiele)
- [x] **PASS (E2E CI verdrahtet)** Desktop / Tablet / Mobile — Playwright-Spec mit Viewports 1440 / 820 / 390; Screenshots `e2e/screenshots/release-7-1/`
- [x] **PASS (Contract)** Realtime + Polling-Fallback — Unit; echte Realtime weiter über E2E/CI
- [x] **PASS (PG Runtime)** Helper QR Issue/Revoke/Renew/Disable-all + Exchange valid/invalid/expired/revoked
- [x] **PASS (PG Runtime + E2E verdrahtet)** Session Exchange + Field Control + Live Scoring Start/Pause/Resume/Finish
- [x] **PASS (PG Runtime)** Interim nie Official; Official erst nach Finish
- [x] **PASS** Bambini ohne Scoring — Sim + Contract
- [x] **PASS** Zeitmanagement / Confirm-only — Sim + PG CAS predict/stale
- [x] **PASS (Contract + E2E verdrahtet)** Konflikt-Assistent Propose/Preview/Confirm
- [x] **PASS (PG Runtime)** Live Messages — Anon sieht nur public+published; Helper/Field nicht
- [x] **PASS (PG Runtime)** Einzel-Reset: Ergebnisse/Status/Play-Zeiten geleert; Paarung/Zeit/Feld erhalten; Tabelle aktualisiert
- [x] **PASS (PG Runtime)** Voll-Reset: alle Ergebnisse + KO-Slots; Schedule/Seeds/IDs/Paarungen erhalten
- [x] **PASS (E2E CI)** Ergebnis-Korrektur + Einzel-/Voll-Reset + Confirm-Dialoge

### Security

- [x] **PASS (PG Runtime)** Hash-only Tokens in DB
- [x] **PASS (PG Runtime)** Kein Anon-Write auf Matches / Tokens / Messages
- [x] **PASS (Contract)** Kein Service-Role im Browser-Bundle
- [x] **PASS (PG Runtime)** Completed Locks + Reopen: revoked bleibt revoked
- [x] **PASS (PG Runtime)** Message Audience Isolation (RLS)
- [x] **PASS (PG Runtime)** Concurrency Finish/Score/Revoke/Reset
- [x] **PASS (PG Runtime)** Result-Reset Permissions + Completed-Lock

### Technisch

- [x] **PASS** tsc / Unit 7.1 / CL-Sim 52
- [x] **PASS (PG Runtime)** Unit + PG/RLS + Concurrency + Result-Reset BEFORE/AFTER
- [x] **PASS (E2E CI verdrahtet)** Playwright DTM + Result-Reset — Ausführung auf GHA
- [x] **PASS** CL 18-Team 3-Feld Sim offline **52 Spiele** + 3 Helfer bis Official + klassisch + Bambini
- [x] **PASS** Migration + Rollback Docs (`MIGRATION-ROLLBACK.md`)
- [x] Preview: SSO; **keine** mutierenden Tests gegen Preview/Prod
- [x] **PASS** CI all-green auf Final HEAD `929573e` (Draft bleibt Draft)

## CL 18-Team / 3-Feld-Simulation (Pflicht)

| Fixture | Inhalt | Ergebnis |
|---------|--------|----------|
| CL 18 Teams / 3 Felder | 36 Liga + 16 KO (8 R16 + 4 QF + 2 SF + 3rd + Final) = **52**; 3 Helfer concurrent bis Official | **PASS** |
| Klassisch Gruppen + KO | Mini-Fixture | **PASS** |
| Bambini | ohne Wertung | **PASS** |
| Finish-Concurrency-Vertrag (Quelltext) | ergänzt durch **echte** PG-Concurrency | **PASS** |

## Screenshots

| Quelle | Inhalt |
|--------|--------|
| `Release-7-1/screens/r71-control-hq-*.png` | UI-Polish Harness DTM (CL-18 + Bambini) — Fortschritt, Statusfarben, Ligaphase, Feld-Grid |
| `Release-7-1/screens/e2e-final/` | CI-E2E Ausschnitt Desktop/Tablet/Mobile Control HQ + Panels (authentifiziert, synthetisch) |
| `e2e/screenshots/release-7-1/` (GHA Artifact) | vollständige Suite inkl. Helper/Live/Negativpfade |

## Noch gesperrt

- Merge nach `main`
- Produktive Migrationen auf `ogopebvpojuvheimzged`
- Produktion-Deploy
- Mutierende Tests gegen Vercel Preview / Prod-DB
- Owner-Freigabe Produktion
- Release 7.2

## Artefakte

- PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149 (Draft — bleibt Draft)
- Baseline Tip vor Gap-Close: `8bb81f0`
- CI Final HEAD: `929573e` — all green (CL, PG17 inkl. Result-Reset Runtime, Inbox SQL, e2e 7.0+7.1+Reset, Vercel)
  - E2E: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47638693872 · https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47638690367
  - CL/PG17: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47638693857 · https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47638690091
  - Inbox SQL: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47638693856
  - Vercel: https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/G3gQB7UKFwpTgJCViSHxxEZ42Ht3
- Preview: SSO; **keine** mutierenden 7.1-Tests gegen Preview/Prod
- PG Runtime: `supabase/tests/release_7_1_helper_control.sql`, `supabase/tests/release_7_1_result_reset.sql`, `scripts/competition-postgres/release-7-1-concurrency.mjs`
- E2E: `e2e/release-7-1-control.spec.ts`, `e2e/release-7-1-result-reset.spec.ts`, `e2e/seed/ci-seed-release-7-1.mjs`
- Verdikt: `Release-7-1/TECHNICAL-GO-NO-GO.md`

## Owner-Abnahme (UI-Polish)

| Punkt | Ergebnis |
|-------|----------|
| Match-Card Overflow | behoben (`min-w-0` / Truncate Teams / Meta wrap) |
| Dynamisches Feld-Layout | 1/2/3+/Mobile geprüft (Harness + E2E) |
| CL „Ligaphase“ | sichtbar in CL-Harness; klassisch behält „Gruppe“ |
| Fortschrittsbalken | sichtbar |
| Statusfarben | Läuft / Geplant / Pausiert / Beendet / Verspätet |
| Einklappbare Panels | Zeit / Assistant / Mitteilungen / Helfer |
| Keine „Release 7.1“-Enduser-Labels | entfernt |
| Migrations-Hinweis ohne SQL | Owner-/Freigabe-Text (`migration-unavailable.ts`) |
| Ergebnisreset ohne Migration | Hinweis „noch nicht freigeschaltet… Systemaktualisierung“; alle Reset-Buttons deaktiviert; Ergebnis bearbeiten bleibt möglich |

## Technisches GO/NO-GO

**TECHNISCHER GO** für Draft Preview / Owner Preview (UI-Smoke, keine mutierenden 7.1-DB-Tests).  
**PRODUKTIONS-NO-GO** für Merge, Prod-Migration, Prod-Deploy ohne ausdrückliche Owner-Freigabe.  
Draft PR #149 wird **nicht** freigegeben. Details: `TECHNICAL-GO-NO-GO.md`.
