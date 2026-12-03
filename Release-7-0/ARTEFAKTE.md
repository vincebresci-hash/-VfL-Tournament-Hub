# Release 7.0 – Artefaktindex

Stand: 2026-12-03 · Code-HEAD `4f8c261`

Ein einziges GitHub-Actions-Artefaktpaket `release70-e2e-artifacts` (ID
`15742992053`, Lauf [47139291246](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47139291246))
enthält alle Nachweise. Download:
`gh run download 47139291246 --name release70-e2e-artifacts`.

Jede Datei ist ihrem Testszenario zugeordnet.

## Schutz abgeschlossener Turniere (Phase D)

| Datei | Szenario |
|---|---|
| `screenshots/D1-completed-protected.png` | Abgeschlossenes Turnier, Ergebnisseite mit Sperrhinweis |
| `screenshots/D2-protected-result-entry.png` | Geschützte Ergebniseingabe (Felder read-only) |
| `screenshots/D3-protected-schedule-knockout.png` | Geschützte Spielplan-/K.-o.-Planung |
| `screenshots/D4-reopened.png` | Wiedereröffnetes Turnier (Wiedereröffnung wirksam) |
| `screenshots/D5-editable-after-reopen.png` | Bearbeitung nach Wiedereröffnung wieder frei |
| `screenshots/D6-recompleted.png` | Erneut abgeschlossenes Turnier |

Verhaltensnachweis zusätzlich im PG17-Vertrag (86/0, race-sicher) und im
30-Spiele-Browser-E2E (Mutationen nach Abschluss werden abgewiesen).

## Turnierbilder, U16/U17 und Bildauswahl

| Datei | Szenario |
|---|---|
| `screenshots/18-age-selector-u16-u17.png` | Altersklassenauswahl mit U16 und U17 |
| `screenshots/19-desktop-image-picker.png` | Kategorisierte Bildauswahl (Desktop) |
| `screenshots/20-mobile-image-picker.png` | Kategorisierte Bildauswahl (Mobile) |
| `screenshots/21-standard-ksk-image-comparison.png` | Standardbild vs. KSK-Grafik |
| `screenshots/22-create-u16-tournament.png` | U16-Turnier anlegen |
| `screenshots/23-create-u17-tournament.png` | U17-Turnier anlegen |
| `screenshots/24-saved-ksk-tournament-image.png` | Gespeichertes Turnier mit KSK-Bild |
| `screenshots/25-public-overview-new-images.png` | Öffentliche Übersicht mit neuen Grafiken |
| `screenshots/26-existing-standard-image-unchanged.png` | Bestehendes Standardbild unverändert (gespeicherte Altersklasse U17) |

## Turnierbetrieb, PDF und grafischer Baum

| Datei | Szenario |
|---|---|
| `screenshots/full-08-graphical-tournament-bracket.png` | Grafischer Turnierbaum mit qualifizierten Teams |
| `screenshots/full-09-completed-tournament.png` | Abgeschlossenes Turnier |
| `screenshots/full-12-pdf-view.png` | PDF-Preview: Elfmeter `1:1 (4:3 n.E.)` im Spielplan **und** Turnierbaum, Abschlussplatzierungen mit Sieger |
| `pdfs/11-multipage-schedule.pdf` | Tatsächlich exportiertes mehrseitiges Spielplan-PDF des 30-Spiele-Turniers |
| `screenshots/full-13-tournament.pdf` | Tatsächlich exportiertes Turnier-PDF (Ergebnisse, Elfmeter, Platzierungen) |

## Live, QR und Sponsoren

| Datei | Szenario |
|---|---|
| `screenshots/01-desktop-livecenter.png`, `02-mobile-live-page.png` | Live-Center Desktop/Mobile |
| `screenshots/06-team-favorites-*.png`, `07-live-table-*.png` | Favoriten / Live-Tabelle |
| `screenshots/04-sponsor-management.png`, `05-tournament-edit-main-sponsor-partners.png` | Sponsorenverwaltung / Zuordnung |
| `screenshots/14-tournament-no-sponsors.png` | Turnier ohne Sponsoren (keine Leerflächen) |
| `pdfs/10-schedule-main-sponsor-partners.pdf`, `13-schedule-without-sponsors.pdf` | Spielplan-PDF mit/ohne Sponsoren |
| `pdfs/12-a4-qr-poster.pdf`, `13-a3-qr-poster.pdf`, `screenshots/16-qr-download-page.png` | A4/A3-QR-Plakate, QR-Download-Seite |
| `qr-renders/*.png`, `metrics/17-pdf-qr-decode.json`, `metrics/17-pdf-page-counts.json` | Gerenderte PDF-Seiten, QR-Decode, Seitenzahlen |
| `metrics/desktop-chromium-realtime.json`, `mobile-chromium-realtime.json`, `desktop-chromium-polling-fallback.json` | Realtime-/Polling-/Reconnect-Messwerte |

## Regression

| Datei | Szenario |
|---|---|
| `screenshots/full-01-before-start.png` … `full-07-after-final.png` | Vollständiger 30-Spiele-Durchlauf (22 Liga + Auto-Qualifikation + 8 Endrunde inkl. Elfmeter) |
| `playwright-report/`, `test-results/` | Playwright-Bericht und ggf. Fehlertraces |
