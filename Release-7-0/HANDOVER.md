# Release 7.0 – Handover

Stand: 2026-12-02

## Übergabepunkt

Der technische Release-7-Stand befindet sich auf
`feat/release-7-0-smart-live-qr-sponsors` bei `4a9934c`. Der Branch ist gepusht,
aber bewusst nicht nach `main` gemergt. Produktion und produktive Supabase-Daten
wurden für Release 7 nicht verändert.

## Architektur in Kürze

- Next.js 16.4.6 App Router; die relevanten lokalen Next-16-Guides wurden vor den
  Änderungen berücksichtigt.
- Supabase/PostgreSQL 17 mit RLS/RBAC, atomarer Sponsor-RPC und additiver Migration
  `20261202095247_release_7_0_smart_live_sponsors.sql`.
- Eine sichtbare laufende Live-Seite nutzt einen Browserclient, einen gefilterten
  Channel und zwei Tabellenfilter (`tournament_matches`, `tournaments`).
- Realtime-Ereignisse führen zu `router.refresh()`; ausschließlich im Fehlerfall
  läuft ein 45-Sekunden-Fallback.
- Cleanup erfolgt bei Unmount, verstecktem Tab, Offline und Turnierende.

## Ressourcen / Free-Tarif

Supabase dokumentiert aktuell 200 gleichzeitige Realtime-Verbindungen, 100
Nachrichten pro Sekunde und 2 Mio. Nachrichten pro Monat im Free-Tarif. Eine
Änderung zählt pro empfangendem Client. Das Design vermeidet Presence/Broadcast,
Server-Dauersubscriptions und Parallel-Polling.

Für typische Vereins-Turniere ist das konservativ geeignet. Vor Veranstaltungen
mit annähernd 200 gleichzeitigen Zuschauern müssen die Supabase-Realtime-Reports
geprüft und gegebenenfalls ein Upgrade geplant werden.

- https://supabase.com/docs/guides/realtime/limits
- https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages

## Verifikation und Artefakte

Siehe `ABNAHME.md` für Run-IDs, Messwerte, vollständige Pfadliste und den direkten
Artefaktlink. `SECURITY.md` dokumentiert RLS/RBAC, Dependency-Status und PR #140.

## Logo-Hinweis

Das originale VfL-Wappen ist enthalten. Originale Produktions-Sponsorenlogos
waren in der isolierten Umgebung nicht vorhanden; die Testpartner sind daher klar
synthetisch benannt und nutzen keine erfundenen Markenlogos.

## Nicht ausführen ohne neue Freigabe

- Merge nach `main`
- Deployment von Release 7.0
- `supabase db push`, Remote-Migration oder sonstige Produktivmutation
- Ersetzen synthetischer Testpartner durch echte Sponsoren ohne freigegebene Assets

## Empfohlener Freigabeablauf

1. Artefaktpaket vollständig visuell prüfen.
2. Echte freigegebene Sponsorenlogos bereitstellen und in einer isolierten
   Vorschau ersetzen, falls gewünscht.
3. Separate Merge-/Deployment-/Migrationsfreigabe erteilen.
4. Vor Migration Backup/Restore-Punkt und nach Migration RLS-/Realtime-Smoke-Test.
