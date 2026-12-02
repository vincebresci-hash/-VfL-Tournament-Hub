# Release 7.0 – Technische Abnahme

Stand: 2026-12-03

## Freigabestatus

**Technische Abnahme: abgeschlossen. Visuelle Freigabe durch den Auftraggeber: offen.**

Release 7.0 wurde nicht nach `main` gemergt, nicht deployt und nicht auf die
Produktionsdatenbank migriert. Der Stand liegt ausschließlich auf
`feat/release-7-0-smart-live-qr-sponsors`.

## Finale Referenzen

- Finaler technischer Code-HEAD (vor dem Dokumentationscommit): `7883956`
  (test(release-7): await tournament gallery images)
- Letzte Korrektur A – QR-Download-Layout: `7ab269d`
- Letzte Korrektur B – Galeriebilder vollständig geladen: `7883956`
- U16/U17 und erweiterbare Turnierbilder: `103fa47`
- Poster-/Sponsor-/stabile-QR-Korrektur: `49bfec8`
- Aktualisierter Poster-Printvertrag: `38b7e5b`
- Vollständige Artefakte 13/16/17 und Seitenzahlprüfung: `4e43619`
- Realtime-/Fallback-/Artefaktbasis: `aa31a7d`
- PDF-QR- und Hauptsponsor-Layoutkorrektur: `16fb471`
- Reconnect-Nachweis per erneutem Channel-Join: `2b8a4a7`
- A4-/A3-Druckrahmenkorrektur: `4a9934c`
- Finaler Quality-/PG17-Lauf am HEAD `7883956` (push): [GitHub Actions 46993858908](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46993858908) — success
- Finaler Realtime-/Browser-/Artefaktlauf am HEAD `7883956` (push): [GitHub Actions 46993858830](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46993858830) — success
- Inbox-SQL-Integration (PR #141, HEAD `7883956`): [GitHub Actions 46993865532](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46993865532) — success
- Die früheren Läufe 46992027532/46992027409 (Commit `4e43619`) sind historisch
  und wurden durch die Läufe am finalen HEAD `7883956` ersetzt. Sie sind keine
  Abnahme des neuesten HEAD.

## Finale Commitfolge

| Commit | Inhalt |
|---|---|
| `cdde8e0` | PG17-Vertrag für Sponsor-RPC und Schema |
| `2bd33ac` | zuvor unverdrahtete Test-Suiten ins Gate aufgenommen |
| `8edb999` | New-Tab-/PDF-Header-E2E-Korrektur |
| `ecd2936` | Favoriten-E2E über `aria-pressed` |
| `904f8b5` | deterministischer QR-Selektor und ehrliche Transportprüfung |
| `c1b84d6` | Realtime nach Migration und sichtbare Score-Prüfung |
| `ee57b88` | DOM-basierter Auto-Update-Nachweis |
| `aa31a7d` | Realtime, Fallback und visuelle Abnahmebasis |
| `16fb471` | PDF-QR und Hauptsponsor-Header im Drucklayout |
| `9dcf3c4` | strenger Reconnect-Versuch; physischer Socket als Kriterium später verworfen |
| `4dd7a30` | deterministische lokale Original-Wappen-Quelle |
| `2f9853b` | gültige isolierte Wappen-URL |
| `9eaf2e6` | eindeutiger Logo-Hinweis-Selektor |
| `2b8a4a7` | korrekter Reconnect-Nachweis über zusätzlichen `phx_join` |
| `4a9934c` | A4-/A3-QR auf den Druckrahmen begrenzt |
| `103fa47` | U16/U17, erweiterbare Bild-Registry, KSK U7–U16 und echte Browserpersistenz |
| `49bfec8` | professioneller Poster-Polish, Hilfewidget-Ausschluss, synthetisches Sponsorlogo, stabile Produktions-QR-Probe |
| `38b7e5b` | Poster-Printvertrag an die testbaren finalen Merkmale angepasst |
| `4e43619` | fehlendes sponsorloses PDF, QR-Seite, Render-/Decode- und Seitenzahlberichte |
| `7ab269d` | Korrektur A: QR-Download-Layout entzerrt (kein Überlappen von QR, Erklärung und Buttons) |
| `7883956` | Korrektur B: Galerie-E2E scrollt und wartet auf vollständig geladene Miniaturbilder |

## Vollständige Branch-CI-Historie der Abnahmephase

`success` ist nur bei vollständig erfolgreich beendeten Läufen angegeben.
`failure` und `cancelled` bleiben ausdrücklich Nicht-PASS.

| Commit | Quality / weitere Gates | Release-7-E2E |
|---|---|---|
| `7883956` (finaler HEAD) | [46993858908 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46993858908), Inbox-SQL [46993865532 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46993865532) | [46993858830 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46993858830) |
| `7ab269d` | [46993448276 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46993448276) | [46993447996 cancelled](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46993447996) — durch den Lauf am finalen HEAD ersetzt |
| `4e43619` | [46992027532 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46992027532) | [46992027409 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46992027409) |
| `38b7e5b` | [46990931606 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46990931606) | [46990931598 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46990931598) |
| `49bfec8` | [46990433125 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46990433125) — 6/7 PDF-Layout-Verträge, Folgejobs nicht ausgeführt | [46990433275 cancelled](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46990433275) |
| `103fa47` | [46989477902 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46989477902) | [46989477951 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46989477951) |
| `4a9934c` | [46921932636 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46921932636) | [46921932625 cancelled](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46921932625), [46922062442 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46922062442) |
| `2b8a4a7` | [46920398225 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46920398225) | [46920398435 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46920398435) |
| `9eaf2e6` | [46918936655 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46918936655) | [46918936855 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46918936855) |
| `2f9853b` | [46918108988 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46918108988) | [46918109102 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46918109102) |
| `4dd7a30` | [46916934518 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46916934518) | [46916934985 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46916934985) |
| `9dcf3c4` | [46915666210 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46915666210) | [46915666410 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46915666410) |
| `16fb471` | [46915340438 cancelled](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46915340438) | [46915340330 cancelled](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46915340330) |
| `aa31a7d` | [46913902345 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46913902345) | [46913902308 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46913902308) |
| `ee57b88` | [46911893152 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46911893152) | [46911892606 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46911892606) |
| `c1b84d6` | [46910369531 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46910369531) | [46910368841 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46910368841) |
| `904f8b5` | [46907864032 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46907864032), [CL-6.2 46908032260 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46908032260) | [46907864292 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46907864292) |
| `ecd2936` | [46904968136 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46904968136) | [46904968292 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46904968292) |
| `8edb999` | [46903240164 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46903240164) | [46903239803 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46903239803) |
| `cdde8e0` | [46901712137 success](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46901712137) | [46901717219 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46901717219) |
| `a76c5e9` | [46899363579 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46899363579) | [46899363538 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46899363538) |
| `fccf8e1` | [46896406322 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46896406322) | [46896406838 failure](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46896406838) |

## Live-Transport – tatsächlich ausgeführt

Der Test verwendet einen neuen Browserkontext ohne Admin-Cookies. Ein PASS setzt
eine echte Verbindung zu `/realtime/v1/websocket`, den Supabase-Status
`SUBSCRIBED` und eine ohne manuellen Reload aktualisierte Ergebnisanzeige voraus.
Der Polling-Test blockiert ausschließlich diesen WebSocket und läuft getrennt.

Die folgenden Messwerte stammen aus den Metrics-JSON-Dateien des Artefaktpakets
des finalen HEAD `7883956` (Lauf 46993858830), nicht aus früheren Läufen.

| Nachweis | Ergebnis |
|---|---:|
| Desktop Realtime-Aktualisierung | `2294 ms` |
| Mobile Realtime-Aktualisierung | `2773 ms` |
| Polling-Fallback (Intervall `45000 ms`) | `44732 ms` |
| Desktop Wiederverbindung nach Offline/Online | `53 ms`, 2 WebSocket-Verbindungen, 1 zusätzlicher Channel-`phx_join` |
| Mobile Wiederverbindung nach Offline/Online | `62 ms`, 2 WebSocket-Verbindungen, 1 zusätzlicher Channel-`phx_join` |

Transport beider Realtime-Projekte: `supabase-postgres-changes`. Für den
Polling-Nachweis wird ausschließlich dieser WebSocket blockiert; es laufen keine
parallelen Polling-Abfragen während `SUBSCRIBED`.

Der Anwendungscode enthält keinen `CI`-/`NODE_ENV`-Sonderpfad. Realtime ist auch
in der normalen lokalen Supabase-Konfiguration aktiviert. Sichtbarkeit, Online-
Status und Turnierabschluss steuern dieselbe Produktionskomponente.

## Ausgeführte Gates

Am finalen HEAD `7883956` lokal erneut ausgeführt (2026-12-03):

- `npm ci` PASS (sauberer Lockfile-Stand; keine Playwright-Projektdependency —
  `package.json`/`package-lock.json` unverändert).
- `npx tsc --noEmit` PASS; `npm run build` PASS.
- ESLint auf `src`, `scripts`, `e2e`: 0 Fehler (1 vorbestehende Warnung
  `PERSONAL_PROFILE_FIELDS` in `src/lib/auth/actions.ts`, unabhängig von Release 7).
- `npm audit` und `npm audit --omit=dev` jeweils 0 Befunde.
- Node-/Unit-Tests: `191` PASS, `0` FAIL (inkl. Release-7-Unitvertrag mit echtem
  PNG-QR-Decode und stabiler Produktions-Origin sowie Design-/Altersklassenvertrag
  mit Original-Bytes U7–U15, exaktem KSK-Satz U7–U16 und Bildpersistenz).
- PostgreSQL-17-Vertrag (`PostgreSQL 17.11`, 78 Migrationen angewandt): `80` PASS,
  `0` FAIL, inkl. Sponsor-RPC-Verträge (R7), U16/U17-Persistenz und
  Release-6-Migrationskompatibilität.
- CI Quality Gate (Lauf 46993858908): TypeScript, Lint, Next-Produktionsbuild, alle
  verdrahteten Node-Suiten und der PG17-Vertrag PASS.
- CI Inbox-SQL (Lauf 46993865532, lokale Supabase im Container): PASS. Dieses Gate
  benötigt Docker und wurde ausschließlich in CI ausgeführt.
- Browser: Desktop + Mobile Realtime; separater Polling-Fallback; Disconnect /
  Reconnect; Draft/Publish/Unpublish; Favoriten; Sponsorflächen; QR/Poster/PDF.
- 30-Spiele-Komplettlauf: 22 Ligaspiele + 8 K.-o.-Spiele + Abschluss PASS.
- PDF-QR: Spielplan, A4 und A3 wurden als PDF erzeugt, mit Poppler gerendert und
  per `jsQR` auf die exakte stabile Live-URL dekodiert.

## Letzte zwei Korrekturen – Abnahme am finalen HEAD

- **Korrektur A – QR-Download-Seite** (`src/app/live/[publicId]/qr/page.tsx`,
  Commit `7ab269d`): Die Seite nutzt ein zweispaltiges Grid
  (`lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]`), das auf Mobil einspaltig
  stapelt. Der QR liegt in einem eigenen `max-w-[360px]`-Rahmen mit
  `overflow-hidden`; das SVG skaliert auf `w-full max-w-full`; die Ziel-URL steht
  in einem `break-all`-Monoblock. Im realen Screenshot `16-qr-download-page.png`
  sind QR, Erklärung und Download-Buttons vollständig sichtbar und überlagern sich
  nicht. PNG- und SVG-Download sind als eigene Aktionen vorhanden.
- **Korrektur B – Bildergalerie** (`e2e/release-7-design-polish.spec.ts`,
  Commit `7883956`): Der Test scrollt jede Miniatur in den Viewport und wartet je
  Bild auf `node.complete && node.naturalWidth > 0`. Er prüft beide Kategorien,
  das Vorhandensein von KSK U7–U16 und die Abwesenheit von KSK U17
  (`toHaveCount(0)`). In `19-desktop-image-picker.png` und
  `20-mobile-image-picker.png` sind alle Miniaturen geladen, ohne graue
  Platzhalter, das ausgewählte Bild ist markiert und die Auswahl bleibt nach dem
  Speichern/Neuladen erhalten.

## Artefaktpaket des finalen HEAD

- Lauf: [46993858830](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46993858830) (Release 7.0 E2E, push, HEAD `7883956`)
- Artefaktname: `release70-e2e-artifacts`
- Artefakt-ID: `15666927774`
- Größe (ZIP laut GitHub-API): `25.179.869` Bytes (~24,0 MiB), nicht abgelaufen,
  Aufbewahrung 14 Tage.
- Direkter Download: `gh run download 46993858830 --name release70-e2e-artifacts`
  bzw. der Artefaktbereich des obigen Laufs.
- Eine separate Einzel-Prüfsumme des ZIP wurde nicht berechnet; maßgeblich sind die
  GitHub-Artefakt-ID und die oben genannte Größe.

## PDF-Seitenzahlen und QR-Decode (aus dem finalen Artefaktpaket)

`metrics/17-pdf-page-counts.json` → Status PASS:

| PDF | Erwartung | Seiten |
|---|---|---:|
| Spielplan mit Sponsoren | ≥ 1 | 1 |
| Mehrseitiger Spielplan | ≥ 2 | 2 |
| A4-QR-Plakat | exakt 1 | 1 |
| A3-QR-Plakat | exakt 1 | 1 |
| Spielplan ohne Sponsoren | ≥ 1 | 1 |

`metrics/17-pdf-qr-decode.json` → Status PASS: alle vier gerenderten PDFs
(`10-schedule`, `12-a4-poster`, `13-a3-poster`, `13-schedule-without-sponsors`)
dekodieren exakt die erwartete stabile Live-URL
`http://localhost:3000/live/a0a3d24f-7050-4b7f-87c1-b7cf07e697af` (isolierte
Umgebung; in Produktion gilt die feste Produktions-Origin).

## Persönliche technische Sichtprüfung

Aus dem Artefaktpaket des finalen HEAD visuell geprüft:

- QR-Download-Seite (16): kein Überlappen, QR vollständig, Erklärung lesbar,
  Buttons korrekt positioniert.
- Desktop-/Mobile-Bildauswahl (19/20): alle Standard- und KSK-Miniaturen geladen,
  kategorisiert, ausgewähltes Bild markiert, unabhängig von der Altersklasse.
- A4-/A3-Plakate (12/13): originales VfL-Wappen im Kopf, synthetisches
  geometrisches Hauptsponsorlogo (deutlich kein Wappen), QR vollständig im gelben
  Druckrahmen, kein Hilfe-Button, weitere Partner kleiner im Fußbereich.
- Bestehendes Standardbild (26): öffentliche Turnierseite zeigt das
  unveränderte Originalfoto.

## Visuelle Artefakte im Paket

| Nr. | Artefakt | Pfad im Paket |
|---:|---|---|
| 1 | Desktop-Livecenter | `screenshots/01-desktop-livecenter.png` |
| 2 | Mobile Live-Seite | `screenshots/02-mobile-live-page.png` |
| 3 | Öffentliche Turnierseite | `screenshots/03-public-tournament.png` |
| 4 | Mannschaftsfavoriten | `screenshots/06-team-favorites-desktop.png`, `screenshots/06-team-favorites-mobile.png` |
| 5 | Live-Tabelle | `screenshots/07-live-table-desktop.png`, `screenshots/07-live-table-mobile.png` |
| 6 | Grafischer Turnierbaum | `screenshots/full-08-graphical-tournament-bracket.png` |
| 7 | Abgeschlossenes Turnier | `screenshots/full-09-completed-tournament.png` |
| 8 | Sponsorenverwaltung | `screenshots/04-sponsor-management.png` |
| 9 | Hauptsponsor- und Partnerauswahl | `screenshots/05-tournament-edit-main-sponsor-partners.png` |
| 10 | Turnier ohne Sponsoren | `screenshots/14-tournament-no-sponsors.png` |
| 11 | Spielplan mit Hauptsponsor + Partnern | `pdfs/10-schedule-main-sponsor-partners.pdf`, `screenshots/10-schedule-main-sponsor-partners.png` |
| 12 | Mehrseitiger Spielplan | `pdfs/11-multipage-schedule.pdf` |
| 13 | Spielplan ohne Sponsoren | `pdfs/13-schedule-without-sponsors.pdf`, `screenshots/13-schedule-without-sponsors.png` |
| 14 | Optimiertes A4-QR-Plakat | `pdfs/12-a4-qr-poster.pdf`, `screenshots/12-a4-qr-poster.png` |
| 15 | Optimiertes A3-QR-Plakat | `pdfs/13-a3-qr-poster.pdf`, `screenshots/13-a3-qr-poster.png` |
| 16 | QR-Download-Seite | `screenshots/16-qr-download-page.png` |
| 17 | PDF-Render, QR-Decode, Seitenzahlen | `qr-renders/*.png`, `metrics/17-pdf-qr-decode.json`, `metrics/17-pdf-page-counts.json` |
| 18 | Altersklassenauswahl U16/U17 | `screenshots/18-age-selector-u16-u17.png` |
| 19 | Desktop-Bildauswahl | `screenshots/19-desktop-image-picker.png` |
| 20 | Mobile Bildauswahl | `screenshots/20-mobile-image-picker.png` |
| 21 | Standard-/KSK-Vergleich | `screenshots/21-standard-ksk-image-comparison.png` |
| 22 | Anlegen U16 | `screenshots/22-create-u16-tournament.png` |
| 23 | Anlegen U17 | `screenshots/23-create-u17-tournament.png` |
| 24 | Gespeichertes KSK-Turnierbild | `screenshots/24-saved-ksk-tournament-image.png` |
| 25 | Öffentliche Übersicht mit neuen Grafiken | `screenshots/25-public-overview-new-images.png` |
| 26 | Bestehendes Standardbild unverändert | `screenshots/26-existing-standard-image-unchanged.png` |

Zusätzlich enthält das Paket die gerenderten QR-Prüfbilder, Messwerte, den
Playwright-Bericht und Fehlertraces (falls ein zukünftiger Lauf fehlschlägt).

## Logo-Provenienz

Das originale VfL-Wappen der Web-, PDF- und Posterrahmen stammt aus
`public/vfl-logo-transparent.png`. In der isolierten Testumgebung waren keine
originalen Produktions-Sponsorenlogos vorhanden. Der Hauptsponsor verwendet daher
ein eindeutig synthetisches geometrisches Testlogo; das VfL-Wappen wird nicht als
Sponsor ausgegeben.

Die zehn gelieferten KSK-Grafiken wurden bytegenau übernommen. Ihre eingebetteten
Wappenformen sind Bestandteil der gelieferten Rasterbilder und konnten ohne
Quelldateien nicht sauber ersetzt werden, ohne Spieler, Hintergrund oder Text zu
beschädigen. Vor einer Produktionsfreigabe muss der Auftraggeber diese Grafiken
visuell akzeptieren oder freigegebene Quelldateien/Ersetzungen bereitstellen.

## Produktions-Preflight (read-only, 2026-12-03)

- Produktions-Smoke (generischer Client): `/`, `/turniere`, `/admin/login`
  jeweils HTTP `200` auf `https://vf-l-tournament-hub.vercel.app`.
- `origin/main` = `3ee4074` (Security-Hotfix 6.2.1). Release 7.0 ist bewusst
  nicht in `main` und damit nicht in Produktion.
- Einzige ausstehende Release-7-Migration (additiv):
  `supabase/migrations/20261202095247_release_7_0_smart_live_sponsors.sql`.
- Einschränkung: Aus dieser Umgebung besteht kein autorisierter lesender Zugriff
  auf das produktive Supabase-Projekt `ogopebvpojuvheimzged` (lokale Konfiguration
  `project_id = "vfl-tournament-hub-local"`, nicht mit der Produktion verknüpft).
  Der produktive Migrationsstand, die Realtime-Publication und die produktiven
  Umgebungsvariablen konnten daher nicht direkt ausgelesen werden. Die
  Migrationsbereitschaft wurde aus der additiven Migration und dem isolierten
  PG17-Vertrag abgeleitet, nicht aus der Produktionsdatenbank.

## Noch gesperrt

- Merge nach `main`
- Vercel-Deployment von Release 7.0
- produktive Supabase-Migration
- visuelle Produktfreigabe
