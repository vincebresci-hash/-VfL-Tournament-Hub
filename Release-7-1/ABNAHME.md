# Release 7.1 – Abnahme (Phase F)

Stand: 2026-12-05  
Branch: `feat/release-7-1-smart-tournament-control`  
Freigabestatus: **Technisch GO für Draft Preview / Owner Preview — NO-GO für Merge, Prod-Migration und Prod-Deploy ohne Freigabe** (siehe `TECHNICAL-GO-NO-GO.md`)

## Scope

SMART TOURNAMENT CONTROL Phasen A–F. **Nicht** im Scope: Arena/TV (7.2), Release 7.3, Prod-Migration, Prod-Deploy, Merge ohne Freigabe.

## Legende

- **PASS** — Gate/Test ist gelaufen und grün.
- **PASS (Contract)** — nur durch reine Unit-/Quelltext-/Vertragstests belegt, **nicht** gegen Postgres/Browser-E2E.
- **BLOCKED** — konnte in dieser Umgebung nicht laufen (Grund genannt). **Kein** PASS.
- **SKIPPED** — bewusst/mangels Vorhandensein nicht ausgeführt.
- **OFFEN** — hängt an einem Schritt nach diesem Commit (PR/CI/Preview/Owner).

## Umgebung / Grenzen dieses Laufs

- Windows 11, Node 24.16, Next.js 16.4.6 (Turbopack), Playwright 1.51.1 (Chromium 1228 per `executablePath`).
- **Docker-Daemon nicht gestartet** (`failed to connect to … dockerDesktopLinuxEngine`), **`supabase`-CLI nicht installiert** ⇒ kein lokaler Supabase-Stack ⇒ **keine** Postgres-/RLS-/RPC-/Realtime-/Auth-Läufe. Es wurde bewusst **nicht** auf Prod oder einen anderen Remote ausgewichen und **keine** Migration angewendet.
- Build mit Platzhaltern: `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `…_PUBLISHABLE_KEY` = Platzhalter, `NEXT_PUBLIC_SITE_URL=http://localhost:3000`.

## Technische Gates

| # | Gate | Ergebnis | Detail |
|---|------|----------|--------|
| 1 | `npx tsc --noEmit` | **PASS** | 0 Fehler |
| 2 | `npm run lint` (voll) | **PASS** | 0 Fehler, 5 Warnungen (vorbestehend: 3× generierte `.tmp/…`-Dateien, `Release-7-0.5/screens/render-juniorinnen-shots.mjs`, `src/lib/auth/actions.ts`); keine in Release-7.1-Dateien |
| 3 | `npm run build` | **PASS** | Routen `/helper`, `/helper/feld/[fieldId]`, `/api/helper/exchange`, `/live/[publicId]` vorhanden |
| 4 | `test:release7-1-hq` | **PASS** | 1/1 |
| 5 | `test:release7-1-live` | **PASS** | 1/1 |
| 6 | `test:release7-1-helper` | **PASS** | 1/1 |
| 7 | `test:release7-1-time` | **PASS** | 1/1 |
| 8 | `test:release7-1-conflicts` | **PASS** | 1/1 |
| 9 | `test:release7-1-messages` | **PASS** | 1/1 |
| 10 | `test:release7-1-cl-sim` (neu, Phase F) | **PASS** | 4/4 |
| 11 | Regression `test:release7` | **PASS** | 5/5 |
| 12 | Regression `test:release7-design` | **PASS** | 10/10 |
| 13 | Regression `test:release7-0-4` | **PASS** | 5/5 |
| 14 | Regression `test:release7-0-5` | **PASS** | 4/4 |
| 15 | Regression `test:nav` | **PASS** | 7/7 |
| 16 | Regression `test:schedule-consistency` | **PASS** | 18/18 |
| 17 | Regression `test:live-display-name` | **PASS** | 1/1 |
| 18 | Regression `test:cl-public` | **PASS** | 16/16 |
| 19 | Weitere CL-Suiten: `cl-advanced` 11, `cl-scenarios` 14, `cl-edit` 9, `cl-club` 11, `cl-ko-seeding` 5, `cl-no-dup-pairings` 9, `cl-club-identity` 15, `cl-team-numbering` 11, `cl-ko-placeholders` 7, `cl-ko-timetable` 5, `cl-ko-persistence` 10 | **PASS** | alle grün |
| 20 | PostgreSQL: Migrationen anwenden (4× `20261206…`) | **BLOCKED** | kein Docker/Supabase; Migrationen nie gegen Postgres ausgeführt |
| 21 | PG/RLS-Tests (Anon-Policies, Token-RPCs, Messages-RLS) | **BLOCKED** | s. o.; es existiert nur Quelltext-/Vertragsprüfung |
| 22 | Echte Concurrency (2 Sessions, Doppel-Finish) | **BLOCKED** | s. o.; ersetzt durch Quelltext-Vertrag (Gate 10) |
| 23 | Playwright-E2E (DTM) gegen lokalen Stack | **BLOCKED / SKIPPED** | kein Stack; zusätzlich existiert für 7.1 noch **keine** E2E-Spec und `release-7-e2e.yml` listet den 7.1-Branch nicht |
| 24 | `test:migration-compat-r6`, `test:inbox-sql` | **SKIPPED** | benötigen Supabase-Stack |
| 25 | Vercel Preview / CI auf Final HEAD | **PASS** | Draft PR [#149](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149) @ `4316c6a`; alle Checks grün inkl. e2e (7m); Vercel Preview Ready |

Gate-Lauf (alle Zeilen 1–19) einmal vollständig am Ende wiederholt; Stand nach letzter Quelländerung.

## Checkliste

### Funktional

- [x] **PASS** Control HQ Metriken + Feldübersicht (alle Felder) — Unit + CL-18-Sim (43 Spiele, 3 Felder, 15 beendet / 3 live / 25 geplant); Screenshot (Komponente, synthetische Daten)
- [x] **PASS (Contract)** Desktop / Tablet / Mobile — Screenshots der echten Komponenten in 3 Breiten; **nicht** als authentifizierte echte Route
- [x] **PASS (Contract)** Realtime + Connection-Status + Polling-Fallback — Vertragstest `LiveAutoRefresh`; Fallback-Text im Screenshot sichtbar; **Realtime gegen Supabase BLOCKED**
- [x] **PASS (Contract)** Helper QR Issue/Print/Revoke/Renew/Disable-all — `test:release7-1-helper`; RPC-Laufzeit **BLOCKED**
- [x] **PASS (Contract)** Session Exchange + URL-Strip + Cookie-Sicherheit — Quelltext/Unit; echte Route `/helper` ohne Token als Screenshot („Kein aktiver Helfer-Zugang“); echter Exchange **BLOCKED**
- [x] **PASS (Contract)** Live Scoring Start/Pause/Resume/Finish — Unit + Sim + SQL-Quelltext; Laufzeit gegen PG **BLOCKED**
- [x] **PASS** Interim auf Public Live; Official erst nach Finish — Sim: Live-Karte zeigt `1 : 0`, `officialScoresOnly` = `null`, Tabelle zählt nur `completed`, Interim-Änderung ändert Tabelle nie; Screenshot `r71-live-cards-interim-vs-official-*`
- [x] **PASS** Bambini ohne Scoring/Tabellen/KO — Sim: Modus `bambini-no-scoring`, Navigation ohne Tabelle/KO/Ergebnis, HQ ohne Scores, serverseitiger Guard vor dem Scoring-RPC und fail-closed
- [x] **PASS** Zeitmanagement planned/predicted/actual + Confirm-only Shifts — Sim: Knock-on nur auf Feld 1, Plan (`scheduledAt`) unverändert, Live/Completed nie verschiebbar, stale `row_version` abgelehnt, predict-only schreibt nie `scheduled_at`
- [x] **PASS (Contract)** Konflikt-Assistent Propose/Preview/Confirm/Audit — Sim: Vorschläge nur für `scheduled`, `flag_for_admin` nie anwendbar, Apply ohne `confirmed` / mit veraltetem Fingerprint abgelehnt; **Audit-Insert nur Quelltext**
- [x] **PASS (Contract)** Live Messages Audiences ohne Leak — Sim (3 Felder, Entwurf/zurückgezogen/abgelaufen/geplant/anderes Turnier): öffentlich nur `pub`, Helfer Feld 1/2/3 sehen nie fremde Feldnachrichten, DTO ohne Audience/Feld; **RLS/Realtime BLOCKED**

### Security

- [x] **PASS (Contract)** Hash-only Tokens — SHA-256-Hex-Prüfung, Hash ≠ Klartext; DB-Spalten nur Hash (Quelltext); DB-Lauf **BLOCKED**
- [x] **PASS (Contract)** Kein Anon-Write auf Matches — Quelltext-Contract (REVOKE/GRANT); RLS-Lauf **BLOCKED**
- [x] **PASS** Kein Service-Role im Browser — `rg` über das frisch gebaute `.next/static` findet keinen Treffer (`service_role`, `SERVICE_ROLE_KEY`, `createServiceRoleClient`); Aktions-/Query-Verträge
- [x] **PASS (Contract)** Completed Locks — `assert_tournament_editable_for_control` in `helper_finish_match` / `helper_set_live_score`; `helper_set_live_score` lehnt `completed` ab; PG-Lauf **BLOCKED**
- [x] **PASS (Contract)** Revoked bleibt revoked nach Reopen — Quelltext-Vertrag (neu in Phase F): `revoked_at` wird nirgends auf `NULL` gesetzt, `exchange_*`/`resolve_helper_session` weisen revoked ab; **kein** Laufzeittest eines echten Reopen
- [x] **PASS (Contract)** Message Audience Isolation — siehe oben; **RLS BLOCKED**
- [x] **PASS (Contract)** Concurrency-Vertrag `finish_live_match_result` / `helper_finish_match` — Quelltext: `FOR UPDATE` → idempotenter `completed`-Pfad → `row_version`-Konflikt (`40001`) → CAS-`UPDATE … AND row_version = expected` → `NOT FOUND` ⇒ `40001`; Feld-Scope vor Idempotenz; App mappt `40001` → `conflict`

### Technisch

- [x] **PASS** tsc / lint / build (Gates 1–3)
- [ ] **BLOCKED** Unit + PG/RLS + Concurrency — Unit **PASS**, PG/RLS/echte Concurrency **BLOCKED**
- [ ] **BLOCKED / SKIPPED** Playwright DTM — kein Stack, keine 7.1-Spec
- [x] **PASS (Contract)** CL 18-Team 3-Feld Sim — **offline, rein** (kein E2E): `npm run test:release7-1-cl-sim`
- [x] **PASS** Regression 6.x / 7.0.x — Gates 11–19
- [x] **PASS (teilweise)** Echte Browser-Screenshots — echte Chromium-Aufnahmen; **1 echte App-Route** (`/helper`) + **echte Komponenten mit synthetischen Daten** (Harness); die authentifizierten Routen nicht (s. u.)
- [x] **PASS** Migration + Rollback Docs aktuell — `MIGRATION-ROLLBACK.md` / `DATABASE-DESIGN.md` listen alle vier 7.1-Migrationen
- [x] **PASS** Vercel Preview (PR #149) Ready
- [x] **PASS** CI auf Final HEAD `4316c6a` (PR #149): Typecheck/lint/build/CL, PG17, Inbox SQL, e2e, Vercel

## CL 18-Team / 3-Feld-Simulation (Pflicht, offline)

Dateien: `src/lib/control/release-7-1-cl-sim-checks.ts`, `scripts/tests/release-7-1-cl-sim.test.mjs`, Script `test:release7-1-cl-sim`.

| Fixture | Inhalt | Ergebnis |
|---------|--------|----------|
| CL 18 Teams / 3 Felder | 36 Ligaspiele (4 Kreis-Runden × 9; jedes Team 4×, keine Wiederholung) + 4 QF + 2 HF + Finale; Mitte: Slots 0–4 beendet, Slot 5 live; Feld 1: 10 Min Spätstart + 5 Min Pause | **PASS** |
| Klassisch Gruppen + KO (Mini) | 2 Gruppen × 3 Teams, 2 Felder, 2 HF + Finale; Spätstart 2 Min (in Planlücke) und 5 Min (Überschneidung → bestätigt → gelöst) | **PASS** |
| Bambini (ohne Wertung) | 6 Teams, 2 Felder, nur Zeit/Status; Server-Guard (Quelltext) | **PASS** |
| Finish-Concurrency + Revoke-Vertrag | SQL-Quelltext beider Finish-Funktionen + Companion-Funktionen + App-Mapping | **PASS** |

Beobachtungen: Der Planraster (15 Min Takt, 12 Min Dauer) baut Verzug um 3 Min je Slot ab — 12 Min Verzug auf Feld 1 sind vor dem Finale wieder 0; das prognostizierte Turnierende ändert sich dann nicht. Ein Live-Überlauf in den nächsten Slot wird als `critical` gemeldet, bis die Prognose bestätigt ist.

## Screenshots

Ordner `Release-7-1/screens/`, Skript `capture-screens.mjs` (Playwright-Chromium, `next dev` auf `localhost:3000`, Platzhalter-Supabase). Breiten: **desktop 1440×900**, **tablet 820×1180**, **mobile 390×844** (je `-desktop|-tablet|-mobile.png`, Full-Page).

| Datei (Präfix) | Quelle | Anmerkung |
|----------------|--------|-----------|
| `r71-helper-entry-REAL-ROUTE-*` | **echte Route** `/helper` | ohne Session: „Kein aktiver Helfer-Zugang“ |
| `r71-control-hq-cl18-*` | echte Komponente `TournamentControlHq`, synthetische CL-18-Daten | ohne Admin-Panels (Zeit/Assistent/Nachrichten/Helfer-Token) |
| `r71-control-hq-bambini-*` | wie oben, Modus Bambini | Hinweis „Bambini-Modus“, keine Scores |
| `r71-helper-field-cl18-*` | echte Komponente `HelperFieldBoard` | Zwischenstand-Hinweis, Countdown, Start/Pause/Beenden |
| `r71-helper-field-bambini-*` | wie oben, ohne Wertung | „nur Status und Zeit, kein Ergebnis“ |
| `r71-live-cards-interim-vs-official-*` | echte Komponente `LiveMatchCard` | live = Zwischenstand, beendet = offiziell |

**Ehrliche Einordnung:** Nicht als echte Route möglich (Supabase-Stack fehlt): `/admin/turniere/[id]/steuerung` (Login/RBAC), `/helper/feld/[fieldId]` (Session), `/live/[publicId]` (DB). Dafür wurde eine **temporäre Harness-Route** (`src/app/r71-preview`, vom Skript erzeugt und wieder gelöscht, **nicht committet**) genutzt, die die **echten** Komponenten mit synthetischen Daten rendert — also **kein** statisches HTML-Fixture, aber auch **kein** Beweis für Routing/Auth/Datenpfad. Der `next dev`-Indikator („N“) und das Hilfe-Widget sind in den Aufnahmen sichtbar (Dev-Server).

## Noch gesperrt

- Merge nach `main`
- Produktive Migrationen auf `ogopebvpojuvheimzged`
- Produktion-Deploy
- Owner-Freigabe Produktion

## Artefakte

- PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149 (Draft)
- CI Final HEAD: `4316c6a` — **all green** (Typecheck/CL, PG17, Inbox SQL, e2e `47576562223`, Vercel)
- Preview: https://vf-l-tournament-hub-git-feat-releas-aee040-briefscan-s-projects.vercel.app (Owner Preview zur Abnahme freigegeben; Protection ggf. Owner-Login)
- Screenshots: `Release-7-1/screens/`
- Verdikt: `Release-7-1/TECHNICAL-GO-NO-GO.md`

## Technisches GO/NO-GO

**GO** für Draft Preview / Owner Preview (Contract-/Unit-Ebene, Build, Regression grün).  
**NO-GO** für Merge, Prod-Migration, Prod-Deploy ohne ausdrückliche Owner-Freigabe und ohne die BLOCKED-Punkte (PG/RLS, echte Concurrency, E2E, Vercel Preview, CI) nachzuholen. Details: `TECHNICAL-GO-NO-GO.md`.
