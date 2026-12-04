# Release 7.0 – Production Preflight

Stand: 2026-12-04, 21:40 +01:00 · read-only; kein Restore, keine Migration, kein Merge

## Entscheidung

- Technischer Release Candidate: **GO** (HEAD `eda5985`, Code-Basis inkl. Main-Sync
  `58d5087`, CI auf `eda5985` vollständig grün).
- Produktion läuft Release **6.2.2** (`b23828b`, Deploy `8295037167`) inkl. Token-Hotfix.
- Token-P0 in Produktion: **behoben**.
- Automatische Supabase-Pro-Backups: **8 physische Backups**, Status COMPLETED,
  Projekt `ogopebvpojuvheimzged`. Neuester Punkt Dashboard-bestätigt:
  **2026-12-04 04:01:31 UTC**. **Kein Restore-Test.** Kein neues Projekt.
- Privilegierte Inventory + Migrationshistorie: **erledigt** über bestehende
  Supabase-CLI-Login-Rolle am gelinkten Projekt (keine neuen Keys).
- Private Inbox-Anhänge (9): **lokal gesichert** inkl. Manifest-SHA-256.
- Manueller `supabase db dump`: **nicht möglich** (CLI verlangt Docker Desktop;
  Daemon lokal nicht erreichbar). Restrisiko; abgefedert durch die 8 Pro-Backups.
- Produktionsmigration / Merge PR #141 / Release-7-Deploy: **NO-GO** bis ausdrücklicher
  Freigabe.

## GitHub und CI

- Branch `feat/release-7-0-smart-live-qr-sponsors`
- Release-7-HEAD: `eda5985e2bb21ccaef62fd9ed1d9a29ee980865c`
- PR [#141](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/141)
  OPEN / Draft / **MERGEABLE** / CLEAN
- CI auf `eda5985` grün:
  - [CL Tests push 47418359563](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47418359563)
  - [CL Tests PR 47418370842](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47418370842)
  - [Inbox SQL 47418370811](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47418370811)
  - [Release 7.0 E2E 47418359316](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47418359316)
  - Vercel Preview success
- `npm audit --omit=dev`: **0** (zuvor auf Code-Stand geprüft)
- Merge-Konflikte: keine
- KSK: getrackte WebP unverändert; untracked `public/KSK U*.png` **nicht** Teil des Releases

## Zugangsweg (bestehend)

- Supabase CLI angemeldet; Projekt `ogopebvpojuvheimzged` **linked**
- Genutzt: `migration list --linked`, `db query --remote --read-only`,
  `storage ls/cp --remote --experimental`
- Vercel CLI: abgemeldet (nicht benötigt für diesen Preflight)
- Keine neuen API-Keys, keine Passwort-Resets, keine zusätzlichen Env-Vars gesetzt

## Supabase-Produktion

- Remote-Migrationshistorie verifiziert (`supabase_migrations.schema_migrations`
  und `migration list`): letzte remote Version **`20261201120000`**
- Lokal, remote **leer** (unangewendet):
  1. `20261202095247_release_7_0_smart_live_sponsors.sql`
  2. `20261203120000_lock_completed_tournament_matches.sql`
- Schema-Probe: `live_published_at` = 0, `tournament_partners.role` = 0,
  Completed-Lock-Trigger = 0

### Bestand (privilegiert, 2026-12-04, CLI login role, read-only)

| Objekt | COUNT(*) |
| --- | ---: |
| Turniere | 31 |
| Matches | **249** |
| Applications | 289 |
| Teams | 0 |
| External Teams | 98 |
| Partner | 5 |
| Partnerzuordnungen | 14 |
| `secure_access_tokens` | 227 |

Match-Aufschlüsselung: status `scheduled` 177 + `completed` 72 = 249;
phase `group` 215 + `knockout` 34 = 249; keine Matches ohne Turnier-Elternzeile.

**299 vs. 249:** Der frühere Preflight-Wert **299** ist gegen den aktuellen
privilegierten `COUNT(*)` **nicht reproduzierbar**. Verbindliche Ist-Zahl und
Vergleichsbasis: **249**. Keine Datenkorrektur vorgenommen.

### Token-RPC / Kompatibilität

6.2.2 nutzt `rotate_participation_cancellation_token`. Beide R7-Migrationen sind
additiv; 6.2.2 bleibt nach DB-Migration und vor App-Deploy lauffähig.

## Vercel-Produktion

- Domain `https://vf-l-tournament-hub.vercel.app`: HTTP 200 auf Kernrouten
- Production Deploy **`8295037167`** / `b23828b` (Release 6.2.2)
- App-Rollback: **`b23828b` / `8295037167`**

## Storage

Pfad: `%LOCALAPPDATA%\VFL-release-7-backup\storage-2026-12-04`

| Bucket | Dateien | Manifest-SHA-256 | Status |
| --- | ---: | --- | --- |
| avatars | 5 | `b33b1ff98784d31bbe1d0fb337bfe07f6827d1afa72d0c682de6f4de62adf9cd` | vorhanden |
| club-logos | 195 | `c765ccaf9569cb5962ac9987e7de1d8400e205c0dbca3f25b3d6332db383dacf` | vorhanden |
| inbox-attachments | 9 | `c917ae4b1b14d5fa90590fe5ea9e7b48b100ac2f5d012be0af14e56257eff632` | **gesichert** |

Storage-SQL-Counts stimmen: avatars 5, club-logos 195, inbox-attachments 9.
Zusätzlich existiert Bucket `partner-logos/` (Listing); nicht separat gesichert.

## Manueller DB-Dump

- `supabase db dump --remote` scheitert ohne laufendes Docker Desktop
  (`DockerRunError`).
- Restrisiko: kein zusätzlicher logischer Dump.
- Abfederung: 8 bestätigte physische Pro-Backups, Punkt 2026-12-04 04:01:31 UTC.

## Nicht ausgeführt

Kein Restore, kein neues Projekt, keine Migration, kein Merge von PR #141, kein
Release-7-Produktionsdeployment, keine produktiven Datenänderungen.
