# Release 7.0 – Production Preflight

Stand: 2026-12-04, 19:42 +01:00 · read-only; kein Restore, keine Migration

## Entscheidung

- Technischer Release Candidate: **GO**.
- Token-Fix-Code (`43f62f7`): **produktionsbereit**, CI grün, noch nicht in
  Vercel-Produktion.
- Automatische Supabase-Pro-Backups: **vorhanden** (8 physische Backups
  COMPLETED; neuester Punkt 2026-12-04 04:01:31 UTC). **Kein Restore-Test**
  durchgeführt. Kein PITR zusätzlich gebucht. Kein neues Projekt, kein Reset.
- Manueller logischer Dump + isolierter Restore-Nachweis: **fehlt** (keine
  produktive DB-URI lokal).
- Private Inbox-Anhänge (9): **noch ungesichert**.
- Produktionsmigration / Merge / Deployment Release 7: **NO-GO** bis
  ausdrücklicher Freigabe.

## GitHub und CI

- Branch `feat/release-7-0-smart-live-qr-sponsors`
- Token-Fix: `43f62f767b0787cd874b92fdd341a9d915238f14`
- Branch-HEAD zum Prüfzeitpunkt vor dem CRLF-Doc-Commit:
  `e527dbf38459fb2b5e8a3d21248090d012361022` (danach folgen nur Docs/Check-Fix)
- PR [#141](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/141)
  OPEN / Draft
- CI auf `e527dbf` grün:
  - [CL Tests 47396160717](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47396160717)
  - [CL Tests 47396171153](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47396171153)
  - [Inbox SQL 47396171054](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47396171054)
  - [E2E 47396160807](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47396160807)
  - Vercel Preview [CwXgt84jYV7BXBjunPnh2xJG6UFH](https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/CwXgt84jYV7BXBjunPnh2xJG6UFH)

## Supabase-Produktion

- Projekt: `ogopebvpojuvheimzged` (bestehend; Organisation vfl-tournament-hub, Pro)
- Automatische physische Backups: 8 × COMPLETED laut Auftraggeber
- Neuester Wiederherstellungspunkt: **2026-12-04 04:01:31 UTC**
- Restore: **nicht ausgeführt**, nicht getestet
- Letzte bekannte Remote-Migration (früherer Preflight):
  `20261201120000_champions_league_knockout_plan_rpc`
- Ausstehend (weiterhin unangewendet):
  1. `20261202095247_release_7_0_smart_live_sponsors.sql` — additiv
     (Live-Publish-Spalte, Sponsor-Rollen/Visibility, RPC)
  2. `20261203120000_lock_completed_tournament_matches.sql` — additiv
     (Completed-Lock-Trigger). Keine DROP-TABLE-/DISABLE-RLS-Befehle gefunden.
- Migrationshistorie in dieser Sitzung nicht erneut per SQL gelesen (keine DB-URI).

### Bestand

Anon/RLS-Probe 2026-12-04T18:42:17Z (Publishable Key):

| Objekt | Anon/RLS | SQL Auftraggeber | Erster Preflight |
| --- | ---: | ---: | ---: |
| Turniere | 25 | 31 | 31 |
| Matches | 150 | 249 | 299 |
| Partner | 5 | 5 | 5 |
| Partnerzuordnungen | 13 | 14 | 14 |
| `secure_access_tokens` | 401 | 227 | — |

**299 vs. 249:** weiterhin **nicht belastbar geklärt**. Anonyme Zählung erklärt
keine der beiden Zahlen. Restore-/Vergleichsbasis bleibt **31 / 249 / 5 / 14**
sowie **227** Token-Zeilen, bis ein privilegierter `COUNT(*)` den aktuellen
Wert bestätigt.

### Token-RPC

`rotate_participation_cancellation_token` existiert produktiv; `anon` erhält
`42501 permission denied for function …`. Produktion `3ee4074` nutzt den Fix
noch nicht (direktes Tabellen-UPDATE).

## Vercel-Produktion

- Kanonische Domain `https://vf-l-tournament-hub.vercel.app`: `/`, `/turniere`,
  `/admin/login`, `/live` → HTTP 200 (2026-12-04).
- GitHub Production-Deployment: Commit
  `3ee4074bee255dbf7b57cd8b312878ffa70c6727` (Merge PR #140, Security-Hotfix
  6.2.1), success seit 2026-12-02T14:01:05Z.
- **App-Rollback-Kandidat:** genau dieses Release-**6.2.1**-Deployment
  (`3ee4074`). **Nicht** auf `0b1cc2c` / Release 6.2 ohne Security-Hotfix
  zurückrollen.
- Vercel-CLI lokal abgemeldet; exakte `dpl_…`-ID nicht erneut aus dem Dashboard
  gelesen.

## Storage

Vorhandene manuelle öffentliche Sicherungen **nicht überschrieben**:

`C:\Users\vince\AppData\Local\VFL-release-7-backup\storage-2026-12-04`

| Bucket | Dateien | Manifest-SHA-256 | Status |
| --- | ---: | --- | --- |
| avatars | 5 | `b33b1ff98784d31bbe1d0fb337bfe07f6827d1afa72d0c682de6f4de62adf9cd` | vorhanden |
| club-logos | 195 | `c765ccaf9569cb5962ac9987e7de1d8400e205c0dbca3f25b3d6332db383dacf` | vorhanden |
| inbox-attachments | 9 | — | **fehlt** (privat; kein Service-Role / keine Admin-Session) |

### Inbox-Sicherung – Schritte für den Auftraggeber

Lokal fehlen `SUPABASE_SERVICE_ROLE_KEY` und eine angemeldete Admin-Session.
Zum Sichern der 9 privaten Objekte, ohne Secrets in Chat/Git zu schreiben:

1. Supabase Dashboard → Projekt `ogopebvpojuvheimzged` → Settings → API.
2. `service_role`-Schlüssel nur in eine lokale Prozessumgebung legen, z. B.
   `$env:SUPABASE_SERVICE_ROLE_KEY = '…'` in einer nicht protokollierten Shell.
3. Danach erneute Freigabe an den Agenten **oder** manueller Download der
   Bucket-Objekte `inbox-attachments` inkl. SHA-256.
4. Alternative: als Inbox-Admin im Tournament Hub anmelden und jeden Anhang über
   den bestehenden Signed-URL-Download speichern; Manifest/Hashes dokumentieren.

## Empfohlene Deployment-Reihenfolge

Siehe `DEPLOYMENT-RUNBOOK.md`: **Weg A** (Token-Hotfix allein zuerst, danach
Release 7.0). Begründung dort.

## Nicht ausgeführt

Kein Restore, kein neues Supabase-Projekt, kein PITR-Kauf, keine Migration, kein
Merge, kein Produktionsdeployment, keine produktiven Datenänderungen.
