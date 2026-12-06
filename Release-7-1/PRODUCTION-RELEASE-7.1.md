# PRODUCTION-RELEASE 7.1

**Status:** RELEASE 7.1 – PRODUCTION GO – OFFIZIELL ABGESCHLOSSEN  
**Datum:** 2026-12-06 (CET)  
**Owner visuelle Abnahme:** PASS  
**Technische Abnahme:** PASS  
**Produktions-Preflight:** GO  
**Native Backup-Prüfung:** PASS (Restrisiken akzeptiert)  
**Owner-Produktionsfreigabe:** **AUSDRÜCKLICH ERTEILT**

## Identifiers

| Item | Wert |
|------|------|
| Approved Feature-HEAD (Abnahme) | `ccd143a9537e2734e32d774c85ccb5130493a03b` |
| Tip vor Merge (Docs-only nach Abnahme) | `50b769fe5cf570f149e23d51cadcab534c23f91c` |
| Diff seit Abnahme | **nur** `Release-7-1/PRODUCTION-PREFLIGHT-7.1.md` |
| Merge commit (`main`) | `51f3f45f26c6dff007ee2f75971b0df754a9d601` |
| PR | [#149](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149) · MERGED |
| Branch | `feat/release-7-1-smart-tournament-control` |
| Prod App | https://vf-l-tournament-hub.vercel.app |
| Prod Supabase | `ogopebvpojuvheimzged` |
| GitHub Production Deployment ID | `8330887898` |
| Deploy SHA | `51f3f45f26c6dff007ee2f75971b0df754a9d601` |
| Deploy state | `success` |
| Vercel deployment URL | https://vf-l-tournament-h301sqqrt-briefscan-s-projects.vercel.app |

## Phase 1 – Freigabeprüfung

| Check | Ergebnis |
|-------|----------|
| Docs-Commit `50b769f` gepusht | PASS |
| Seit Owner-Abnahme nur Docs | PASS (`git diff --stat ccd143a..50b769f` → nur Preflight-MD) |
| CI Exact HEAD `50b769f` | PASS (tsc/build, PG17, Inbox SQL, E2E×2, Vercel); ein E2E-Flake (`cl-release-6-2-full` Reopen-Banner) einmal failed → **rerun SUCCESS** |
| Main / Mergeable | `dd9305e` (7.0.5) → MERGEABLE/CLEAN |
| Projekt | `ogopebvpojuvheimzged` · production |
| Native Backup | `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-logical-20261206-192029.dump` · **1 132 663** B · SHA-256 `DE81056175E7BB935706517CFD0D398F3ADD01F66DF51904315D9AC585864DEF` · mtime 2026-12-06T19:20:38+01:00 · erneut bestätigt |
| Pro physical backup | latest `2477030099` @ 2026-12-06T04:01:29Z · PITR=false (akzeptiert) |

### Pre-Migration Inventory (read-only)

| Metric | Wert |
|--------|------|
| tournaments | 31 |
| applications | 289 |
| matches | 336 |
| with_scores | 76 |
| scheduled / completed | 260 / 76 |
| groups / fields | 30 / 28 |
| partners / tournament_partners | 6 / 106 |
| secure_access_tokens | 227 |
| live_published | 4 |
| 7.1 schema probes | all **false** (erwartet) |

## Phase 2 – Produktive Migrationen

Befehl: `npx supabase db push --remote=ogopebvpojuvheimzged --yes`  
Dry-run zuvor: genau die 7 Dateien unten.

| # | Migration | Ergebnis |
|---|-----------|----------|
| 1 | `20261206120000_release_7_1_match_live_control.sql` | applied |
| 2 | `20261206120500_release_7_1_control_audit.sql` | applied |
| 3 | `20261206121000_release_7_1_helper_tokens.sql` | applied |
| 4 | `20261206122000_release_7_1_live_messages.sql` | applied |
| 5 | `20261206123000_release_7_1_result_reset.sql` | applied |
| 6 | `20261206124000_release_7_1_admin_live_control.sql` | applied |
| 7 | `20261206125000_release_7_1_field_lock_empty.sql` | applied |

Post-check:

| Probe | Ergebnis |
|-------|----------|
| `schema_migrations` 2026120612* | 7 Zeilen vorhanden |
| `db push --dry-run` | **upToDate=true** (keine Pending) |
| `live_home_score` Spalte | true |
| `tournament_helper_tokens` / `tournament_live_messages` / `tournament_control_audit` | true |
| RPCs `reset_match_result_to_unplayed`, `admin_start_match`, `assert_field_has_no_other_live_match` | true |
| RLS auf neuen Tabellen | **true** (3/3) |

## Phase 3 – Merge & Deploy

| Schritt | Ergebnis |
|---------|----------|
| `gh pr ready 149` | Draft aufgehoben |
| Merge | Merge-Commit `51f3f45` · 2026-12-06T18:53:47Z |
| Vercel Production | Deployment **`8330887898`** · `success` · SHA `51f3f45` |

## Phase 4 – Produktions-Smoke (read-only)

| Route | HTTP | Hinweis |
|-------|------|---------|
| `/` | 200 | Sponsoren/Partner-Inhalte sichtbar; kein Migrations-Hinweis |
| `/turniere` | 200 | |
| `/admin`, `/admin/login` | 200 | Login-Oberfläche erreichbar |
| `/turniere/u15-kreissparkassen-next-generation-cup` | 200 | |
| `/turniere/u16-u17-kreissparkassen-next-generation-cup` | 200 | |
| `/turniere/u15-sommercup-2027` u. a. | 200 | |
| `/live/{uuid}` (3 published) | 200 | kein Text „Systemaktualisierung“ |
| `/live/{uuid}/qr` | 200 | |

### Smoke-Matrix (Scope)

| Bereich | Ergebnis | Hinweise |
|---------|----------|----------|
| Startseite | PASS | HTTP + Content |
| Turnierübersicht / Detail | PASS | HTTP |
| Öffentliche Live-Ansicht + QR | PASS | HTTP; keine mutierenden Live-Aktionen |
| Admin-Login-Seite | PASS | HTTP only |
| Admin Turniersteuerung / Schnellsteuerung / Ergebnisverwaltung / Helfer | **NOT RUN (UI-Login)** | keine persistente Admin-Session; Schema/RPC-Probes PASS; mutierende Nachweise in isolierter Test-DB bereits erbracht |
| Favoriten / Tabellen / KO im Browser | **PARTIAL** | über Live-Seiten erreichbar (HTTP); keine interaktive Favoriten-Mutation |
| PDF | **NOT RUN** | keine PDF-Generierung in Prod zu Testzwecken |
| Migrations-Hinweis „Systemaktualisierung“ öffentlich | PASS (nicht sichtbar) | Admin-Gating nach Schema-Apply erwartet aktiv |

**Verboten / nicht ausgeführt:** Spielstart/Pause/Ende/Reset, Helfer-Token-Erzeugung, Testergebnisse, Spielplan-Neugenerierung.

## Phase 5 – Datenintegrität Vorher/Nachher

| Metric | Pre | Post | Delta | Bewertung |
|--------|-----|------|-------|-----------|
| tournaments | 31 | 31 | 0 | OK |
| applications | 289 | 289 | 0 | OK |
| with_scores | 76 | 76 | 0 | OK – keine Ergebnisverluste |
| groups | 30 | 30 | 0 | OK |
| fields | 28 | 28 | 0 | OK |
| partners | 6 | 6 | 0 | OK |
| tournament_partners | 106 | 106 | 0 | OK |
| secure_access_tokens | 227 | 227 | 0 | OK |
| matches | 336 | 328 | −8 | **Benutzeraktivität** (scheduled 260→252); Migrationen löschen keine Spiele |
| live_published | 4 | 5 | +1 | **Benutzeraktivität** (zusätzliche Live-Veröffentlichung) |
| storage avatars/club-logos/inbox | 5/195/9 | 5/195/9 | 0 | OK |

Keine automatische Datenkorrektur. Normannia außerhalb des Auftrags.

## Phase 6 – Rollback-Ziel (falls nötig)

| Ziel | Wert |
|------|------|
| App Rollback Feature | Release **7.0.5** · Commit `d3ecfaa` · Deploy `8315750248` |
| Alternativ Main-Tip vor Merge | `dd9305e` · Deploy `8315783418` |
| DB Soft Rollback | App auf 7.0.5; additive 7.1-Spalten/Tabellen belassen (harmlos) |
| DB Hard Restore / destruktives DROP | **nicht** ausgeführt; nur mit **zusätzlicher** ausdrücklicher Freigabe |

## Sicherheit (Nachweisbasis)

Isolierte PG/E2E-Nachweise (Preflight/Abnahme) bleiben gültig: Empty-Field-Lock, Concurrency, Reset vs Helper, RLS/Helper-Tokens, interim≠official, Bambini.  
Produktive mutierende Security-Tests: **NOT RUN** (verboten).

## Verbleibende Einschränkungen

- PITR weiterhin `false` auf Prod.
- Logischer Dump deckt App-Schemas ab; `auth`/`storage`-Binaries über Pro-Physical + Storage-Manifeste 2026-12-04.
- Tiefe Admin-UI-Smoke ohne Login: NOT RUN.
- Match-Count-Delta während Release-Fenster als parallele Nutzeraktivität dokumentiert.

## Final Status

# RELEASE 7.1 – PRODUCTION GO – OFFIZIELL ABGESCHLOSSEN

Keine weiteren Features. Release 7.2 / 7.3 **nicht** gestartet.  
**STOP** nach diesem Bericht.
