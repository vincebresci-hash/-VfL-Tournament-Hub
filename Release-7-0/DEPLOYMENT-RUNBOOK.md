# Release 7.0 – Deployment Runbook

Stand: 2026-12-04, 19:16 +01:00 · Datenbank-Backup und Restore nicht ausgeführt;
Token-Fix-HEAD `43f62f7` CI-grün, noch nicht produktiv deployed

Dieses Runbook darf erst nach ausdrücklicher Produktionsfreigabe abgearbeitet
werden. Jeder Schritt erhält Zeit, verantwortliche Person und Ergebnis im
Release-Protokoll.

## 1. Backup und Restore-Fähigkeit

Stand dieser Vorbereitung:

- `pg_dump` / `psql` / `initdb`: PostgreSQL 17.11.
- Supabase-CLI ist nicht installiert und nicht angemeldet. Das Beispiel unten ist
  deshalb noch nicht gelaufen.
- Es gibt keine produktive Datenbank-URI und kein Datenbankpasswort in der
  lokalen Umgebung. Dump, SHA-256 und Restore haben nicht stattgefunden.
- Der laufende Windows-Dienst `postgresql-x64-18` ist kein isoliertes
  PostgreSQL-17-Ziel und darf nicht als Restore-Ziel verwendet werden.
- Öffentliche Storage-Objekte sind gesichert und erneut gehasht:
  `avatars` 5 Dateien, Manifest
  `b33b1ff98784d31bbe1d0fb337bfe07f6827d1afa72d0c682de6f4de62adf9cd`;
  `club-logos` 195 Dateien, Manifest
  `c765ccaf9569cb5962ac9987e7de1d8400e205c0dbca3f25b3d6332db383dacf`.
  Ablage: `C:\Users\vince\AppData\Local\VFL-release-7-backup\storage-2026-12-04`.
- `inbox-attachments` (9 Objekte) fehlt. Der Bucket ist privat. Mögliche
  autorisierte Wege: (1) Admin-Inbox-Session plus
  `createInboxAttachmentDownloadUrlAction` (Signed URL über Service Role),
  (2) direkter Storage-Zugriff mit `SUPABASE_SERVICE_ROLE_KEY`. Beides fehlt
  lokal; nichts wurde heruntergeladen.
- Lokales `initdb` der installierten PostgreSQL-17-Tools scheitert derzeit
  (`share/postgres.bki` fehlt). `pg_dump`/`psql` 17.11 sind vorhanden. Für den
  Restore-Lab-Cluster ist eine vollständige PostgreSQL-17-Serverinstallation
  oder der bekannte disposable Harness nötig.

Vor der Freigabe noch erforderlich:

1. Logischen Dump mit einem freigegebenen Zugang erzeugen. Passwort und URI
   nicht in das Protokoll, die Shell-History oder den Commit schreiben.
2. Dump außerhalb des Git-Repositories ablegen und SHA-256 protokollieren.
3. In einem neuen Cluster aus den PostgreSQL-17.11-Binaries (`initdb` auf ein
   leeres Datenverzeichnis) wiederherstellen. Nicht in Produktion und nicht in
   die laufende PostgreSQL-18-Instanz.
4. Gegen die SQL-Basis prüfen: 31 Turniere, 249 Matches, 5 Partner,
   14 Partnerzuordnungen, 227 `secure_access_tokens`. Zusätzlich Constraints
   und die Fremdschlüssel von Matches, Bewerbungen und Partnerzuordnungen.
5. `auth`, Rollen und Extensions beim Restore gesondert prüfen. Ein Dump von
   `public` enthält die Storage-Dateien nicht. Die 9 Inbox-Objekte separat sichern.

```powershell
pg_dump --version
supabase --version
# URI nur in der Prozessumgebung, nie im Kommandozeilen-Protokoll.
pg_dump --format=custom --no-owner --file $env:LOCALAPPDATA\VFL-release-7-backup\db\release-7-preflight.dump $env:SUPABASE_DB_URL
Get-FileHash -Algorithm SHA256 $env:LOCALAPPDATA\VFL-release-7-backup\db\release-7-preflight.dump
```

Keine Fortsetzung ohne erfolgreichen Restore-Nachweis. Die Zahl 299 aus dem
ersten Preflight ist nicht die Restore-Basis.

## 2. Freigabe und Freeze

- Explizite GO-Freigabe dokumentieren.
- Wartungsfenster, Ansprechpartner und Rollback-Entscheider festlegen.
- Finalen Branch-/PR-HEAD, grüne Checks und Draft-Status kontrollieren.

## 3. Migrationen

Exakt in dieser Reihenfolge auf Produktion anwenden:

1. `20261202095247_release_7_0_smart_live_sponsors.sql`
2. `20261203120000_lock_completed_tournament_matches.sql`

Vor Ausführung den von der verwendeten CLI erzeugten Plan/Diff prüfen. Keine
anderen lokalen Migrationen oder manuellen SQL-Änderungen einschließen.

## 4. Datenbank-Smoke

- Beide Versionsnummern in der Remote-Migrationstabelle vorhanden.
- Neue Sponsor-/Publish-Spalten, Constraints, Indexe und RPC-Grants vorhanden.
- RLS auf allen relevanten Tabellen weiterhin aktiv.
- Realtime-Publication enthält nur die vorgesehenen Tabellen.
- Completed-Lock: aktives Turnier bearbeitbar; abgeschlossenes Turnier blockiert
  INSERT/UPDATE/DELETE und OLD/NEW-Verschiebungen; Reopen hebt die Sperre auf.

Bei Fehler: keine App-Ausrollung, Fehlerzustand dokumentieren und Restore oder
gezielte, vorab geprüfte Korrektur durch den Rollback-Entscheider freigeben lassen.

## 5. Merge und Deployment

Erst nach bestandenem DB-Smoke:

1. PR #141 aus Draft nehmen und die finalen Checks erneut bestätigen.
2. PR nach `main` mergen.
3. Vercel-Produktionsdeployment des exakten Merge-Commits abwarten.
4. Domain und Deployment-ID protokollieren.

## 6. Anwendungs-Smoke

- Öffentlich: `/`, `/turniere`, bestehende Detailseite, `/live/[publicId]`.
- Admin: Login, Sponsorzuordnung, Live-Veröffentlichung, Spielplan/PDF/Poster.
- A4- und A3-QR tatsächlich scannen; Ziel-URL und Publish-Gate prüfen.
- Realtime-Ergebnisupdate auf Desktop/Mobil, Reconnect und 45-s-Fallback prüfen.
- Abgeschlossenes Turnier in UI und DB unveränderlich; Reopen bewusst testen.

## 7. Beobachtung

- Vercel-Runtime-Errors und Supabase-Logs unmittelbar sowie nach 15 und 60
  Minuten prüfen.
- Realtime-Verbindungen/-Nachrichten und Datenbankressourcen beobachten.
- Den `secure_access_tokens`-Fehler gezielt erneut kontrollieren. Branch-HEAD
  `43f62f7` verwendet `rotate_participation_cancellation_token`. Solange
  Vercel-Produktion noch auf `3ee4074` steht, bleibt der Fehler live. Nach
  freigegebenem App-Rollout darf `revoke participation token failed` /
  `permission denied for table secure_access_tokens` nicht mehr auftreten.
  Gast-Recovery bleibt `revoke_secure_access_token_by_hash` über die Service Role.

## 8. Rollback-Kriterien

Rollback bei Datenverlust/-inkonsistenz, unerwarteter RLS-/RBAC-Freigabe,
nicht funktionierendem Login/Admin, falschen QR-Zielen, dauerhaft fehlerhaftem
Realtime oder erhöhter Runtime-Fehlerrate.

- App: auf den bestätigten READY-Kandidaten
  `dpl_CRgv7wis7kvzwdQTgnwQT5eDP5hi` zurückrollen.
- DB: additive Migrationen nicht blind rückwärts löschen. Bei Daten-/Schemafehler
  Wartungsmodus beibehalten und den verifizierten Dump nach freigegebenem
  Restore-Plan wiederherstellen.
- Nach Rollback dieselben öffentlichen/admin Smokes und Datenprüfungen wiederholen.
