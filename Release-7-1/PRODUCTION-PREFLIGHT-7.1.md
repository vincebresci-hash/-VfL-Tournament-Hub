# Release 7.1 – Production Preflight

Stand: 2026-12-06, ~18:30 +01:00 · **READ-ONLY**  
Owner Abnahme: **BESTANDEN / PASS**  
Kein Restore · keine Migration · kein Merge · kein Deploy · keine produktiven Mutationen

## Entscheidung

| Entscheidung | Votum |
|--------------|-------|
| **Produktions-Preflight** | **GO – BEREIT ZUR AUSDRÜCKLICHEN PRODUKTIONSFREIGABE** |
| Merge Draft PR #149 | **NO-GO** ohne Owner-Produktionsfreigabe |
| Prod-Migrationen (`2026120612*`) | **NO-GO** ohne Owner-Produktionsfreigabe |
| Prod-Deploy | **NO-GO** ohne Owner-Produktionsfreigabe |

**Preflight GO ≠ Produktionsfreigabe.** STOP — wartet auf ausdrückliche Owner-Produktionsfreigabe.

### Kurzfazit

- Approved Abnahme feature HEAD: `ccd143a9537e2734e32d774c85ccb5130493a03b` (CI-grün, Owner Abnahme BESTANDEN).
- Exact tip nach Preflight-Docs: Docs-only Commits **nach** Abnahme-HEAD (kein Feature-Code-Drift) — siehe Phase 1.
- Draft PR [#149](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149) bleibt Draft · MERGEABLE · CLEAN.
- Prod/`main` = Release **7.0.5** (`dd9305e` tip; Feature-Merge `d3ecfaa` / Deploy `8315750248`).
- Alle CI-Gates SUCCESS auf Exact HEAD; Vercel Preview mapped auf `ccd143a`.
- **7** pending Release-7.1-Migrationen (remote leer); Schema-Probes bestätigen: 7.1-Objekte **fehlen** auf Prod (erwartet).
- Pro-Backups: **8** physische COMPLETED; neuestes `2477030099` @ `2026-12-06T04:01:29.284Z`; **PITR=false**.
- Logischer Dump (nativ `pg_dump` 17.11, ohne Docker): **PASS** für App-Schema `public` (+ weitere Nicht-Plattform-Schemas); siehe Phase 4 Nachtrag 2026-12-06 ~19:20 CET.
- Untracked `Release-7-0.3/prod-*` Dumps: **nicht** committed.

---

## Phase 1 – Release-Stand

### Git / PR

| Item | Wert |
|------|------|
| Work root | `…\VFL-Tournament-Hub\-vfl-tournament-hub` |
| Branch | `feat/release-7-1-smart-tournament-control` |
| Approved Abnahme HEAD (Feature/CI) | `ccd143a9537e2734e32d774c85ccb5130493a03b` |
| Exact tip (nach Preflight-Docs) | siehe Return Snapshot / `git rev-parse HEAD` nach Docs-Commit |
| Tip vs Abnahme | **Docs-only Drift** nach `ccd143a`: `92024e1` (erster Preflight-Draft) + dieser Report-Commit; **kein** Feature-Code nach Abnahme |
| `origin/main` HEAD | `dd9305e72317bf8be74420d3b86152fe12247d5d` (docs Abschlussbericht 7.0.5) |
| Feature-Merge auf main | `d3ecfaab8d14ab19bd66ec7a5ee88d6a2f87e929` (PR #148) |
| Merge-base feature↔main | `dd9305e` |
| Commits `main..HEAD` | 7.1-Serie (kein unerwarteter Main-Drift zurück) |
| Commits `HEAD..main` | **leer** |
| PR #149 | OPEN · **Draft** · **MERGEABLE** · mergeStateStatus **CLEAN** |
| Konflikte | keine |

### CI Exact HEAD (`ccd143a`) — alle SUCCESS

| Gate | Run | Ergebnis |
|------|-----|----------|
| Type check / lint / build / Node CL (push) | [47655718423](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47655718423) | SUCCESS |
| Type check / lint / build / Node CL (PR) | [47655722746](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47655722746) | SUCCESS |
| Disposable PostgreSQL 17 (push) | Job in 47655718423 | SUCCESS · **PASS 170 FAIL 0** |
| Disposable PostgreSQL 17 (PR) | Job in 47655722746 | SUCCESS · **PASS 170 FAIL 0** |
| Inbox SQL | [47655722652](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47655722652) | SUCCESS |
| Playwright E2E (push) | [47655718333](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47655718333) | SUCCESS |
| Playwright E2E (PR) | [47655722598](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47655722598) | SUCCESS |
| Vercel Preview | Deployment `8326710891` / status SUCCESS | SUCCESS |

Artifact-Beweis (CI-Log PG17 @ Exact HEAD):

```text
TOTAL 35386ms  PASS 170 FAIL 0 BLOCKED 0 SKIPPED 0
empty-field concurrent helper starts serialize — PASS
empty-field concurrent admin+helper starts serialize — PASS
parallel starts different fields both succeed — PASS
seed CL 18/3/52 structure — PASS {league:36, ko:16, total:52}
Run A play 52 with 3 helpers — PASS
full reset preserves structure clears play state — PASS (reset_count:52, schedulePreserved)
Run B replay different scores no regen — PASS
full-reset vs helper mutations (set/pause/resume/finish) — PASS
```

### Vercel Preview ↔ Commit

| Item | Wert |
|------|------|
| GitHub Deployment ID | `8326710891` |
| SHA | `ccd143a9537e2734e32d774c85ccb5130493a03b` |
| Preview URL (Exact HEAD) | https://vf-l-tournament-h8kwg7sfd-briefscan-s-projects.vercel.app |
| Ältere Docs-URL (nicht Exact-HEAD) | `…-m6ydinz60-…` (historisch in STATUS/ABNAHME; durch neuen Deploy ersetzt) |
| Preview ≈ Prod-DB | **ja** → keine mutierenden 7.1-Tests / kein Schema-Apply auf Preview |

### Abnahme-Artefakte (nicht re-implementiert)

| Nachweis | Quelle | Status |
|----------|--------|--------|
| PG 170/170 | CI Exact HEAD + `Release-7-1/TEST-MATRIX.md` / ABNAHME / STATUS | **PASS** |
| Integrated PG-52 A / Full-Reset BEFORE·AFTER / Sim B | CI-Log + Docs | **PASS** |
| Empty-field lock + concurrent starts | CI-Log (`…125000`) | **PASS** |
| Reset vs helper mutations | CI-Log (full-reset vs helper_*) | **PASS** |
| RLS / permissions / helpers | `Release-7-1/SECURITY.md` + PG Runtime | **PASS** (isoliert) |
| Playwright E2E ×2 | CI push + PR runs SUCCESS | **PASS** |
| Visual 320–1920 | `Release-7-1/VISUAL-REVIEW.md` + 7 Screens × 8 Viewports | **PASS** |
| Owner Abnahme | Auftrag: **BESTANDEN / PASS** | **PASS** |

---

## Phase 2 – Prod-DB-Migrationen (READ-ONLY)

### Projekt-Identität

| Item | Wert |
|------|------|
| Ref | `ogopebvpojuvheimzged` |
| Name | vincebresci-hash's Project |
| Org | `mnwkumpbwtsssymfbhbd` |
| Status | `ACTIVE_HEALTHY` |
| Region | `eu-central-1` |
| Postgres | 17.x (`17.6.1.155`) |
| Linked | **true** (bestehende CLI-Login-Rolle; keine neuen Keys) |

Befehl: `npx supabase migration list --linked` / `--project-ref ogopebvpojuvheimzged` (read-only list).

### Remote-Historie

- Letzte **remote angewendete** Version: **`20261205123000`** (`club_application_canonical_name` — Stand 7.0.5-Serie).
- Kein Versionskonflikt; lokale und remote Historie bis `20261205123000` aligned.
- Schema-Probes (read-only):
  - `tournament_matches.live_home_score` → **0** (Spalte fehlt)
  - `tournament_helper_tokens` / `tournament_live_messages` / `tournament_control_audit` → **missing**

### Pending Release 7.1 — exakte Reihenfolge / Dependencies

Alle remote **leer** (unangewendet). Apply-Reihenfolge = Dateiname:

1. `20261206120000_release_7_1_match_live_control.sql` — additive Live-Spalten + `finish_live_match_result`  
   → Basis für Interim/Finish/`row_version`
2. `20261206120500_release_7_1_control_audit.sql` — `tournament_control_audit`  
   → Audit-Sink für spätere RPCs
3. `20261206121000_release_7_1_helper_tokens.sql` — Helper-Token/Sessions + Helper-RPCs  
   → hängt an Live-Spalten + editable-assert
4. `20261206122000_release_7_1_live_messages.sql` — Messages + RLS + optional Realtime-Publication  
   → unabhängig von Helper-Writes; Field-FK
5. `20261206123000_release_7_1_result_reset.sql` — Reset-RPCs (`results.manage`)  
   → braucht `row_version` / Live-Spalten
6. `20261206124000_release_7_1_admin_live_control.sql` — Admin Live-RPCs + `assert_field_has_no_other_live_match` (v1)
7. `20261206125000_release_7_1_field_lock_empty.sql` — Empty-Field-Lock (`tournament_fields FOR UPDATE`)  
   → ersetzt/härtet Assert aus (6)

Keine fehlenden Prereqs gegenüber remote `20261205123000`. Kein Schema-Drift außerhalb der erwarteten 7.1-Lücke.

### Risk-Review (statisch; **kein Apply**)

| Migration | Destruktiv? | Locks | Datenverlust | Bewertung |
|-----------|-------------|-------|--------------|-----------|
| `…120000` | Nein — `ADD COLUMN IF NOT EXISTS`, CHECKs, Index, CREATE OR REPLACE finish-RPC | kurz DDL | nein (NULL defaults) | **niedrig** |
| `…120500` | Nein — neue Audit-Tabelle | kurz DDL | nein | **niedrig** |
| `…121000` | Nein — neue Tabellen + SECURITY DEFINER RPCs; `search_path=public`; minimale GRANTs; Anon ohne Token-Write | DDL + Funktionsersatz | nein (keine Bestands-UPDATE) | **niedrig–mittel** (AuthZ-Fläche neu) |
| `…122000` | Nein — neue Tabelle; DROP/CREATE Trigger nur auf neuer Tabelle; RLS; Realtime ADD TABLE falls Publication existiert | kurz | nein | **niedrig** |
| `…123000` | RPC kann bei Aufruf Scores nullen — **Apply selbst** ändert keine Match-Daten | Funktions-CREATE | Apply: nein; Runtime: bewusst, nur `results.manage` | **niedrig** beim Apply |
| `…124000` | Nein — Admin-RPCs + Assert; REVOKE/GRANT | Funktions-CREATE; Runtime `FOR UPDATE` | nein beim Apply | **niedrig–mittel** |
| `…125000` | Nein — Assert mit `tournament_fields FOR UPDATE` | Runtime-Lock pro Feld | nein beim Apply | **niedrig** (Concurrency-Schutz) |

**SECURITY DEFINER / search_path / RLS / Realtime / Triggers:** durchgängig `SET search_path = public` (Messages: `public, pg_temp`); Helper-Tabellen RLS enabled, Anon kein Token-Zugriff; Messages Anon nur public+published Select; Realtime membership conditional; keine DROP TABLE auf Bestandsdaten.

### Backward Compatibility (Prod 7.0.5 App ↔ 7.1 Schema)

- 7.1-Migrationen sind **additiv** (neue Spalten NULL/Default, neue Tabellen/RPCs).
- 7.0.5-App ruft 7.1-RPCs nicht auf; bestehende Official-Score-/Plan-Pfade unverändert.
- App auf Feature-Branch enthält `migration-unavailable` Soft-Fail für fehlende 7.1-Relation/RPC (Preview heute).
- **Empfohlene Reihenfolge nach Freigabe:** Migrationen **vor** Merge/Prod-Deploy der 7.1-App (sonst HQ/Helper/Reset soft-disabled bis Schema da ist).  
  Alternativ Deploy-then-migrate: 7.0.5 bleibt lauffähig nach Migrate-before-deploy; 7.1-UI ohne Schema zeigt Owner-Hinweis.

### Dry-run

**NOT RUN.** `supabase db dump` / Docker-basierte Simulation würde lokal Docker verlangen; kein garantiert zero-change Prod-Dry-Run-Tool ohne Risiko. Statische Review + disposable PG17 (88 Migrationsdateien applied in CI) als Nachweis.

**NO migration apply.**

---

## Phase 3 – Prod-Inventory (READ-ONLY)

Zeitpunkt: 2026-12-06 · `npx supabase db query --remote --read-only` · Projekt `ogopebvpojuvheimzged`  
U9-Testergebnisse: **unberührt**. Normannia: **out of scope**.

| Objekt | COUNT / Status |
|--------|----------------|
| Turniere total | **31** |
| Turniere status | active 13 · full 13 · completed 5 |
| Lifecycle | setup 14 · group_stage 12 · completed 5 |
| Live published (`live_published_at` NOT NULL) | **4** |
| Applications total | **289** |
| Applications status | accepted 206 · waiting-list 46 · rejected 18 · under-review 11 · cancelled 5 · new 3 |
| Applications mit `club_id` | 1 |
| Clubs | 6 |
| Teams (`teams`) | 0 |
| External teams (`tournament_external_teams`) | **98** |
| Groups | 30 |
| Fields | 28 |
| Matches total | **336** |
| Matches status | scheduled **260** · completed **76** |
| Matches phase | group 282 · knockout 54 |
| Stored results (`home_score` NOT NULL) | **76** (= completed) |
| KO open slots (null application) | 53 |
| Partners | 6 |
| Tournament partners | 106 |
| `secure_access_tokens` (**COUNT only**) | **227** |
| Storage buckets | avatars (public) · club-logos (public) · inbox-attachments (private) · partner-logos (public) |
| Storage objects | avatars **5** · club-logos **195** · inbox-attachments **9** · partner-logos **0** |

Baseline-Hinweis: Matches 336 vs. historischem R7.0-Preflight 249 — erwartete Drift durch spätere 7.0.x-Plan-/Prod-Arbeit; verbindliche Ist-Zahlen = Tabelle oben.

---

## Phase 4 – Backup & Recoverability

### Automatische Pro-Backups (CLI)

Befehl (korrekt): `npx supabase backups list --remote=ogopebvpojuvheimzged`  
(`--linked` → UnrecognizedOption — nicht verwenden.)

| Item | Wert |
|------|------|
| Region | `eu-central-1` |
| `walg_enabled` | **true** |
| `pitr_enabled` | **false** |
| Physische Backups | **8** · alle `COMPLETED` · `is_physical_backup=true` |
| Neuestes | id **`2477030099`** @ **`2026-12-06T04:01:29.284Z`** |
| Historie | täglich rückwärts bis `2026-11-29T04:01:46.970Z` |
| Coverage-Gap | ~**14 h** (Backup 04:01 UTC → Preflight ~17:30 UTC / ~18:30 CET) |
| Restore-Test | **nicht** ausgeführt |
| Neues Projekt | **nein** |

### Logischer DB-Dump

| Item | Status |
|------|--------|
| Erster Versuch (Preflight) | `supabase db dump` → **BLOCKED** (Docker Desktop Daemon) — nicht erneut versucht |
| Abschließende Prüfung 2026-12-06 ~19:20 CET | natives Windows **`pg_dump` 17.11** (ohne Docker) |
| Verbindung | bestehende Supabase-CLI Login-Rolle (`db dump --dry-run` → ephemeral `cli_login_postgres…`) + `pg_dump --role=postgres` |
| Scope | Custom-Format; Plattform-Schemas ausgeschlossen (`auth`, `storage`, `realtime`, … — CLI-Login ohne Full-Cluster-Rechte ohne `--role`/Exclude) |
| Lesbarkeit | `pg_restore -l` **PASS** · **704** TOC-Einträge · **42** `TABLE DATA` (u. a. `tournaments`, `applications`, `tournament_matches`, `partners`, `secure_access_tokens`, Gruppen/Felder) |

| Artefakt (außerhalb Git) | Wert |
|--------------------------|------|
| Pfad | `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-logical-20261206-192029.dump` |
| Größe | **1 132 663** Bytes (~1,08 MiB) |
| mtime | **2026-12-06T19:20:38.9753439+01:00** |
| SHA-256 | `DE81056175E7BB935706517CFD0D398F3ADD01F66DF51904315D9AC585864DEF` |
| Meta | `…\release-7-1-logical-20261206-192029.meta.txt` (gleiche Ordner) |

**Nicht** im Dump: `auth` / Storage-Objektdateien / Realtime-Partitionen (Plattform). Storage-Objekte weiterhin über lokale Manifeste 2026-12-04 + Pro-Physical-Backups abgedeckt.

### Storage (lokal, außerhalb Repo)

Pfad: `%LOCALAPPDATA%\VFL-release-7-backup\storage-2026-12-04` (Stand 2026-12-04; Object-Counts stimmen mit Prod SQL überein: 5 / 195 / 9).

| Bucket | Manifest SHA-256 |
|--------|------------------|
| avatars | `b33b1ff98784d31bbe1d0fb337bfe07f6827d1afa72d0c682de6f4de62adf9cd` |
| club-logos | `c765ccaf9569cb5962ac9987e7de1d8400e205c0dbca3f25b3d6332db383dacf` |
| inbox-attachments | `c917ae4b1b14d5fa90590fe5ea9e7b48b100ac2f5d012be0af14e56257eff632` |

partner-logos: Bucket vorhanden, 0 Objekte; nicht separat gesichert.

### Ältere Supplemental-Backups (nicht committen)

| Pfad | Bewertung |
|------|-----------|
| `…\VFL-Tournament-Hub\cl61-prod-backup-20261130` | datiert 2026-11-30; enthält nur leeres `schema.sql` (0 B) — **nicht** als aktueller Recover-Beweis nutzbar |
| `%LOCALAPPDATA%\VFL-release-7-backup\db\*.sql` | R7.0-era Probe/Counts — supplemental |
| `C:\Users\vince\vfl-kirchheim-backups` | älter (Nov 2026) — supplemental |

### Backup-Verdikt

- Pro physische Backups: **PASS** (nachgewiesen; latest `2477030099` @ 2026-12-06T04:01:29Z).
- Nativer logischer Dump (`public` + Non-Platform): **PASS** (SHA-256 oben; außerhalb Repo).
- PITR: **nicht verfügbar** (dokumentiert).
- Restrisiko: kein Full-Cluster-Dump inkl. `auth`/`storage`-Binaries per CLI-Login; Storage-Gap seit 2026-12-04 Manifesten; physisches Backup-Gap bis ~19:20 CET durch logischen Dump für App-Daten weitgehend geschlossen.
- Vor Apply nach Freigabe: Pro-Backup-Zeitstempel erneut verifizieren.

---

## Phase 5 – Vercel & Prod-Env

| Item | Wert |
|------|------|
| Prod-Domain | https://vf-l-tournament-hub.vercel.app |
| Prod Git SHA (main tip deploy) | `dd9305e` · GitHub Production Deployment **`8315783418`** · success |
| Rollback / 7.0.5 Feature-Deploy | Merge `d3ecfaa` · Deployment **`8315750248`** · success (dokumentiert in `Release-7-0.5/PRODUCTION-RELEASE-7.0.5.md`) |
| Git integration | GitHub repo `vincebresci-hash/-VfL-Tournament-Hub` · Vercel Project `vf-l-tournament-hub` (briefscan-s-projects) |
| Merge → Production | **ja** — Merge auf `main` triggert Production-Deploy (evidenz 7.0.5) |
| Vercel CLI | Login-Flow blockiert (Device OAuth) — nicht für Env-Werte genutzt |
| Env-Vars | **keine Werte gedruckt**; keine Env-Änderungen. Presence: aus erfolgreichem Prod-Deploy 7.0.5 + laufender Domain abgeleitet (NEXT_PUBLIC_SUPABASE_*, Service-Role server-only, Site URL). **Nicht** per Vercel-CLI re-listing verifiziert in diesem Lauf. |

### HTTP Smoke (read-only)

| Route | HTTP |
|-------|------|
| `/` | 200 |
| `/turniere` | 200 |
| `/admin` | 200 |
| `/admin/login` | 200 |
| `/fuer-vereine` | 200 |

Runtime-Logs: Vercel-CLI nicht authentifiziert → **keine** Log-Scan-Session; öffentliche Homepage liefert erwarteten Content ohne sichtbaren Fatal-Error. Kein Deploy.

---

## Phase 6 – Security / Integrity (Evidence-based, isoliert)

Nur Disposable-PG17 + Contract/E2E — **keine** mutierenden Tests gegen Prod oder Preview≈Prod.

| Szenario | Evidence | Status |
|----------|----------|--------|
| One active/paused per field | PG empty-field + assert lock | PASS |
| Parallel fields | PG parallel starts different fields | PASS |
| Atomic start / empty-field lock | `…125000` + concurrency tests | PASS |
| Stale helper after reset | full-reset vs helper_* matrix | PASS |
| Interim ≠ official | SECURITY.md + finish RPC design + PG | PASS |
| Single / full reset | result-reset RPCs + PG-52 full reset | PASS |
| KO / qualification | PG + unit qualification tests (CI) | PASS |
| Closed / archived protection | completed-lock + assert editable | PASS |
| Reopen ≠ un-revoke | SECURITY.md PG Runtime | PASS |
| Field helper perms | Helper session field scope PG | PASS |
| Token expiry / revoke | Helper token contracts + PG | PASS |
| Internal messages not public | RLS + audience isolation PG | PASS |
| Bambini no scoring | VISUAL/TEST matrix + existing hideScores | PASS |

---

## Phase 7 – Production- & Rollback-Plan (**PREPARE ONLY — nicht ausführen**)

### Intended Order (nach ausdrücklicher Freigabe; Backward-Compat bestätigt)

1. HEAD + Inventory erneut verifizieren (Exact Tip, Draft→Ready nur nach Freigabe)
2. Backup bestätigen (`backups list --remote=ogopebvpojuvheimzged`; Coverage-Gap prüfen)
3. Migrationen **1→7** in Dateireihenfolge apply (nur Freigabe)
4. Schema/Perms/Integrity verifizieren (Probes, RPC grants, Realtime membership)
5. Merge PR #149 (Draft aufheben nur nach Freigabe)
6. Production-Deploy monitoren
7. Smoke (HQ soft-available, Helper exchange, Live interim, public message filter)
8. Baseline-Counts vergleichen (keine unerwarteten Match/Result-Deltas)
9. Release schließen / Docs

### Rollback-Skizzen

| Failure | App | DB |
|---------|-----|-----|
| Migration failure mid-apply | App bleibt auf 7.0.5 | Nicht halb-migriert lassen; Forward-fix oder gezielter Soft-Rollback laut `MIGRATION-ROLLBACK.md`; **kein** naives Full-Restore ohne Datenverlust-Analyse |
| Migrate OK, Deploy fail | Redeploy `d3ecfaa` / `8315750248` oder `dd9305e` / `8315783418` | Additive Schema belassen (harmlos für 7.0.5) |
| Deploy OK, Runtime fail | Soft-disable 7.1 UI / vorherigen App-Commit | Schema belassen; Helper revoke-all falls Tokens ausgegeben |
| Fail after live Prod actions | Hotfix-PR; App-Rollback | **Warnung:** Restore alter physischer Backups verliert neuere Prod-Daten (Scores, Bewerbungen, Inbox) seit Backup-Zeitpunkt — nur mit Owner-Freigabe + Gap-Analyse |

Hard DROP der 7.1-Objekte: nur mit Freigabe + Backup; Soft-Rollback bevorzugt (`MIGRATION-ROLLBACK.md`).

---

## Phase 8 – PASS/FAIL/BLOCKED Matrix

| Check | Status | Notes |
|-------|--------|-------|
| Abnahme HEAD `ccd143a` + CI | **PASS** | Feature-Stand freigegeben |
| Tip Docs-only nach Abnahme | **PASS** | dokumentiert; kein Code-Drift |
| Draft #149 bleibt Draft | **PASS** | MERGEABLE/CLEAN |
| main = 7.0.5 / kein Konflikt | **PASS** | `dd9305e` / `d3ecfaa` |
| CI gates Exact HEAD | **PASS** | tsc/build, PG17 170/170, Inbox, E2E×2, Vercel |
| Preview mapped to commit | **PASS** | `8326710891` → `…h8kwg7sfd…` @ `ccd143a` |
| Artefakt-Nachweise (PG52, Lock, Visual, E2E, Security) | **PASS** | Docs + CI |
| Pending migrations listed / risk-reviewed | **PASS** | 7 files; additive |
| Schema drift / missing prereq | **PASS** | nur erwartete 7.1-Lücke |
| Backward compat 7.0.5 | **PASS** | migrate-then-deploy empfohlen |
| Prod inventory baseline | **PASS** | read-only counts |
| Pro physical backups | **PASS** | 8 COMPLETED; latest `2477030099` |
| PITR | **BLOCKED/N/A** | `pitr_enabled=false` |
| Logical dump (Docker) | **BLOCKED** | Docker Daemon — nicht erneut versucht |
| Logical dump (native pg_dump) | **PASS** | 1 132 663 B · SHA-256 `DE810561…864DEF` · TOC 704 |
| Coverage gap / PITR | **LIMITATION** | PITR aus; Storage-Manifeste vom 2026-12-04 |
| Storage local manifests | **PASS** | Counts match; SHA-256 verified |
| Vercel prod + HTTP smoke | **PASS** | Rollback IDs dokumentiert |
| Vercel env re-list CLI | **BLOCKED** | CLI Login; Presence via 7.0.5 Deploy abgeleitet |
| Runtime log deep scan | **BLOCKED** | kein Vercel-Login |
| Mutating prod/preview tests | **NOT RUN** | verboten |
| Migration apply / merge / deploy | **NOT RUN** | verboten bis Freigabe |
| Untracked prod dumps committed | **PASS** | bewusst ausgeschlossen |

---

## Final Status

# PRODUKTIONS-PREFLIGHT GO – BEREIT ZUR AUSDRÜCKLICHEN PRODUKTIONSFREIGABE

Preflight GO ≠ Produktionsfreigabe.  
**STOP — awaiting Owner Produktionsfreigabe.**  
Draft PR #149 bleibt Draft. Keine Migration, kein Merge, kein Deploy in diesem Lauf.

### Return Snapshot

| Feld | Wert |
|------|------|
| Status | **GO** (Freigabe ausstehend) |
| Approved Abnahme HEAD | `ccd143a9537e2734e32d774c85ccb5130493a03b` |
| Exact tip (Docs) | nach diesem Commit — Docs-only über `ccd143a` |
| Pending migrations | `20261206120000` … `20261206125000` (7 Dateien, siehe Phase 2) |
| Backup | 8 Pro COMPLETED; latest `2477030099`; PITR off; native logical dump PASS `release-7-1-logical-20261206-192029.dump` |
| Prod main HEAD | `dd9305e` (docs) / Feature `d3ecfaa` |
| Rollback deploy ID | **`8315750248`** (@ `d3ecfaa`) · tip deploy `8315783418` (@ `dd9305e`) |
| Preview URL @ commit | https://vf-l-tournament-h8kwg7sfd-briefscan-s-projects.vercel.app ↔ `ccd143a` |
| Blockers for Freigabe-Ausführung | keine Preflight-NO-GO-Blocker; Residual: PITR aus, kein Full-Cluster-Dump (auth/storage binaries), Vercel-Env/Logs CLI BLOCKED |
