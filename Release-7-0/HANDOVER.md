# Release 7.0 – Handover

Stand: 2026-12-04

## Übergabepunkt

Der technische Release-7-Code-Stand befindet sich auf
`feat/release-7-0-smart-live-qr-sponsors` bei `66a8992`. Der Branch ist gepusht,
aber bewusst nicht nach `main` gemergt. Produktion und produktive Supabase-Daten
wurden für Release 7 nicht verändert. Die Arbeit wurde von Codex an diesem Stand
übernommen und ohne Neuentwicklung bereits erledigter Funktionen finalisiert.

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
- U16/U17 benötigen keine Schemaänderung; die Bildauswahl wird über eine
  erweiterbare Registry mit stabilen IDs und kategorisierten Assets aufgebaut.
- Poster verwenden exakte A4/A3-Rahmen; das Hilfe-Widget wird auf Posterpfaden
  nicht gemountet und bleibt zusätzlich druckseitig verborgen.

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
waren in der isolierten Umgebung nicht vorhanden; der Test-Hauptsponsor ist daher
klar synthetisch benannt und verwendet ein synthetisches geometrisches Logo. Die
elf gelieferten KSK-Rastergrafiken U7–U17 (Refresh-Commit `685c8ff`) wurden
unverzerrt übernommen; sie nutzen das echte Kreissparkassen-Logo, kein
eigenständiges VfL-Wappen als Marke. Die U17-Grafik trägt die akzeptierte
Beschriftung „U16/U17“. Standardbilder U7–U15 bytegenau unverändert.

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

Der verbindliche Ablauf, die zwei Migrationen und die Rollback-ID stehen in
`DEPLOYMENT-RUNBOOK.md`; der read-only Istzustand in `PRODUCTION-PREFLIGHT.md`.
