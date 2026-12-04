# Release 7.0 – Deployment Runbook

Stand: 2026-12-04 · noch nicht ausgeführt

Dieses Runbook darf erst nach ausdrücklicher Produktionsfreigabe abgearbeitet
werden. Jeder Schritt erhält Zeit, verantwortliche Person und Ergebnis im
Release-Protokoll.

## 1. Backup und Restore-Fähigkeit

1. Logischen Dump der produktiven Datenbank mit einem freigegebenen,
   authentifizierten Supabase-CLI- oder `pg_dump`-Zugang erstellen.
2. Dump-Checksumme und sicheren Ablageort protokollieren.
3. Dump in einer isolierten PostgreSQL-17-Datenbank wiederherstellen und
   Tabellenzahlen sowie zentrale Constraints prüfen.
4. Storage-Objekte separat inventarisieren/sichern; ein DB-Dump enthält sie nicht.

Beispiel nach Prüfung der lokal installierten CLI-Version und `--help`:

```powershell
supabase db dump --linked --file release-7-preflight.sql
Get-FileHash -Algorithm SHA256 release-7-preflight.sql
```

Keine Fortsetzung ohne erfolgreichen Restore-Nachweis.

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
- Den bekannten `secure_access_tokens`-Fehler gezielt erneut kontrollieren.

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
