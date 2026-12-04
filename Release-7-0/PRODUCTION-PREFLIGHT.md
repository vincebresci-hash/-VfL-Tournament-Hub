# Release 7.0 – Production Preflight

Stand: 2026-12-04, 19:16 +01:00 · read-only außer zuvor gesicherten öffentlichen Storage-Dateien

## Entscheidung

- Technischer Release Candidate: **GO**.
- Token-Fix als Code: **produktionsbereit**, auf Branch und PR-HEAD, CI grün.
- Produktion selbst: Token-Fehler dort noch **nicht ausgerollt**; Vercel-Produktion bleibt Release 6.2.1.
- Produktionsmigration, Merge und Deployment von Release 7: **NO-GO**.
- Backup-/Restore-Nachweis für die Produktionsdatenbank: **fehlt**.
- Private Inbox-Anhänge: **noch ungesichert**.

Die Freigabe bleibt der ausdrücklichen Entscheidung der verantwortlichen Person vorbehalten.

## GitHub und CI

- Branch `feat/release-7-0-smart-live-qr-sponsors`.
- Code-HEAD / PR-HEAD: `43f62f767b0787cd874b92fdd341a9d915238f14`
  ([43f62f7](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/commit/43f62f767b0787cd874b92fdd341a9d915238f14)
  `fix(security): rotate participation tokens via existing RPC`).
- PR [#141](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/141) ist OPEN und Draft.
- CI auf diesem HEAD ist grün:
  - [Champions League Tests 47394659846](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47394659846)
  - [Champions League Tests 47394669818](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47394669818)
  - [Inbox SQL 47394669362](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47394669362)
  - [Release 7.0 E2E 47394659715](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47394659715)
  - Vercel Preview [BqfShwXXzxCDTi47Zj1NTsqhEp9T](https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/BqfShwXXzxCDTi47Zj1NTsqhEp9T)
- Produktion auf Vercel: weiterhin der zuvor festgehaltene Stand
  `3ee4074bee255dbf7b57cd8b312878ffa70c6727` (Release 6.2.1). Nicht erneut über die
  Vercel-API gelesen.

## A – secure_access_tokens

### Produktionsnachweis der RPC

Read-only PostgREST-Probe gegen `ogopebvpojuvheimzged` mit dem Publishable Key:

- `POST /rest/v1/rpc/rotate_participation_cancellation_token` mit der App-Signatur
  `(p_application_id, p_token_hash, p_expires_at)`
- Antwort: HTTP 401 / SQLSTATE `42501`
  `permission denied for function rotate_participation_cancellation_token`
- Das belegt: die Funktion existiert produktiv; `anon` hat kein EXECUTE.
- Laut Baseline-Migration: EXECUTE nur für `authenticated`; SECURITY DEFINER;
  RBAC `cancellations.manage` oder `applications.decide`; atomar Revoke dann Insert.

### Fix

Commit `43f62f7` lässt den Cookie-Client nur noch
`rotate_participation_cancellation_token` aufrufen. Kein direktes
`.from("secure_access_tokens").update(...)`. Keine neue Migration. Kein Tabellen-GRANT.

- RPC-Fehler → keine Teilnahme-URL → Annahme-Mail wird nicht versendet.
- Erfolgreiche Rotation → Klartext-Token der E-Mail entspricht dem neu gespeicherten Hash.
- Altes aktives Token wird in derselben Funktion revoked.
- Gast-Recovery bleibt auf `revoke_secure_access_token_by_hash` / Service Role.

Der Fix ist in Produktion noch nicht deployed. Bis zum App-Rollout bleibt der
laufende Produktionsfehler bestehen.

## B – Produktionsbestand

Erneute anonyme Zählung am 2026-12-04T18:16:01Z (Publishable Key, RLS):

| Tabelle | Anon/RLS jetzt | SQL laut Auftraggeber | Erster Preflight |
| --- | ---: | ---: | ---: |
| `tournaments` | 25 | 31 | 31 |
| `tournament_matches` | 150 | 249 | 299 |
| `partners` | 5 | 5 | 5 |
| `tournament_partners` | 13 | 14 | 14 |
| `secure_access_tokens` | 401 | 227 | nicht gezählt |

Die Differenz **299 vs. 249** ist weiterhin **nicht belastbar geklärt**. Die anonyme
API liefert weder 299 noch 249 und erklärt die Match-only-Differenz nicht. Ohne
Datenbankpasswort konnte `COUNT(*)` nicht wiederholt werden. Restore-Basis bleibt
die SQL-Zählung des Auftraggebers: **31 / 249 / 5 / 14** sowie **227** Token-Zeilen.

## C – Backup und Restore

### Storage

Vorhandene öffentliche Sicherungen wurden **nicht überschrieben**:

`C:\Users\vince\AppData\Local\VFL-release-7-backup\storage-2026-12-04`

| Bucket | Dateien | Manifest-SHA-256 | Status |
| --- | ---: | --- | --- |
| `avatars` | 5 | `b33b1ff98784d31bbe1d0fb337bfe07f6827d1afa72d0c682de6f4de62adf9cd` | vorhanden |
| `club-logos` | 195 | `c765ccaf9569cb5962ac9987e7de1d8400e205c0dbca3f25b3d6332db383dacf` | vorhanden |
| `inbox-attachments` | 9 laut Auftraggeber | — | **nicht gesichert** |

Private Inbox-Anhänge: Bucket `inbox-attachments` ist privat. Der Publishable Key
listet 0 Objekte. Verfügbare, aber hier nicht nutzbare Wege:

1. Admin-Session mit Inbox-Recht + `createInboxAttachmentDownloadUrlAction`
   (Cookie-Client für RLS, danach Service-Role-Signed-URL).
2. Direkter Storage-API-Zugriff mit `SUPABASE_SERVICE_ROLE_KEY`.

Lokal fehlen Service-Role-Schlüssel und eine autorisierte Admin-Session. Deshalb
wurden die 9 Dateien nicht heruntergeladen und nicht als gesichert markiert.

### Datenbank

Nicht ausgeführt. Es fehlt die produktive DB-URI/Passwort und ein
`SUPABASE_ACCESS_TOKEN`. Zusätzlich: die lokale PostgreSQL-17-Installation liefert
`pg_dump`/`psql` 17.11, aber `initdb` scheitert (`share/postgres.bki` fehlt). Der
disposable CI-/Harness-Cluster für Vertragstests funktioniert; er ersetzt keinen
Produktionsdump.

Sobald eine freigegebene URI nur in der Prozessumgebung vorliegt:

1. `pg_dump -Fc` außerhalb des Git-Repos nach
   `%LOCALAPPDATA%\VFL-release-7-backup\db\`
2. SHA-256 protokollieren
3. In einem neuen, isolierten PostgreSQL-17-Cluster wiederherstellen
4. Gegen 31 / 249 / 5 / 14 / 227 prüfen

Kein Dump, keine Dump-Prüfsumme und kein produktiver Restore werden behauptet.

## Freigabebedingungen

1. Produktiven Dump + isolierten Restore-Nachweis.
2. 9 Inbox-Objekte privilegiert sichern und hashen.
3. Token-Fix nach ausdrücklicher Freigabe in Produktion ausrollen; vorher bleibt
   der Fehler live.
4. Beide Release-7-Migrationen weiter unangewendet lassen, bis Freigabe erfolgt:
   1. `20261202095247_release_7_0_smart_live_sponsors.sql`
   2. `20261203120000_lock_completed_tournament_matches.sql`
5. Danach Schema-/RLS-/Completed-Lock-/Realtime-Smokes, Draft aufheben, mergen,
   Vercel-Produktion ausrollen.

## Nicht ausgeführt

Keine produktive Migration, kein Daten-/Rechte-Schreibzugriff, keine Env-Änderung,
kein Merge, kein Produktionsdeployment, kein Aliaswechsel, kein Datenbank-Restore
und kein Storage-Upload.
