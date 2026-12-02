# Release 7.0 – Status

Stand: 2026-12-02

## Repository

- Branch: `feat/release-7-0-smart-live-qr-sponsors`
- Ausgangs-HEAD: `9de3798b2f63ccbb155df752ff0ac9690d210042`
- Remote-Abgleich zu Beginn: 0 ahead / 0 behind
- Aktueller HEAD: noch unverändert; Release-7-Änderungen liegen geschützt im Arbeitsbaum
- Kein Merge, kein Push, kein Deployment und keine Remote-/Produktionsmigration ausgeführt

## Abgeschlossen

- Phase 0: Git-/Remote-Abgleich und vollständige Architektur-/Sicherheitsbestandsaufnahme
- Phase A: Marktvergleich, Analyse, Architektur und Implementierungsplan
- Additive lokale Migration: Live-Publish-Gate, Sponsorrolle, genau ein Hauptsponsor, Reihenfolge, Ausgabesichtbarkeit, Realtime-Publication und atomare RBAC-RPC
- Dauerhafte Live-ID-Route `/live/[publicId]` mit Publish-/Archiv-Gate
- Gefilterte Realtime-Aktualisierung mit Polling-Fallback, Status, Zeitstempel und manuellem Refresh
- Wiederverwendbare Hauptsponsor-/Partnerkomponenten und erweiterte Adminzuordnung
- Lokale Mehrfachfavoriten, Team-Link, nächstes Spiel, Ergebnisse, Tabellenplatz und tatsächliche K.-o.-Teilnahme
- Bambini/Funino ohne öffentliche Resultate, Tabellen oder K.-o.-Baum
- Lokale QR-Erzeugung, PNG/SVG-Download und A4/A3-Poster
- Spielplan-PDF mit Hauptsponsor, QR und dynamischem Partnerfuß
- Isolierte Release-7-E2E-Suite und GitHub-Workflow vorbereitet

## Tests tatsächlich ausgeführt

- `npx tsc --noEmit`: PASS
- `npm run lint`: PASS mit einer vorbestehenden Warnung in `src/lib/auth/actions.ts`
- `npm run build`: PASS (Next.js 16.3.1)
- 23 Node-Testskripte / 186 Tests: PASS
- `npm run test:release7`: 3/3 PASS, inklusive tatsächlichem PNG-QR-Decode auf die exakte stabile URL
- `git diff --check`: PASS (nur CRLF-Hinweise)
- Lokale PG17-/Browser-E2E noch nicht ausgeführt: Docker Desktop/Engine ist gestoppt. Der isolierte CI-Workflow ist vorbereitet, aber wegen des Sicherheitsstopps noch nicht gepusht.

## Sicherheitsfreigabe

`npm audit --omit=dev` meldet 2026-12-02 für den übernommenen Produktionsstack:

- kritisch: `next@16.3.1`, mehrere RCE-Advisories; npm nennt `next@16.4.6` als nicht-major Fix
- hoch: transitive `sharp`-Befunde
- moderat: `mailparser`/`nodemailer`, `sanitize-html`, `ip-address`

Der kritische Befund wurde gemäß Projektvorgabe zunächst gestoppt und gemeldet. Am 2026-12-02 wurde die ausdrückliche Freigabe für kompatible Sicherheitsupdates, einen lokalen Sicherungscommit sowie den späteren Push auf den bestehenden Release-7-Entwicklungsbranch erteilt. `main`, Produktionsdeployment und produktive Datenbank bleiben gesperrt.

## Datenbank

- Neue lokale Migration: `20261202095247_release_7_0_smart_live_sponsors.sql`
- Nicht lokal gegen Supabase ausgeführt, nicht remote angewendet
- Bestehende produktive Daten, Sponsoren, Logos und Turniere unverändert

## Aktueller nächster Schritt

Geprüften Arbeitsstand lokal sichern, anschließend Sicherheitsupgrade mindestens auf `next@16.4.6` samt passendem `eslint-config-next` und gezielte Updates für Mail/Sanitization/Bildverarbeitung/Netzwerkparser durchführen. Danach vollständige lokale Regression sowie isolierte PG17-/Chromium-CI ausführen und echte Artefakte/Run-IDs in `ABNAHME.md` dokumentieren.
