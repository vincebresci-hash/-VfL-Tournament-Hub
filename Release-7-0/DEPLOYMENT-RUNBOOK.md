# Release 7.0 – Deployment Runbook

Stand: 2026-12-04, 21:40 +01:00 · kein Restore, keine Migration, kein Deploy
ohne ausdrückliche Freigabe

Dieses Runbook darf erst nach ausdrücklicher Produktionsfreigabe abgearbeitet
werden. Jeder Schritt erhält Zeit, verantwortliche Person und Ergebnis im
Release-Protokoll.

## 0. Ausgangslage nach Weg A

**Weg A ist abgeschlossen:** Release **6.2.2** (Token-Hotfix) läuft produktiv.

| Stand | SHA / ID |
| --- | --- |
| Produktiver Main | `b23828b955174ecf1f2d342ac52863777756bfd3` |
| Production Deploy | `8295037167` |
| Release-7-HEAD | `58d5087665aeea4cdb1a461bb3db65bdfb8cfbaa` |
| PR #141 | OPEN / Draft / MERGEABLE |

Dieses Runbook beschreibt **nur noch das Release-7.0-Fenster** (Migrationen +
App). Kein erneuter Token-Hotfix nötig.

### Schema-Kompatibilität während des Fensters

1. Beide Release-7-Migrationen sind additiv.
2. Die laufende App 6.2.2 bleibt nach den Migrationen lauffähig (keine Abhängigkeit
   von `live_published_at` / neuen Sponsor-Spalten; Completed-Lock blockiert nur
   ohnehin verbotene Writes).
3. Die Release-7-App darf erst **nach** beiden Migrationen ausgerollt werden.

## 1. Geplante Produktionsreihenfolge

1. Aktuellen Supabase-Pro-Backup-Stand bestätigen (COMPLETED; neuer als oder
   gleich dem dokumentierten Punkt **2026-12-04 04:01:31 UTC**).
2. Ausdrückliche Release-7-Produktionsfreigabe abwarten.
3. Migration `20261202095247_release_7_0_smart_live_sponsors.sql`.
4. Migration `20261203120000_lock_completed_tournament_matches.sql`.
5. Datenbank-Smoke und Sicherheitsprüfung (siehe §4).
6. PR #141 aus Draft nehmen und nach `main` mergen.
7. Vercel-Produktionsdeployment des Merge-Commits verifizieren.
8. Produktive Endabnahme (siehe §6).
9. Logs und Fehlerentwicklung kontrollieren (0 / 15 / 60 Minuten).

Optional vor Schritt 3 (empfohlen, wenn Zugang vorhanden): manueller `pg_dump`
+ SHA-256 und Sicherung der 9 `inbox-attachments`.

## 2. Backup und Restore-Fähigkeit

### Automatische Pro-Backups (Auftraggeber)

- Organisation: vfl-tournament-hub, Tarif Pro, bestehendes Projekt
  `ogopebvpojuvheimzged`.
- 8 physische Datenbank-Backups, Status COMPLETED.
- Neuester Wiederherstellungspunkt (Dashboard bestätigt): **2026-12-04 04:01:31 UTC**.
- **Kein Restore durchgeführt und kein Restore-Test.** Kein PITR zusätzlich.
- Kein neues Projekt, keine Zurücksetzung der bestehenden Datenbank.

### Manuelle Vorbereitung

- Öffentliche Storage-Sicherungen vorhanden und nicht überschrieben:
  `avatars` 5 / `club-logos` 195 unter
  `%LOCALAPPDATA%\VFL-release-7-backup\storage-2026-12-04`.
  Manifest-SHA-256 verifiziert am 2026-12-04:
  - avatars `_manifest.json`:
    `b33b1ff98784d31bbe1d0fb337bfe07f6827d1afa72d0c682de6f4de62adf9cd`
  - club-logos `_manifest.json`:
    `c765ccaf9569cb5962ac9987e7de1d8400e205c0dbca3f25b3d6332db383dacf`
- `inbox-attachments` (9): lokal gesichert unter
  `%LOCALAPPDATA%\VFL-release-7-backup\storage-2026-12-04\inbox-attachments`
  (Manifest-SHA-256
  `c917ae4b1b14d5fa90590fe5ea9e7b48b100ac2f5d012be0af14e56257eff632`).
- Logischer `supabase db dump`: **nicht ausgeführt** (CLI braucht Docker Desktop;
  Daemon fehlt). Abfederung: 8 Pro-Backups. `pg_dump`/`psql` 17.11 lokal vorhanden.

```powershell
# URI nur in der Prozessumgebung, nie im Chat oder Commit.
pg_dump --format=custom --no-owner --file $env:LOCALAPPDATA\VFL-release-7-backup\db\release-7-preflight.dump $env:SUPABASE_DB_URL
Get-FileHash -Algorithm SHA256 $env:LOCALAPPDATA\VFL-release-7-backup\db\release-7-preflight.dump
```

Restore nur in eine **neue isolierte** PostgreSQL-17-Datenbank. Nie Produktion.
Vergleichsbasis (privilegiert 2026-12-04): 31 / 249 / 289 Apps / 5 / 14 / 227.

## 3. Freigabe und Freeze

- Explizite GO-Freigabe für Release 7.0 dokumentieren.
- Wartungsfenster, Ansprechpartner und Rollback-Entscheider festlegen.
- Finalen Branch-/PR-HEAD (`eda5985` oder neuer Docs-Commit), grüne Checks und
  Draft→Ready kontrollieren.

## 4. Migrationen

Exakt in dieser Reihenfolge:

1. `20261202095247_release_7_0_smart_live_sponsors.sql`
2. `20261203120000_lock_completed_tournament_matches.sql`

Beide additiv; keine DROP-TABLE- oder DISABLE-RLS-Befehle. Vor Ausführung den
CLI-Plan/Diff prüfen.

## 5. Datenbank-Smoke

- Beide Versionsnummern in der Remote-Migrationstabelle vorhanden.
- Neue Sponsor-/Publish-Spalten, Constraints, Indexe und RPC-Grants vorhanden.
- RLS auf allen relevanten Tabellen weiterhin aktiv.
- Realtime-Publication enthält nur die vorgesehenen Tabellen.
- Completed-Lock: aktives Turnier bearbeitbar; abgeschlossenes Turnier blockiert
  INSERT/UPDATE/DELETE und OLD/NEW-Verschiebungen; Reopen hebt die Sperre auf.
- Token-RPC weiterhin nur für `authenticated` mit RBAC; keine neuen Tabellen-GRANTs.

Bei Fehler: keine App-Ausrollung; Rollback-Entscheider entscheidet über Restore
aus dem Pro-Backup-Punkt oder gezielte Korrektur.

## 6. Merge und Deployment

1. PR #141 aus Draft nehmen und finale Checks bestätigen.
2. Nach `main` mergen.
3. Vercel-Produktionsdeployment des Merge-Commits abwarten.
4. Domain und Deployment-ID protokollieren.

## 7. Anwendungs-Smoke

- Öffentlich: `/`, `/turniere`, bestehende Detailseite, `/live/[publicId]`.
- Admin: Login, Sponsorzuordnung, Live-Veröffentlichung, Spielplan/PDF/Poster.
- A4-/A3-QR scannen; Publish-Gate prüfen.
- Realtime + 45-s-Fallback.
- Abgeschlossenes Turnier unveränderlich; Reopen bewusst testen.
- Token: Annahme-Mail erzeugt gültigen `/teilnahme/`-Link; kein
  `permission denied for table secure_access_tokens`.

## 8. Beobachtung

- Vercel-Runtime und Supabase-Logs nach 0 / 15 / 60 Minuten.
- Token- und Recovery-Präfixe gezielt suchen.

## 9. Rollback

| Schicht | Kandidat | Hinweis |
| --- | --- | --- |
| App | Release **6.2.2** Commit `b23828b955174ecf1f2d342ac52863777756bfd3` (Deploy `8295037167`) | Verbindliche Rollback-Basis inkl. Token-Hotfix. |
| App – nicht regulär | `3ee4074` (6.2.1) / `0b1cc2c` (6.2 ohne Hotfix) | Nur in Ausnahmefällen und bewusst; Token-Fix ginge verloren. |
| DB | Pro-Backup-Punkt (Dashboard: aktueller COMPLETED; dokumentiert 2026-12-04 04:01:31 UTC) | Nur nach Freigabe; Restore-Test stand zuvor aus. |
| DB additiv | Migrationen nicht blind rückwärts löschen | Bei Schemafehler Wartung + freigegebener Restore-Plan. |

Nach Rollback dieselben öffentlichen/admin Smokes und Datenprüfungen wiederholen.
