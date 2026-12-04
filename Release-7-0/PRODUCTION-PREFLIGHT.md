# Release 7.0 – Production Preflight

Stand: 2026-12-04, 21:25 +01:00 · read-only; kein Restore, keine Migration, kein Merge

## Entscheidung

- Technischer Release Candidate: **GO** (Docs-HEAD `b4f4744`, Code-Basis `58d5087`,
  CI auf `b4f4744` vollständig grün).
- Produktion läuft Release **6.2.2** (`b23828b`, Deploy `8295037167`) inkl. Token-Hotfix.
- Token-P0 in Produktion: **behoben** (App nutzt `rotate_participation_cancellation_token`).
- Automatische Supabase-Pro-Backups: **8 physische Backups**, Status COMPLETED,
  bestehendes Projekt `ogopebvpojuvheimzged`. Neuester Punkt vom Auftraggeber im
  Dashboard bestätigt: **2026-12-04 04:01:31 UTC**. **Kein Restore-Test.** Kein PITR
  zusätzlich. Kein neues Projekt.
- Manueller logischer Dump: **offen / blockiert** — lokal fehlen `SUPABASE_DB_URL` /
  `DATABASE_URL` (nur Publishable Key vorhanden). `pg_dump` 17.11 ist installiert.
- Private Inbox-Anhänge (9): **offen / blockiert** — lokal fehlt
  `SUPABASE_SERVICE_ROLE_KEY` (Publishable Key listet `inbox-attachments` leer).
- Privilegierte Zählung / Remote-`schema_migrations`: **offen / blockiert** — kein
  DB-/Service-Role-Zugang.
- Produktionsmigration / Merge PR #141 / Release-7-Deploy: **NO-GO** bis ausdrücklicher
  Freigabe.

## GitHub und CI

- Branch `feat/release-7-0-smart-live-qr-sponsors`
- Release-7-HEAD: `b4f4744415cdb52972fe9790e6241f8b7b882aed`
  (Docs nach Main-Sync `58d5087` / 6.2.2 `b23828b`)
- PR [#141](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/141)
  OPEN / Draft / **MERGEABLE**
- vs `origin/main`: ahead, 0 behind
- CI auf `b4f4744` grün:
  - [CL Tests push 47417355216](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47417355216)
  - [CL Tests PR 47417363471](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47417363471)
  - [Inbox SQL 47417363575](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47417363575)
  - [Release 7.0 E2E 47417355173](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47417355173)
  - Vercel Preview success auf PR-HEAD
- `npm audit --omit=dev`: **0** vulnerabilities (lokal auf `58d5087`)
- Merge-Konflikte: keine offenen
- KSK: getrackte WebP `public/ksk-u7.webp` … `ksk-u17.webp` unverändert am Branch;
  lokale untracked `public/KSK U*.png` **nicht** Teil des Releases

## Supabase-Produktion

- Projekt: `ogopebvpojuvheimzged` (bestehend; Organisation vfl-tournament-hub, Pro)
- Letzte bekannte Remote-Baseline-Migration: `20261201120000_champions_league_knockout_plan_rpc`
  (aus früherem privilegierten Preflight; in dieser Sitzung keine SQL-URI)
- Ausstehend (Schema-Probe 2026-12-04 bestätigt unangewendet):
  1. `20261202095247_release_7_0_smart_live_sponsors.sql` — additiv
     (`live_published_at`, Sponsor-Rollen/Visibility, RPC) — Spalten fehlen remote
  2. `20261203120000_lock_completed_tournament_matches.sql` — additiv
     (Completed-Lock-Trigger). Keine DROP-TABLE-/DISABLE-RLS-Befehle.
- `schema_migrations` ist über Anon/PostgREST nicht lesbar; privilegierte
  Historie in dieser Sitzung nicht erneut SQL-verifiziert.

### Offene privilegierte Prüfungen – benötigte Benutzeraktion

In einer **lokalen, nicht protokollierten** Shell (keine Secrets in Chat/Git):

```powershell
# 1) DB-Dump
$env:SUPABASE_DB_URL = '<Database connection string from Supabase Dashboard → Database>'
New-Item -ItemType Directory -Force "$env:LOCALAPPDATA\VFL-release-7-backup\db" | Out-Null
pg_dump --format=custom --no-owner --file "$env:LOCALAPPDATA\VFL-release-7-backup\db\release-7-preflight.dump" $env:SUPABASE_DB_URL
Get-FileHash -Algorithm SHA256 "$env:LOCALAPPDATA\VFL-release-7-backup\db\release-7-preflight.dump"

# 2) Service Role für Inbox + privilegierte REST/SQL
$env:SUPABASE_SERVICE_ROLE_KEY = '<service_role from Dashboard → Settings → API>'
```

Danach erneut den Agenten beauftragen für: Inbox-Download inkl. SHA-256,
`COUNT(*)` (Turniere/Matches/Apps/Teams/Partner/Tokens) und
`SELECT version FROM supabase_migrations.schema_migrations ORDER BY version`.

### Bestand (Anon/RLS-Probe 2026-12-04T19:48Z, Publishable Key)

| Objekt | Anon/RLS jetzt | Privilegierter SQL (Auftraggeber, früher) | Früherer Preflight |
| --- | ---: | ---: | ---: |
| Turniere | 25 | 31 | 31 |
| Matches | 150 | 249 | 299 |
| External Teams | 53 | — | — |
| Partner | 5 | 5 | 5 |
| Partnerzuordnungen | 13 | 14 | 14 |
| Applications | 401 (kein SELECT) | — | — |
| Teams | 401 (kein SELECT) | — | — |
| `secure_access_tokens` | 401 (kein SELECT) | 227 | — |

**299 vs. 249:** weiterhin **nicht belastbar geklärt**. Anonyme Zählung (150) erklärt
keine der beiden privilegierten Zahlen. Vergleichs-/Restore-Basis bleibt
**31 / 249 / 5 / 14** sowie **227** Token-Zeilen, bis ein privilegierter `COUNT(*)`
den aktuellen Wert bestätigt. Keine Datenkorrekturen.

### Token-RPC

Produktion 6.2.2 nutzt den Fix. Die Funktion
`rotate_participation_cancellation_token(uuid, text, timestamptz)` ist remote
vorhanden (PostgREST kennt die Signatur). Anon erhält keinen EXECUTE-Pfad
(fail-closed). Keine Tabellen-GRANTs geändert.

### Schema-Kompatibilität 6.2.2 ↔ R7-Migrationen

Beide R7-Migrationen sind additiv. Die laufende App 6.2.2 referenziert weder
`live_published_at` noch die neuen Sponsor-Spalten/RPC. Der Completed-Lock-Trigger
blockiert nur Schreibpfade, die die App ohnehin verbietet. **DB-Migration vor
R7-App-Deploy** ist die sichere Reihenfolge; 6.2.2 kann zwischen Migration und
App-Rollout weiterlaufen.

## Vercel-Produktion

- Kanonische Domain `https://vf-l-tournament-hub.vercel.app`: `/`, `/turniere`,
  `/live`, `/login` → HTTP 200 (2026-12-04, erneut geprüft).
- GitHub Production-Deployment: **ID `8295037167`**, Commit
  `b23828b955174ecf1f2d342ac52863777756bfd3` (Merge PR #142, Release **6.2.2**),
  success seit 2026-12-04T19:14:15Z.
- **App-Rollback-Kandidat:** genau dieses Release-**6.2.2**-Deployment
  (`b23828b`). Nicht auf 6.2.1 (`3ee4074`) oder `0b1cc2c` als regulären Kandidaten
  zurückrollen, sofern 6.2.2 stabil bleibt.

## Storage

Vorhandene manuelle öffentliche Sicherungen **nicht überschrieben**:

`C:\Users\vince\AppData\Local\VFL-release-7-backup\storage-2026-12-04`

| Bucket | Dateien | Manifest-SHA-256 | Status |
| --- | ---: | --- | --- |
| avatars | 5 | `b33b1ff98784d31bbe1d0fb337bfe07f6827d1afa72d0c682de6f4de62adf9cd` | vorhanden, Hash verifiziert |
| club-logos | 195 | `c765ccaf9569cb5962ac9987e7de1d8400e205c0dbca3f25b3d6332db383dacf` | vorhanden, Hash verifiziert |
| inbox-attachments | 9 | — | **fehlt** (privat; kein Service-Role / keine Admin-Session) |

Logischer DB-Dump-Ordner: **fehlt** (`%LOCALAPPDATA%\VFL-release-7-backup\db`).

### Inbox-Sicherung – Schritte für den Auftraggeber

Lokal fehlen `SUPABASE_SERVICE_ROLE_KEY` und eine angemeldete Admin-Session.
Zum Sichern der 9 privaten Objekte, ohne Secrets in Chat/Git zu schreiben:

1. Supabase Dashboard → Projekt `ogopebvpojuvheimzged` → Settings → API.
2. `service_role`-Schlüssel nur in eine lokale Prozessumgebung legen.
3. Danach erneute Freigabe an den Agenten **oder** manueller Download der
   Bucket-Objekte `inbox-attachments` inkl. SHA-256.
4. Alternative: als Inbox-Admin im Tournament Hub anmelden und jeden Anhang über
   den bestehenden Signed-URL-Download speichern; Manifest/Hashes dokumentieren.

## Empfohlene Deployment-Reihenfolge

Siehe `DEPLOYMENT-RUNBOOK.md` (nach Abschluss von Weg A / 6.2.2).

## Nicht ausgeführt

Kein Restore, kein neues Supabase-Projekt, kein PITR-Kauf, keine Migration, kein
Merge von PR #141, kein Release-7-Produktionsdeployment, keine produktiven
Datenänderungen.
