# Release 7.0 – Technische Abnahme

Stand: 2026-12-04

## Freigabestatus

**Finalnachtrag 2026-12-04:** Technischer Release Candidate auf Code-HEAD
`66a8992cf1ea0dca0fc8610b9dd3c8458d2536aa`: **GO**. Produktionsausführung:
**NO-GO** bis Backup-/Restore-Nachweis, ausdrückliche Freigabe und geordnete
Migration. Kein Merge, Deployment oder produktiver Schreibzugriff erfolgte.

Finale Läufe: [Quality/PG17 47321483122](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47321483122)
und [Browser/E2E 47321483077](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47321483077),
beide success. Artefakt ID `15834870785`, SHA-256
`da2537d7535f742999b30020b341b147ea6aec586db804f2df24b510c86815e8`.

Visuell geprüft wurden die echten PDF-Renders beider Spielplanseiten sowie A4
und A3. Die QR-Codes decodieren korrekt; Seitenzahlen: Spielplan 2, A4 1, A3 1.
Realtime: Desktop 2446 ms, Mobil 2392 ms; Reconnect 50/85 ms; Polling-Fallback
44685 ms bei 45000-ms-Intervall. Details und Produktionsbefunde stehen in
`PRODUCTION-PREFLIGHT.md` und `DEPLOYMENT-RUNBOOK.md`.

**Technische Abnahme: abgeschlossen. Visuelle Freigabe durch den Auftraggeber: offen.**

Release 7.0 wurde nicht nach `main` gemergt, nicht deployt und nicht auf die
Produktionsdatenbank migriert. Der Stand liegt ausschließlich auf
`feat/release-7-0-smart-live-qr-sponsors`.

## P0-Finalkorrektur: Race-Sicherheit (2026-12-04)

- Geprüfter Security-Code-HEAD: `45e43a557251f94b7b0c9bd3f80d962e883e125d`
  (`fix(release-7): prove completed-match race safety`).
- Der Match-Trigger sperrt OLD und NEW der `tournaments`-Elternzeilen mit
  `SELECT ... FOR UPDATE`, immer in UUID-Reihenfolge. Der bestehende Abschluss
  schreibt `status = completed` und `lifecycle_state = completed` in einem
  Elternzeilen-`UPDATE`; beide Pfade synchronisieren damit auf derselben Zeile.
- Isolation im Parallel-Harness: explizit `READ COMMITTED`. Ein Paralleltest
  zählt nur als PASS, wenn `pg_stat_activity.wait_event_type = 'Lock'` und
  `pg_blocking_pids()` mindestens eine echte blockierende Backend-PID meldet.
- Fall Match zuerst: Score `4:0` committet; Abschluss wartet, committet danach;
  gespeicherter Score und Abschlussstatus werden erneut gelesen.
- Fall Abschluss zuerst: Match-UPDATE wartet, erkennt danach `completed` und
  wird mit `SQLSTATE 23514` abgewiesen; Score `2:1` bleibt gespeichert.
- Fall Verschiebung: Abschluss der OLD-Quelle hält die Sperre; das Verschieben
  in ein aktives Turnier wartet und endet mit `23514`; Quelle behält exakt ein,
  Ziel exakt null Matches. Der sequenzielle Vertrag prüft zusätzlich NEW durch
  eine Verschiebung aus aktiv nach abgeschlossen.
- Finaler PG17-Harness lokal und in CI: PostgreSQL 17.11, 79 Migrationen,
  `91 PASS / 0 FAIL`; darin 8 sequenzielle Completed-Lock-Verträge und 3 echte
  Mehrsitzungsfälle. R6-Migrationskompatibilität PASS.
- Lokal erneut ausgeführt: `tsc --noEmit` PASS; ESLint auf `src`, `scripts` und
  `e2e` mit 0 Fehlern und der bekannten unabhängigen Warnung in
  `src/lib/auth/actions.ts`; Produktionsbuild PASS; 24 Node-Suiten mit 191 PASS;
  `npm audit` und `npm audit --omit=dev` jeweils 0 Befunde.

Finale Checks auf dem Security-Code-HEAD:

- Quality/PG17 (PR): [47312729167](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47312729167) — success.
- Quality/PG17 (Push): [47312720333](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47312720333) — success.
- Inbox-SQL: [47312729121](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47312729121) — success.
- Release-7-Browser-E2E: [47312720284](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47312720284) — success; U16/U17-/Bildpersistenz,
  Release-7-E2E, vollständiger 30-Spiele-Lauf und PDF-QR-Decode bestanden.
- Vercel und Vercel Preview Comments: success. PR #141: `OPEN`, `Draft`.

Neues finales Browser-Artefakt des Security-Code-HEAD:

- Name `release70-e2e-artifacts`, ID `15829142968`, Größe `27.121.104` Bytes,
  Aufbewahrung bis 2026-12-18.
- SHA-256-Digest:
  `fbd7437e9039a2690b9f5fbb79ffb35663ca14b5b1fe169da147e176d8572f76`.
- Download: `gh run download 47312720284 --name release70-e2e-artifacts`.
- Keine produktive Migration, kein Merge und kein Deployment.

## Referenzen (P0-Code-HEAD und historische Abnahmebasis)

- Finaler technischer Code-HEAD (vor dem Dokumentationscommit): `45e43a5`
  (fix(release-7): prove completed-match race safety)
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
  mit Original-Bytes U7–U15, exaktem KSK-Satz U7–U17 und Bildpersistenz).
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
  das Vorhandensein von KSK U7–U17 (elf Grafiken; U17 wird seit dem
  Grafik-Refresh angezeigt). In `19-desktop-image-picker.png` und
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

Die elf gelieferten KSK-Grafiken (U7–U17) wurden unverzerrt in WebP übernommen
(1254×1254, quality 82). Sie nutzen das echte Kreissparkassen-Logo als Sponsor;
ein eigenständiges VfL-Wappen wird darin nicht als Marke verwendet, nur
AI-gerenderte Trikot-Details. Das maßgebliche VfL-Wappen der Web-, PDF- und
Posterrahmen bleibt das lokale `public/vfl-logo-transparent.png`. Die U17-Grafik
trägt im Artwork die Beschriftung „U16/U17“; sie ist vom Auftraggeber
ausdrücklich für den U17-Slot akzeptiert (die gespeicherte Altersklasse eines
U17-Turniers bleibt U17). Details siehe Abschnitt „Nachtrag“.

## Produktions-Preflight (read-only, 2026-12-03)

- Produktions-Smoke (generischer Client): `/`, `/turniere`, `/admin/login`
  jeweils HTTP `200` auf `https://vf-l-tournament-hub.vercel.app`.
- `origin/main` = `3ee4074` (Security-Hotfix 6.2.1). Release 7.0 ist bewusst
  nicht in `main` und damit nicht in Produktion.
- Ausstehende Release-7-Migrationen (additiv, in dieser Reihenfolge):
  1. `supabase/migrations/20261202095247_release_7_0_smart_live_sponsors.sql`
     (Sponsor-Schema/RPC + Publish-Gate + Realtime-Publication-Guard).
  2. `supabase/migrations/20261203120000_lock_completed_tournament_matches.sql`
     (race-sicherer BEFORE-Trigger: Matches eines abgeschlossenen Turniers sind
     bis zur Wiedereröffnung unveränderlich). Beide additiv und
     6.2.1-rückwärtskompatibel; im isolierten PG17-Harness bestätigt.
- Einschränkung: Aus dieser Umgebung besteht kein autorisierter lesender Zugriff
  auf das produktive Supabase-Projekt `ogopebvpojuvheimzged` (lokale Konfiguration
  `project_id = "vfl-tournament-hub-local"`, nicht mit der Produktion verknüpft).
  Der produktive Migrationsstand, die Realtime-Publication und die produktiven
  Umgebungsvariablen konnten daher nicht direkt ausgelesen werden. Die
  Migrationsbereitschaft wurde aus der additiven Migration und dem isolierten
  PG17-Vertrag abgeleitet, nicht aus der Produktionsdatenbank.

## Nachtrag 2026-12-03 – KSK-Grafik-Refresh und U16/U17-Analyse

### KSK-Grafik-Refresh (elf Grafiken, Commit `685c8ff`)

Alle elf KSK-„Next Generation Cup“-Grafiken U7–U17 wurden durch die neu
gelieferten, einheitlich gebrandeten Versionen ersetzt bzw. ergänzt. Konvertiert
mit sharp (quality 82), jeweils Originalmaß `1254×1254` erhalten (kein Beschnitt,
keine Verzerrung):

| Datei | Größe | Datei | Größe |
|---|---:|---|---:|
| ksk-u7.webp | 263 KB | ksk-u13.webp | 191 KB |
| ksk-u8.webp | 282 KB | ksk-u14.webp | 229 KB |
| ksk-u9.webp | 230 KB | ksk-u15.webp | 212 KB |
| ksk-u10.webp | 210 KB | ksk-u16.webp | 153 KB |
| ksk-u11.webp | 227 KB | ksk-u17.webp | 198 KB |
| ksk-u12.webp | 229 KB | | |

- Dateipfade/Registry-IDs `ksk-u7`…`ksk-u16` unverändert → bereits gespeicherte
  Zuordnungen zeigen automatisch die neue Grafik. `ksk-u17` additiv ergänzt.
- Die U17-Grafik trägt im Bild „U16/U17“; vom Auftraggeber ausdrücklich für den
  U17-Slot akzeptiert. Die gespeicherte Altersklasse eines U17-Turniers bleibt
  korrekt U17.
- Standardbilder `u7.webp`…`u15.webp` bytegenau unverändert (SHA256 verifiziert):

```
u7  becb1ab9096cde775b4e81415afc2f4e00355c0cc7cace980b1767676e1829fd
u8  7ded9216f5b901ba87bdedaf2d8dd6e8587191554e36a805d97f1f1bd4351337
u9  537b6eccbb22af9c02cb9a82db1297ddae051a63a3dad98ea32df441a6b037a3
u10 6c06a91591f4769a051448f2d6f95ced9aea193517586364783eda1ec3f5eb0a
u11 0517982a1b4ee2c3c5bed53843de50892400e82d0460f0dc4117638b44543548
u12 a4b71be750a2fba7b5e547377bda3405b9df297c2154309af471e5b4d2c670ba
u13 c60601274f0629274a9a7a62805815d652168bb76a646df59358d323dbf82956
u14 5d916f4110f29af9a12cae761a6e6c714c86af8c755be1eebd666b5b46972673
u15 cad60d1eca0f85247f7ad39e5f27dee66b8ec2f500f394eb73940bdc4e0b715d
```

- Registry (`src/data/tournament-images.ts`) um `ksk-u17` ergänzt; Node-Vertrag
  prüft nun elf KSK-Assets; Design-Polish-E2E erwartet KSK U17 als vorhanden.
- Lokale Quell-PNGs (`public/KSK U*.png`) bewusst nicht committed.

### U16/U17-Ursachenanalyse (Phase A, Commit `330cd97`)

Der frühere Screenshot „U17-Standardturnier mit Altersklasse U16“ ist **kein
Anwendungsfehler**. Ursache: Der Design-Polish-E2E legt das Turnier als U17 an
(korrekt gespeichert, per Reload geprüft) und ändert dieselbe Zeile anschließend
bewusst auf U16, um nachzuweisen, dass ein Altersklassenwechsel das bewusst
gewählte Bild erhält. Der öffentliche Screenshot entstand nach dieser Änderung.
Die gespeicherte Altersklasse entspricht stets der Auswahl (zusätzlich durch den
PG17-Vertrag „preserves U16/U17 age groups“ belegt). Fix: Der Test stellt U17
nach der Persistenzprüfung wieder her und prüft die **gespeicherte** Altersklasse
auf den öffentlichen Detailseiten von U16 und U17 (nicht nur den Namen).

### Phase D – Schutz abgeschlossener Turniere (Commits `b43c1bb`, `aa77337`)

Sicherheitslücke geschlossen: Die Wettbewerbs-Mutationen prüften bisher nur RBAC,
nicht den Abschlusszustand — ein direkter oder paralleler Request konnte einen
deaktivierten Button umgehen. Neu:

- Reine Regel `tournamentCompetitionEditLock` + Server-Guard
  `requireEditableTournament` (status/lifecycle_state/archived_at), erzwungen in
  allen Wettbewerbs-Mutationen: KO erzeugen/planen/füllen/Spiel/Ergebnis/löschen
  und die Gruppen-/Spielplan-/Spiel-/Ergebnis-Mutationen über den gemeinsamen
  `loadTournament`-Loader sowie Spielplan erzeugen, Plan anwenden und
  CL-Spielplan anwenden. Abschließen setzt die Sperre, Wiedereröffnen hebt sie
  auf; der Config-Save bleibt durch die RPC-Guards (ARCHIVED/MATCHES/RESULTS)
  gedeckt. Unit-Test für die Regel.
- UI: Ergebnis-, Spielplan- und K.-o.-Board zeigen bei abgeschlossenem Turnier
  einen klaren Hinweis „zuerst wiedereröffnen"; das Ergebnis-Board setzt die
  Zeilen zusätzlich read-only. Wiedereröffnung über das bestehende
  Lifecycle-Panel erhält Ergebnisse und Spielplan.
- Der vollständige 30-Spiele-CI-Lauf (Abschluss am Ende) bleibt grün.

### Phase C – PDF-Erweiterungen (Commits `ee02cfa`, `ff420f1`)

- C1 Elfmeterschießen: `formatMatchResultLabel` (gemeinsame Ergebnislogik) zeigt
  `1:1 (4:3 n.E.)` im Endrunden-Spielplan **und** im grafischen Turnierbaum.
- C2 Abschlussplatzierungen: aus dem gemeinsamen `computeKnockoutPlacements`
  (1. Sieger … 3./4. und gespielte 5.–8.-Platzierungen); Sieger markiert; nur
  bei entschiedenen Spielen sichtbar.
- Visuell geprüft am tatsächlich gerenderten PDF-Preview des finalen CI-Laufs
  (`screenshots/full-12-pdf-view.png`): Match 27 `1:1 (4:3 n.E.)`, Sieger
  „FC Esslingen", Platzierungen 1–4 korrekt.
- CL-Terminologie (Ligaphase/Gesamttabelle/Endrunde) ist für Champions League
  bereits durchgängig; klassische Gruppenturniere behalten „Gruppe".

### Phase E – UI-/UX-Korrekturen (Commits `812f61c`, `240d95d`)

- E1 Mobile Navigation: Die Turnier-Center-Tabs brechen auf dem Smartphone um,
  sodass jeder Tab (inkl. Live) ohne horizontales Scrollen erreichbar ist; ab
  `sm` bleibt die einzeilige, scrollbare Leiste erhalten.
- E2 Bewerbungsstatus: Die öffentliche Turnierkarte zeigte den Marketing-Badge
  „aktiv" („Bewerbung offen") gleichzeitig neben einem fristbasierten
  „Bewerbung geschlossen". Neuer getesteter Helfer `publicTournamentCardBadges`
  stellt „aktiv" allein über den fristgenauen Bewerbungs-Badge dar — kein
  Widerspruch mehr. Admin/Detailseite waren bereits konsolidiert.
- E3 CL-Terminologie: Ligaphase/Gesamttabelle/Endrunde sind für Champions League
  bereits durchgängig (am PDF bestätigt); klassische Gruppenturniere unverändert.

### Phase D – verbindlicher Endnachweis (Commit `0e7eb93`)

- **Race-sichere DB-Absicherung:** additiver BEFORE-INSERT/UPDATE/DELETE-Trigger
  `reject_completed_tournament_match_mutation` auf `tournament_matches`. Er prüft
  den Turnierstatus in **derselben Transaktion** wie jeder Schreibzugriff und
  schließt damit das TOCTOU-Fenster der App-Prüfung — eine nach dem Abschluss
  eintreffende Mutation wird atomar abgewiesen, unabhängig von Rolle/Pfad.
- **PG17-Vertrag +6 (jetzt 86/0):** aktiv erlaubt; abgeschlossen weist
  UPDATE/INSERT/DELETE ab; gespeicherte Ergebnisse/Spielplan bleiben unverändert;
  Wiedereröffnung stellt die Bearbeitbarkeit wieder her. Alle 80 bisherigen
  Verträge weiterhin grün.
- **Browser-E2E-Endnachweis** (im 30-Spiele-Komplettlauf): nach Abschluss sind
  Ergebnis-, Spielplan- und K.-o.-Oberfläche gesperrt (Hinweis + read-only),
  Wiedereröffnung über das Lifecycle-Panel, erneute Bearbeitbarkeit, erneuter
  Abschluss. Artefakte: `D1-completed-protected` … `D6-recompleted`.

### Noch offen (2026-12-03)

- Finale persönliche visuelle Freigabe durch den Auftraggeber.

## Noch gesperrt

- Merge nach `main`
- Vercel-Deployment von Release 7.0
- produktive Supabase-Migration
- visuelle Produktfreigabe
