# Release 7.0 – Deployment Runbook

Stand: 2026-12-04, 19:42 +01:00 · kein Restore, keine Migration, kein Deploy
ohne ausdrückliche Freigabe

Dieses Runbook darf erst nach ausdrücklicher Produktionsfreigabe abgearbeitet
werden. Jeder Schritt erhält Zeit, verantwortliche Person und Ergebnis im
Release-Protokoll.

## 0. Empfohlene Reihenfolge (Weg A)

Zwei Wege wurden bewertet:

| Weg | Inhalt | Risiko |
| --- | --- | --- |
| **A** | Zuerst nur Token-Hotfix (`43f62f7`) auf Produktion 6.2.1 ausrollen. Danach separates Release-7-Fenster mit den zwei Migrationen + App. | Geringer: App-only-Fix ohne Schemaänderung; Rollback nur App. |
| B | Token-Fix gemeinsam mit Release 7.0 (Migrationen + Features) in einem Fenster. | Höher: Fehlerbilder von Schema, Live/QR und Token vermischen sich. |

**Empfehlung: Weg A.** Der Token-Fehler ist ein laufender Produktions-P0 und
braucht keine Migration. Release 7 bleibt hinter Backup-/Inbox-Gates und der
ausdrücklichen Freigabe.

### Weg A – Ablauf

1. Backup-Lage bestätigen (Pro-Backups vorhanden; manueller Dump optional aber
   empfohlen vor jeder Schemaänderung).
2. Token-Hotfix isoliert nach `main`/Produktion bringen (nur App, keine
   Release-7-Migration).
3. Smoke: Annahme-Mail / Teilnahme-Link; kein
   `permission denied for table secure_access_tokens`.
4. Späteres Fenster: Release 7 Migrationen → DB-Smoke → Merge/Deploy PR #141 →
   App-Smoke.

### Weg B – nur falls ein einziges Fenster erzwungen wird

1. Pro-Backup-Punkt + manueller Dump/Hashes dokumentieren.
2. Beide Release-7-Migrationen in Reihenfolge.
3. DB-Smoke.
4. Merge/Deploy des Heads, der Token-Fix **und** Release 7 enthält.
5. App-Smoke inkl. Token-Pfad und Live/QR/Sponsors.

## 1. Backup und Restore-Fähigkeit

### Automatische Pro-Backups (Auftraggeber)

- Organisation: vfl-tournament-hub, Tarif Pro, bestehendes Projekt
  `ogopebvpojuvheimzged`.
- 8 physische Datenbank-Backups, Status COMPLETED.
- Neuester Wiederherstellungspunkt: **2026-12-04 04:01:31 UTC**.
- **Kein Restore durchgeführt und kein Restore-Test.** Kein PITR zusätzlich.
- Kein neues Projekt, keine Zurücksetzung der bestehenden Datenbank.

### Manuelle Vorbereitung (dieser Agent)

- Öffentliche Storage-Sicherungen vorhanden und nicht überschrieben:
  `avatars` 5 / `club-logos` 195 unter
  `%LOCALAPPDATA%\VFL-release-7-backup\storage-2026-12-04`.
- `inbox-attachments` (9): ungesichert; braucht Service-Role oder Admin-Inbox.
- Logischer `pg_dump`: nicht ausgeführt (keine produktive URI). `pg_dump`/
  `psql` 17.11 lokal vorhanden; vollständiges `initdb` lokal unvollständig.

```powershell
# URI nur in der Prozessumgebung, nie im Chat oder Commit.
pg_dump --format=custom --no-owner --file $env:LOCALAPPDATA\VFL-release-7-backup\db\release-7-preflight.dump $env:SUPABASE_DB_URL
Get-FileHash -Algorithm SHA256 $env:LOCALAPPDATA\VFL-release-7-backup\db\release-7-preflight.dump
```

Restore nur in eine **neue isolierte** PostgreSQL-17-Datenbank. Nie Produktion.
Vergleichsbasis bis zum nächsten privilegierten Count: 31 / 249 / 5 / 14 / 227.

## 2. Freigabe und Freeze

- Explizite GO-Freigabe dokumentieren (Token-Hotfix und/oder Release 7 getrennt).
- Wartungsfenster, Ansprechpartner und Rollback-Entscheider festlegen.
- Finalen Branch-/PR-HEAD, grüne Checks und Draft-Status kontrollieren.

## 3. Migrationen (nur Release 7, nach Token-Hotfix bei Weg A)

Exakt in dieser Reihenfolge:

1. `20261202095247_release_7_0_smart_live_sponsors.sql`
2. `20261203120000_lock_completed_tournament_matches.sql`

Beide additiv; keine DROP-TABLE- oder DISABLE-RLS-Befehle. Vor Ausführung den
CLI-Plan/Diff prüfen.

## 4. Datenbank-Smoke

- Beide Versionsnummern in der Remote-Migrationstabelle vorhanden.
- Neue Sponsor-/Publish-Spalten, Constraints, Indexe und RPC-Grants vorhanden.
- RLS auf allen relevanten Tabellen weiterhin aktiv.
- Realtime-Publication enthält nur die vorgesehenen Tabellen.
- Completed-Lock: aktives Turnier bearbeitbar; abgeschlossenes Turnier blockiert
  INSERT/UPDATE/DELETE und OLD/NEW-Verschiebungen; Reopen hebt die Sperre auf.

Bei Fehler: keine App-Ausrollung; Rollback-Entscheider entscheidet über Restore
aus dem Pro-Backup-Punkt oder gezielte Korrektur.

## 5. Merge und Deployment

### Token-Hotfix (Weg A, zuerst)

1. Isolierten Hotfix-Pfad freigeben (nicht zwingend der gesamte Draft-PR #141).
2. Produktion auf den Token-Fix-Commit ausrollen.
3. Token-Smoke; bei Fehler App auf **6.2.1 / `3ee4074`** zurück.

### Release 7 (danach oder bei Weg B)

1. PR #141 aus Draft nehmen und finale Checks bestätigen.
2. Nach `main` mergen.
3. Vercel-Produktionsdeployment des Merge-Commits abwarten.
4. Domain und Deployment-ID protokollieren.

## 6. Anwendungs-Smoke

- Öffentlich: `/`, `/turniere`, bestehende Detailseite, `/live/[publicId]`.
- Admin: Login, Sponsorzuordnung, Live-Veröffentlichung, Spielplan/PDF/Poster.
- A4-/A3-QR scannen; Publish-Gate prüfen.
- Realtime + 45-s-Fallback.
- Abgeschlossenes Turnier unveränderlich; Reopen bewusst testen.
- Token: Annahme-Mail erzeugt gültigen `/teilnahme/`-Link; kein
  `permission denied for table secure_access_tokens`.

## 7. Beobachtung

- Vercel-Runtime und Supabase-Logs nach 0 / 15 / 60 Minuten.
- Token- und Recovery-Präfixe gezielt suchen.

## 8. Rollback

| Schicht | Kandidat | Hinweis |
| --- | --- | --- |
| App | Release **6.2.1** Commit `3ee4074bee255dbf7b57cd8b312878ffa70c6727` | Aktuelle Produktion / Security-Hotfix. |
| App – verboten | `0b1cc2c` (Release 6.2 ohne Hotfix) | Nicht zurückrollen. |
| DB | Pro-Backup-Punkt 2026-12-04 04:01:31 UTC oder neuerer COMPLETED-Punkt | Nur nach Freigabe; Restore-Test stand zuvor aus. |
| DB additiv | Migrationen nicht blind rückwärts löschen | Bei Schemafehler Wartung + freigegebener Restore-Plan. |

Nach Rollback dieselben öffentlichen/admin Smokes und Datenprüfungen wiederholen.
