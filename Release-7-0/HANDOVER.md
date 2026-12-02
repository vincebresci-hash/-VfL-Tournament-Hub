# Release 7.0 – Übergabe und Bestandsaufnahme

Stand: 2026-12-02

## Git-Stand

- Branch: `feat/release-7-0-smart-live-qr-sponsors`
- Ausgangs-HEAD: `9de3798b2f63ccbb155df752ff0ac9690d210042`
- Remote-Abgleich: `git fetch --prune origin`, danach `HEAD...origin/feat/release-7-0-smart-live-qr-sponsors = 0/0`
- Arbeitsbaum vor Beginn: sauber
- `main`/`origin/main`: `0b1cc2c43032511f759d00ad72b6aa6fa2b0fc0f`
- Keine späteren fremden Release-7.0-Commits gefunden.

## Übernommene Architektur

- Next.js 16.3.1 App Router, React 19.2.8, TypeScript, Tailwind 4.
- Supabase/PostgreSQL 17 mit RLS, RBAC und isolierten CI-Vertragstests.
- Öffentliche Turnierseite `/turniere/[slug]` und tagesbezogene Sammel-Liveseite `/live` existieren bereits.
- Spielplan, Tabellen, Qualifikation, K.-o.-Baum, Turnier-Lifecycle und PDF verwenden seit 6.2 weitgehend gemeinsame, UI-unabhängige Kerne.
- Dauerhafte Turnier-UUIDs sind vorhanden. Slugs können fachlich vom Namen abhängen und werden daher nicht als neuer Live-Identifier verwendet.
- Zentraler Partnerbestand ist bereits vorhanden: `partners`, Bucket `partner-logos`, Adminverwaltung, öffentliche Logos und `tournament_partners` mit atomarer Replace-Set-RPC.
- Logo-Upload akzeptiert PNG/JPEG/WebP bis 2 MiB. SVG ist derzeit bewusst nicht freigegeben; das bleibt die sichere Voreinstellung.
- Die bestehende Turnier-Partner-Zuordnung kennt noch keine Rolle, lokale Reihenfolge oder Ausgabesichtbarkeit.
- Der vorhandene `/live`-Refresh verwendet Navigation-Refresh/Polling. Eine turnierspezifische Realtime-Subscription fehlt.
- `qrcode` ist bereits als lokale Abhängigkeit vorhanden; kein externer QR-Dienst ist nötig.

## Sicherheitsbefund

- Bestehende öffentliche Turniere werden über `archived_at IS NULL` freigegeben; `tournaments.status` ist ein Marketingstatus und kein Draft/Publish-Gate.
- Release 7.0 benötigt deshalb ein separates additives Live-Publish-Gate. Bestehende öffentliche URLs und deren Semantik dürfen nicht still verändert werden.
- Anonyme Live-Abfragen dürfen nur explizit freigegebene Turniere und deren freigegebene Sponsorzuordnungen sehen.
- Bestehende `SECURITY DEFINER`-RPCs sind explizit widerrufen/gewährt und prüfen RBAC. Die erweiterte Zuordnungs-RPC muss dieses Muster beibehalten.
- Keine Migration wurde auf das Produktionsprojekt angewendet. `.temp/project-ref` ist nur Bestandskonfiguration und keine Testfreigabe.

## Relevante Nachweise aus 6.2

- Vollständiger 30-Spiele-UI-Durchlauf, Champions-League-Modus und PDF wurden in CI-Run `46844747336` abgenommen.
- PG17-Vertragstests: 65/65.
- Die übergebenen Runtime-Logs wurden nicht vollständig geprüft; nur HTTP-Smoke-Tests waren bestätigt.

## Fortsetzungspunkt

Release 7.0 beginnt auf dieser Basis additiv: Live-Publish-Gate und stabile ID-Route, Erweiterung der vorhandenen Partnerzuordnung, gemeinsame Sponsor-ViewModels, QR/Poster/PDF, lokale Favoriten und gezielte Live-Aktualisierung. Produktion, `main`, produktive Daten und produktive Umgebungsvariablen bleiben unangetastet.
