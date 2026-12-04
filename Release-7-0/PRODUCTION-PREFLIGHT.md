# Release 7.0 – Production Preflight

Stand: 2026-12-04 · ausschließlich read-only

## Entscheidung

- Technischer Release Candidate: **GO**.
- Produktionsmigration, Merge und Deployment: **NO-GO** bis alle Pflichtpunkte
  im Abschnitt „Freigabebedingungen“ erfüllt sind.

## GitHub und CI

- Branch `feat/release-7-0-smart-live-qr-sponsors`, Code-HEAD `66a8992`.
- PR #141 ist offen, mergeable und weiterhin Draft.
- Quality/Node/Build/PG17, Inbox-SQL, Browser-E2E, 30-Spiel-Komplettlauf,
  Realtime, Polling-Fallback, PDF und QR sind grün.
- PG17: 91/0, darunter drei echte Zwei-Sitzungs-Race-Fälle mit Lock-Wait und
  committed Datenprüfung.

## Supabase-Produktion

- Projekt: `ogopebvpojuvheimzged`, Status `ACTIVE_HEALTHY`, Region
  `eu-central-1`, Free-Tarif.
- PostgreSQL 17.6; `default_transaction_isolation = read committed`.
- Letzte Remote-Migration: `20261201120000_champions_league_knockout_plan_rpc`.
- Genau zwei lokale Migrationen stehen aus:
  1. `20261202095247_release_7_0_smart_live_sponsors.sql`
  2. `20261203120000_lock_completed_tournament_matches.sql`
- Die Release-7-Spalten, der Completed-Lock-Trigger und die Realtime-Mitgliedschaft
  sind erwartungsgemäß noch nicht produktiv vorhanden.
- Schema-Präfixe, Enum-Werte, RBAC-Helfer, IDs und Eindeutigkeitsvoraussetzungen
  sind vorhanden; keine doppelten Sponsorzuordnungen gefunden.
- Relevante Tabellen haben RLS. Storage-Buckets und erwartete Public-/Write-
  Policies sind vorhanden. Keine Daten oder Konfigurationen wurden geändert.
- Bestandsgröße zum Prüfzeitpunkt: 31 Turniere, 299 Matches, 5 Partner,
  14 Partnerzuordnungen.

## Vercel-Produktion

- Projekt `vf-l-tournament-hub`, Framework Next.js, Node 24.x.
- Aktuelle Produktion READY auf Commit `3ee4074` (Release 6.2.1), kanonische
  Domain `https://vf-l-tournament-hub.vercel.app`.
- Release-7-Preview READY exakt auf `66a8992`.
- Erforderliche Supabase-, Site-, Resend- und Inbox-Variablenschlüssel sind in
  den vorgesehenen Targets vorhanden; Werte wurden nicht dokumentiert.
- Read-only-Smoke: `/`, `/turniere`, `/admin/login`, `/live` und
  `/turniere/quali-turnier-zum-nlz-cup` jeweils HTTP 200.
- Rollback-Kandidat: Deployment `dpl_CRgv7wis7kvzwdQTgnwQT5eDP5hi`, Commit
  `0b1cc2c43032511f759d00ad72b6aa6fa2b0fc0f`, READY.

## Freigabebedingungen

1. Manuellen logischen Datenbank-Dump erzeugen, sicher ablegen und in einer
   isolierten Datenbank erfolgreich wiederherstellen; Storage-Objekte separat
   sichern/verifizieren.
2. Den bestehenden `secure_access_tokens`-Produktionsfehler bewerten und
   entweder beheben oder ausdrücklich als akzeptiertes Restrisiko protokollieren.
3. Verantwortliche Person erteilt eine ausdrückliche Produktionsfreigabe.
4. Migrationen exakt in der dokumentierten Reihenfolge ausführen und danach
   Schema-, RLS-/RBAC-, Completed-Lock- und Realtime-Smokes bestehen.
5. Erst danach PR aus Draft nehmen, mergen und Vercel-Produktion ausrollen.

## Nicht ausgeführt

Keine produktive Migration, kein Daten-/Storage-/Realtime-/Env-Eingriff, kein
Merge, kein Deployment, keine Aliasänderung und kein Restore.

Quelle zur Backup-Einschränkung:
[Supabase Database Backups](https://supabase.com/docs/guides/platform/backups).
