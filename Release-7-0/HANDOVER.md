# Release 7.0 – Handover

Stand: 2026-12-04, 20:50 +01:00

## Übergabepunkt

Der technische Release-7-Code-Stand befindet sich auf
`feat/release-7-0-smart-live-qr-sponsors` bei
`58d5087665aeea4cdb1a461bb3db65bdfb8cfbaa` (inkl. Sync von Production Main
Release 6.2.2). Der Branch ist gepusht und CI-grün, aber bewusst nicht nach
`main` gemergt. Produktion läuft Release **6.2.2** (`b23828b`, Deploy
`8295037167`). Die beiden Release-7-Migrationen sind remote noch unangewendet.

PR [#141](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/141) bleibt
Draft bis zur ausdrücklichen Produktionsfreigabe.

## Architektur in Kürze

- Next.js 16.4.6 App Router; die relevanten lokalen Next-16-Guides wurden vor den
  Änderungen berücksichtigt.
- Supabase/PostgreSQL 17 mit RLS/RBAC, atomarer Sponsor-RPC und additiver Migration
  `20261202095247_release_7_0_smart_live_sponsors.sql`.
- Completed-Lock-Trigger
  `20261203120000_lock_completed_tournament_matches.sql` (additiv).
- Eine sichtbare laufende Live-Seite nutzt einen Browserclient, einen gefilterten
  Channel und zwei Tabellenfilter (`tournament_matches`, `tournaments`).
- Realtime-Ereignisse führen zu `router.refresh()`; ausschließlich im Fehlerfall
  läuft ein 45-Sekunden-Fallback.
- Cleanup erfolgt bei Unmount, verstecktem Tab, Offline und Turnierende.
- U16/U17 benötigen keine Schemaänderung; die Bildauswahl wird über eine
  erweiterbare Registry mit stabilen IDs und kategorisierten Assets aufgebaut.
- Poster verwenden exakte A4/A3-Rahmen; das Hilfe-Widget wird auf Posterpfaden
  nicht gemountet und bleibt zusätzlich druckseitig verborgen.
- Annahme-Tokens laufen über `rotate_participation_cancellation_token` (bereits
  produktiv seit 6.2.2).

## Ressourcen / Tarif

Supabase Pro ist aktiv. Realtime-Limits und Verbrauch vor Großevents prüfen.

- https://supabase.com/docs/guides/realtime/limits
- https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages

## Verifikation und Artefakte

Siehe `ABNAHME.md` für frühere Run-IDs und Artefakte. Aktueller Preflight:
`PRODUCTION-PREFLIGHT.md`, `DEPLOYMENT-RUNBOOK.md`, `SECURITY.md`, `STATUS.md`.
CI auf `58d5087` siehe `STATUS.md`.

## Logo-Hinweis

Das originale VfL-Wappen ist enthalten. Getrackte KSK-WebP U7–U17 gehören zum
Release-7-Branch. Lokale untracked `public/KSK U*.png` sind **nicht** Teil des
Releases und dürfen ohne Freigabe nicht committed werden.

## Nicht ausführen ohne neue Freigabe

- Merge von PR #141 nach `main`
- Deployment von Release 7.0
- `supabase db push`, Remote-Migration oder sonstige Produktivmutation
- Restore / neues Supabase-Projekt
- Ersetzen synthetischer Testpartner durch echte Sponsoren ohne freigegebene Assets

## Empfohlener Freigabeablauf

1. Aktuellsten Pro-Backup-COMPLETED-Punkt bestätigen; idealerweise Inbox + Dump.
2. Artefaktpaket / Preview visuell prüfen.
3. Separate Migrations-/Merge-/Deployment-Freigabe erteilen.
4. Reihenfolge laut `DEPLOYMENT-RUNBOOK.md`: Migrationen → DB-Smoke → Merge →
   Deploy → App-Smoke → Logs.
5. App-Rollback-Basis: `b23828b` / Deploy `8295037167` (Release 6.2.2).
