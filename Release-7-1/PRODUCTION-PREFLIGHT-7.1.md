# Release 7.1 – Production Preflight

Stand: 2026-12-06, ~18:30 +01:00 · **read-only**; kein Restore, keine Migration, kein Merge, kein Deploy  
Owner Abnahme (Feature): **BESTANDEN / PASS** (Auftraggeber)  
Preflight ≠ Produktionsfreigabe.

## Entscheidung

| Entscheidung | Votum |
|---|---|
| **Produktions-Preflight** | **GO – BEREIT ZUR AUSDRÜCKLICHEN PRODUKTIONSFREIGABE** |
| Merge Draft PR #149 | **NO-GO** ohne ausdrückliche Owner-Produktionsfreigabe |
| Prod-Migration `2026120612*` | **NO-GO** ohne Freigabe |
| Prod-Deploy / Promote | **NO-GO** ohne Freigabe |

**PRODUKTIONS-PREFLIGHT GO – BEREIT ZUR AUSDRÜCKLICHEN PRODUKTIONSFREIGABE**

### Restrisiken (dokumentiert, kein Silent-PASS)

- Manueller logischer `supabase db dump`: **BLOCKED** (Docker Desktop Daemon lokal nicht erreichbar) — abgefedert durch **8 COMPLETED** physische Pro-Backups (WAL-G).
- Vercel-CLI Env-/Runtime-Log-Scan: **BLOCKED** (kein interaktives Vercel-Login in dieser Session) — abgefedert durch erfolgreiche Prod-HTTP-Smoke und bekannte 7.0.5-Deploy-Historie.
- Lokales Storage-Backup: Stand **2026-12-04** (Counts unverändert avatars 5 / club-logos 195 / inbox 9); Partner-Logos-Bucket leer (0 Objekte).

---

## Phase 1 – Release-Stand

| Item | Wert |
|---|---|
| Work root | `…\VFL-Tournament-Hub\-vfl-tournament-hub` |
| Branch | `feat/release-7-1-smart-tournament-control` |
| **Exact HEAD (tip)** | `ccd143a9537e2734e32d774c85ccb5130493a03b` |
| Approved Abnahme HEAD | `ccd143a9537e2734e32d774c85ccb5130493a03b` |
| HEAD-Drift tip vs Abnahme | **keine** (identisch) |
| Docs nach Abnahme-Code | Tip selbst ist docs-only Pin (`docs(release-7.1): TECHNISCHER GO…`); Code-Pin darunter `e81e143` |
| PR | [#149](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149) **OPEN / Draft / MERGEABLE / CLEAN** |
| `origin/main` HEAD | `dd9305e72317bf8be74420d3b86152fe12247d5d` (Release **7.0.5** Abschlussbericht) |
| Feature merge-base vs main | `dd9305e` — **kein** unerwarteter Main-Drift in die Feature-Branch |
| Merge-Konflikte | keine (`mergeStateStatus: CLEAN`) |
| Untracked (nicht committen) | `Release-7-0.3/prod-*` Dumps/SQL — **ausgeschlossen** |

### CI Exact HEAD `ccd143a` — alle SUCCESS

| Gate | Run / Nachweis |
|---|---|
| Typecheck / lint / build / Node CL | [47655722746](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47655722746) · [47655718423](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47655718423) |
| Disposable PG17 | beide CL-Runs SUCCESS · Artefakt: `PASS 170 FAIL 0` / `executableTests:170` |
| Inbox SQL | [47655722652](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47655722652) |
| Playwright E2E ×2 | [47655722598](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47655722598) · [47655718333](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47655718333) |
| Vercel Preview | SUCCESS · Deployment `8326710891` |

### Vercel Preview → getesteter Commit

| Feld | Wert |
|---|---|
| Commit | `ccd143a9537e2734e32d774c85ccb5130493a03b` |
| GitHub Deployment ID | `8326710891` |
| Preview URL (Exact HEAD) | https://vf-l-tournament-h8kwg7sfd-briefscan-s-projects.vercel.app |
| Ältere Docs-URL (vor Tip-Pin) | https://vf-l-tournament-m6ydinz60-briefscan-s-projects.vercel.app |
| Vercel Inspect | https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/2bWSkiXXyhftnDrosJWfbG51frbi |
| Preview ≈ Prod-DB | **ja** → keine mutierenden 7.1-Tests / kein Schema-Apply auf Preview |

### Abnahme-Artefakte (nicht neu implementiert)

| Nachweis | Quelle | Status |
|---|---|---|
| PG **170/170** | CI Exact HEAD `COMPETITION_POSTGRES_RESULT … PASS:170` | **PASS** |
| Empty-field Lock + concurrent starts | CI: `empty-field concurrent helper/admin+helper` + parallel fields | **PASS** |
| Integrated PG-52 Run A / Full Reset / Run B | CI: seed 18/3/52, Run A, full reset, Run B | **PASS** |
| Reset vs helper mutations | CI: `full-reset vs helper *` Matrizen | **PASS** |
| RLS / permissions / helpers | `Release-7-1/SECURITY.md` + PG Runtime | **PASS** |
| Playwright E2E (beide) | CI E2E×2 SUCCESS | **PASS** |
| Visual 320–1920 | `Release-7-1/VISUAL-REVIEW.md` + `screens/r71-*-{320…1920}.png` | **PASS** |

---

## Phase 2 – Prod-DB-Migrationen (READ-ONLY)

### Projektidentität

| Feld | Wert |
|---|---|
| Project ref | `ogopebvpojuvheimzged` |
| Name | vincebresci-hash's Project |
| Org | `mnwkumpbwtsssymfbhbd` |
| Status | `ACTIVE_HEALTHY` |
| Region | `eu-central-1` |
| Postgres | 17.x (`17.6.1.155`) |
| Link | **linked** (bestehende CLI-Login-Rolle; keine neuen Keys) |

### Remote-Migrationshistorie

- Letzte **remote angewendete** Version: **`20261205123000`** (`club_application_canonical_name` / 7.0.x-Stand)
- Lokal vorhanden, remote **leer** (pending) — exakte Reihenfolge:

1. `20261206120000_release_7_1_match_live_control.sql` — additive Live-Spalten + `finish_live_match_result`
2. `20261206120500_release_7_1_control_audit.sql` — `tournament_control_audit`
3. `20261206121000_release_7_1_helper_tokens.sql` — Helper-Token/Sessions + RPCs
4. `20261206122000_release_7_1_live_messages.sql` — Messages + RLS + optional Realtime-Publication
5. `20261206123000_release_7_1_result_reset.sql` — Admin Reset-RPCs (unplayed, nicht 0:0)
6. `20261206124000_release_7_1_admin_live_control.sql` — Admin Live-RPCs + Feld-Assert v1
7. `20261206125000_release_7_1_field_lock_empty.sql` — Empty-Field-Lock (`tournament_fields FOR UPDATE`)

**Abhängigkeiten:** streng sequentiell 1→7 (Spalten vor Helper/Admin-RPCs; Assert vor Lock-Verschärfung). Keine Version-Konflikte gegen remote Tail `…123000`. Keine fehlenden 7.0.x-Prereqs (remote bis `20261205123000` vollständig).

### Schema-Drift-Probe (read-only)

| Probe | Ergebnis |
|---|---|
| `tournament_matches.live_home_score` | **fehlt** (0) |
| `tournament_helper_tokens` | **missing** |
| `tournament_live_messages` | **missing** |
| `tournament_control_audit` | **missing** |

→ 7.1-Schema **nicht** auf Prod; konsistent mit pending list.

### Risk-Review (statisch)

| Migration | Destruktiv? | Locks / Daten | Bewertung |
|---|---|---|---|
| `…120000` | nein (ADD COLUMN IF NOT EXISTS, CHECKs, Index, CREATE OR REPLACE RPC) | kurze Catalog-Locks; Default `row_version=1` / `pause_total_seconds=0` | **niedrig** |
| `…120500` | nein (neue Audit-Tabelle) | keine Bestand-Mutation | **niedrig** |
| `…121000` | nein (neue Tabellen + SECURITY DEFINER RPCs) | RLS enabled; Anon kein Token-Write; Hash-only | **niedrig–mittel** (Rechtepfad) |
| `…122000` | nein (neue Tabelle; DROP TRIGGER IF EXISTS nur auf neuer Tabelle) | Realtime ADD TABLE falls Publication existiert | **niedrig** |
| `…123000` | nein beim Apply (RPCs ändern Daten erst bei Aufruf) | Admin `results.manage` + `row_version`; completed-lock | **mittel** (operative Macht nach Deploy) |
| `…124000` | nein beim Apply | FOR UPDATE auf Matches; AuthZ | **niedrig–mittel** |
| `…125000` | nein (CREATE OR REPLACE Assert) | `FOR UPDATE` auf `tournament_fields` | **niedrig** (Lock-Verhalten bei Concurrent Starts) |

**RLS / SECURITY DEFINER / search_path:** RPCs setzen `search_path = public` (Messages-Trigger: `public, pg_temp`); `REVOKE ALL … FROM PUBLIC` + minimale `GRANT EXECUTE`. Helper-Mutationen primär `service_role` (Server Actions); Admin live/reset an `authenticated` + RBAC. Realtime: nur `tournament_live_messages`; RLS filtert anon auf public+published.

**Keine** `TRUNCATE`/`DELETE FROM` Bestandstabellen im Apply-Pfad. Reset-RPCs können nach Deploy Official-Scores löschen — nur mit Freigabe + Owner-Betrieb, nicht Teil dieses Preflights.

### Rückwärtskompatibilität 7.0.5

- Migrationen **additiv**; bestehende 7.0.5-Queries nutzen Official-Spalten unverändert.
- App 7.0.5 kennt 7.1-RPCs nicht → nach DB-Migration und **vor** App-Deploy: Prod bleibt funktional (neue Spalten NULL/unused).
- Feature-App enthält `MIGRATION_UNAVAILABLE_HINT` für fehlende Relation/RPC (Preview heute) → **migrate-then-deploy** empfohlen; deploy-then-migrate würde 7.1-UI mit Hint zeigen, bis Apply fertig.
- **Dry-run Apply:** **NOT RUN** (kein garantiert zero-change Apply-Simulator ohne Docker/Shadow); Alternative = statische Review + disposable PG17 88 Migrationsfiles / 170 Tests.

**Kein Migration Apply in diesem Preflight.**

---

## Phase 3 – Prod-Inventory (READ-ONLY, 2026-12-06)

Methode: `npx supabase db query --remote --read-only` gegen linked `ogopebvpojuvheimzged`.  
U9-Testergebnisse: **unberührt**. Normannia: **out of scope**.

| Objekt | COUNT / Status |
|---|---:|
| Turniere gesamt | **31** |
| status active / full / completed | 13 / 13 / 5 |
| lifecycle setup / group_stage / completed | 14 / 12 / 5 |
| Applications gesamt | **289** |
| applications accepted / waiting-list / under-review / rejected / cancelled / new | 206 / 46 / 11 / 18 / 5 / 3 |
| applications mit `club_id` | 1 |
| Clubs | 6 |
| Teams (`public.teams`) | 0 |
| External teams (`tournament_external_teams`) | **98** |
| Groups | 30 |
| Fields | 28 |
| Matches gesamt | **336** |
| Matches scheduled / completed | 260 / 76 |
| Matches phase group / knockout | 282 / 54 |
| Matches mit `home_score` (stored results) | 76 |
| KO mit offenem Application-Slot | 53 |
| Partners | 6 |
| Tournament↔Partner Zuordnungen | 106 |
| Live published (`live_published_at` NOT NULL) | **4** |
| `secure_access_tokens` (**COUNT only**) | **227** |
| Storage avatars / club-logos / inbox-attachments / partner-logos | 5 / 195 / 9 / **0** |

Baseline für späteren Vergleich nach Freigabe/Deploy: Matches **336**, Tokens **227**, Applications **289**, Turniere **31**.

---

## Phase 4 – Backup & Recoverability

### Automatische Supabase-Pro-Backups (CLI `backups list`)

| Feld | Wert |
|---|---|
| WAL-G physical | **enabled** (`walg_enabled: true`) |
| PITR | **disabled** (`pitr_enabled: false`) |
| Anzahl gelistet | **8** physische Backups |
| Status | alle **COMPLETED** |
| Neuester Punkt | **2026-12-06T04:01:29.284Z** (id `2477030099`) |
| Coverage-Gap bis Preflight (~17:30Z) | ~13,5 h seit letztem automatischen Snapshot |
| Restore | **nicht** ausgeführt |

### Logischer Dump

- Versuch: `npx supabase db dump --linked` → **DockerRunError** (Docker Desktop Engine nicht erreichbar).
- Leere Artefakt-Datei entfernt; **kein** Dump im Repo.
- Status: **BLOCKED** — Limitation dokumentiert; Abfederung = physische Pro-Backups.

### Storage

| Bucket | Prod objects | Lokales Backup `…\VFL-release-7-backup\storage-2026-12-04` |
|---|---:|---|
| avatars | 5 | vorhanden + Manifest |
| club-logos | 195 | vorhanden + Manifest |
| inbox-attachments (private) | 9 | vorhanden + Manifest |
| partner-logos | 0 | nicht separat nötig |

Freshness Storage-Lokalbackup: **2 Tage alt**; Objekt-Counts matchen Prod heute.

### Verboten / nicht getan

Kein Restore, kein neues Supabase-Projekt, keine Backups/Secrets ins Repo oder CI.

---

## Phase 5 – Vercel & Prod-Env

| Feld | Wert |
|---|---|
| Prod Domain | https://vf-l-tournament-hub.vercel.app |
| Prod Release | **7.0.5** |
| Feature-Merge SHA (App-Code) | `d3ecfaab8d14ab19bd66ec7a5ee88d6a2f87e929` |
| Main tip (Docs Abschluss) | `dd9305e72317bf8be74420d3b86152fe12247d5d` |
| Rollback / 7.0.5 Deploy ID | **`8315750248`** @ `d3ecfaa` (success) |
| Docs-tip Production Deploy | `8315783418` @ `dd9305e` (success; docs-only nach Merge) |
| Git ↔ Vercel | GitHub Integration aktiv (Preview+Production Deployments) |
| Merge → Auto Production Deploy | **ja** (evidenz: PR #148 Merge → Production Deployment) |

### HTTP Smoke (read-only)

| Route | HTTP |
|---|---|
| `/` | 200 |
| `/turniere` | 200 |
| `/admin` | 200 |
| `/admin/login` | 200 |
| `/fuer-vereine` | 200 |

### Env-Vars

- Werte: **nicht** ausgegeben.
- Live-Vercel-Env-Presence-Scan via CLI: **BLOCKED** (Device-Login-Flow; Session nicht angemeldet).
- Funktionale Evidenz: Prod 7.0.5 live + HTTP 200 ⇒ erforderliche Runtime-Env vorhanden.
- Erwartete Schlüsselklassen (ohne Werte): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, service/role server secrets, Site URL — analog 7.0.x; **keine Env-Änderungen** in diesem Preflight.

### Runtime Logs

- Vercel Runtime Logs: **BLOCKED** ohne CLI-Login.
- Öffentliche Oberfläche liefert erwarteten Content (Brand/Home) ohne sichtbaren Hard-Error.

**Kein Deploy, keine Env-Mutation.**

---

## Phase 6 – Security / Integrity (Evidence-based, isoliert)

Nur disposable PG17 / Contract / Playwright — **keine** mutierenden Tests gegen Prod oder Preview≈Prod.

| Szenario | Evidenz | Status |
|---|---|---|
| Ein active/paused Match pro Feld | PG empty-field + assert | **PASS** |
| Parallele Felder | PG `parallel starts different fields both succeed` | **PASS** |
| Atomic start / empty-field lock | Migration `…125000` + PG concurrency | **PASS** |
| Stale helper nach Reset | PG `full-reset vs helper *` | **PASS** |
| Interim ≠ Official | SECURITY.md + PG interim/finish | **PASS** |
| Single / Full Reset | PG + E2E result-reset | **PASS** |
| KO / Qualification | PG + Unit/Contract | **PASS** |
| Closed / archived Schutz | PG completed-lock / editable assert | **PASS** |
| Reopen reaktiviert revoked nicht | SECURITY.md + PG | **PASS** |
| Field-helper Perms / Token expiry-revoke | Helper-Token PG/Contracts | **PASS** |
| Internal messages nicht public | Messages RLS + PG | **PASS** |
| Bambini no scoring | Visual/Contracts (hideScores) | **PASS** |

---

## Phase 7 – Production- & Rollback-Plan (**PREPARE ONLY — nicht ausgeführt**)

Empfohlene Reihenfolge **nach** ausdrücklicher Owner-Produktionsfreigabe (Backward-Compat bestätigt → migrate then deploy):

1. Exact HEAD + Inventory erneut verifizieren  
2. Backup-Punkt bestätigen (idealerweise neuer physischer Snapshot / Gap akzeptieren)  
3. Pending Migrationen **1→7** in Reihenfolge apply  
4. Schema/Perms/Integrity-Probes (live-Spalten, Helper-Tabellen, RPC grants)  
5. Draft #149 → Ready → Merge nach `main` (Repo-Konvention)  
6. Production-Deploy monitoren (Auto-Deploy erwartet)  
7. Smoke HQ / Helper-Exchange / Live / Messages-Filter  
8. Inventory vs Baseline vergleichen  
9. Release schließen / Docs pin

### Rollback-Skizzen

| Failure | App | DB |
|---|---|---|
| Migration failure mid-apply | unverändert auf 7.0.5 lassen | Apply stoppen; Support/Forward-Fix; **kein** naives Voll-Restore ohne Datenverlust-Analyse |
| Migrate OK, Deploy fail | Redeploy **`d3ecfaa` / `8315750248`** | Additive 7.1-Schema belassen (harmlos für 7.0.5) |
| Deploy OK, Runtime fail | Soft-disable 7.1-Routen / Rollback App auf 7.0.5 | Schema belassen; Helper disable-all falls Tokens ausgegeben |
| Fail nach Live-Prod-Aktionen | App-Hotfix bevorzugt | Soft-Rollback; Hard-Drop nur mit Freigabe — **Warnung:** Restore alter Backup **verliert** neuere Prod-Daten (Applications/Results/Storage seit Snapshot) |

App- vs DB-Rollback **trennen**. PITR ist **aus** → zeitpunktgenaue DB-Rücknahme eingeschränkt auf physische Backup-Punkte.

---

## Phase 8 – PASS/FAIL/BLOCKED-Matrix

| Check | Status |
|---|---|
| Exact HEAD = Abnahme `ccd143a` | **PASS** |
| Draft #149 bleibt Draft / MERGEABLE | **PASS** |
| Main = 7.0.5 / kein Konflikt-Drift | **PASS** |
| CI Exact HEAD alle Gates | **PASS** |
| Preview mapped to `ccd143a` | **PASS** |
| PG 170/170 + PG-52 A/Reset/B + empty-field | **PASS** |
| E2E ×2 + Visual 320–1920 | **PASS** |
| Pending 7 Migrationen inventarisiert / Risk-Review | **PASS** |
| Prod Inventory Baseline | **PASS** |
| Physische Pro-Backups COMPLETED | **PASS** |
| Logischer DB-Dump lokal | **BLOCKED** (Docker) |
| Storage lokal frisch Dump heute | **BLOCKED** / Counts match + Backup 2026-12-04 vorhanden |
| Vercel Env-Werte/Presence via CLI | **BLOCKED** (Login); HTTP Smoke **PASS** |
| Runtime-Log-Scan | **BLOCKED** (Login) |
| Migration Apply / Merge / Deploy | **NOT RUN** (korrekt) |

---

## Nicht ausgeführt

- Kein Merge von PR #149 (bleibt **Draft**)
- Keine Prod-Migration / `db push`
- Kein Prod-Deploy / Env-Change
- Kein Restore / kein neues Projekt
- Keine Result-/Schedule-/Participant-Änderungen
- Keine Normannia-/U9-Teständerungen
- Kein Release 7.2/7.3
- Keine `Release-7-0.3/prod-*` Dumps committed

---

## Finalstatus

**PRODUKTIONS-PREFLIGHT GO – BEREIT ZUR AUSDRÜCKLICHEN PRODUKTIONSFREIGABE**

Gestoppt — warte auf **Owner Produktionsfreigabe** vor Merge, Migration und Deploy.
