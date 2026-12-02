# Release 7.0 – Technische Abnahme

Stand: 2026-12-02

## Freigabestatus

**Technische Abnahme: abgeschlossen. Visuelle Freigabe durch den Auftraggeber: offen.**

Release 7.0 wurde nicht nach `main` gemergt, nicht deployt und nicht auf die
Produktionsdatenbank migriert. Der Stand liegt ausschließlich auf
`feat/release-7-0-smart-live-qr-sponsors`.

## Finale Referenzen

- Finaler Code-HEAD: `4a9934c`
- Realtime-/Fallback-/Artefaktbasis: `aa31a7d`
- PDF-QR- und Hauptsponsor-Layoutkorrektur: `16fb471`
- Reconnect-Nachweis per erneutem Channel-Join: `2b8a4a7`
- A4-/A3-Druckrahmenkorrektur: `4a9934c`
- Finaler Quality-/PG17-Lauf: [GitHub Actions 46921932636](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46921932636)
- Finaler Realtime-/Browser-/Artefaktlauf: [GitHub Actions 46922062442](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46922062442)
- Direktes Artefaktpaket: [release70-e2e-artifacts #15630705533](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46922062442/artifacts/15630705533)
- Artefakt-Digest: `sha256:09740f15338a2fcecb8f8ec05a80a54d0f353dc4485cbd9ffebe92851ff9fdf2`
- Aufbewahrung laut GitHub: bis 2026-12-16 16:10:19 UTC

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

## Vollständige Branch-CI-Historie der Abnahmephase

`success` ist nur bei vollständig erfolgreich beendeten Läufen angegeben.
`failure` und `cancelled` bleiben ausdrücklich Nicht-PASS.

| Commit | Quality / weitere Gates | Release-7-E2E |
|---|---|---|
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

| Nachweis | Ergebnis |
|---|---:|
| Desktop Realtime-Aktualisierung | `2667 ms` |
| Mobile Realtime-Aktualisierung | `2885 ms` |
| Polling-Fallback (Intervall 45 s) | `44692 ms` |
| Desktop Wiederverbindung nach Offline/Online | `82 ms`, zusätzlicher Channel-`phx_join` beobachtet |
| Mobile Wiederverbindung nach Offline/Online | `49 ms`, zusätzlicher Channel-`phx_join` beobachtet |

Der Anwendungscode enthält keinen `CI`-/`NODE_ENV`-Sonderpfad. Realtime ist auch
in der normalen lokalen Supabase-Konfiguration aktiviert. Sichtbarkeit, Online-
Status und Turnierabschluss steuern dieselbe Produktionskomponente.

## Ausgeführte Gates

- Lokal: `npm run build` PASS; `npx tsc --noEmit` PASS; gezielter ESLint PASS;
  `npm audit` und `npm audit --omit=dev` jeweils 0 Befunde.
- Release-7-Unitvertrag: 4/4 PASS, inklusive echtem PNG-QR-Decode und
  umgebungsneutralem Transport-/Ressourcenvertrag.
- CI Quality Gate: TypeScript, Lint, Next-Produktionsbuild und alle verdrahteten
  Node-Suiten PASS.
- CI PostgreSQL 17: vollständiger Migrationlauf, 78 Vertragsprüfungen und
  Release-6-Migrationskompatibilität PASS.
- Browser: Desktop + Mobile Realtime; separater Polling-Fallback; Disconnect /
  Reconnect; Draft/Publish/Unpublish; Favoriten; Sponsorflächen; QR/Poster/PDF.
- 30-Spiele-Komplettlauf: 22 Ligaspiele + 8 K.-o.-Spiele + Abschluss PASS.
- PDF-QR: Spielplan, A4 und A3 wurden als PDF erzeugt, mit Poppler gerendert und
  per `jsQR` auf die exakte stabile Live-URL dekodiert.

## Visuelle Artefakte im Paket

| Nr. | Artefakt | Pfad im Paket |
|---:|---|---|
| 1 | Desktop-Livecenter | `screenshots/01-desktop-livecenter.png` |
| 2 | Mobile Live-Seite | `screenshots/02-mobile-live-page.png` |
| 3 | Öffentliche Turnierseite | `screenshots/03-public-tournament.png` |
| 4 | Sponsorenverwaltung | `screenshots/04-sponsor-management.png` |
| 5 | Turnierbearbeitung: Hauptsponsor + Partner | `screenshots/05-tournament-edit-main-sponsor-partners.png` |
| 6 | Mannschaftsfavoriten | `screenshots/06-team-favorites-desktop.png`, `screenshots/06-team-favorites-mobile.png` |
| 7 | Live-Tabelle | `screenshots/07-live-table-desktop.png`, `screenshots/07-live-table-mobile.png` |
| 8 | Grafischer Turnierbaum | `screenshots/full-08-graphical-tournament-bracket.png` |
| 9 | Abgeschlossenes Turnier | `screenshots/full-09-completed-tournament.png` |
| 10 | Spielplan mit Hauptsponsor + Partnern | `pdfs/10-schedule-main-sponsor-partners.pdf` |
| 11 | Mehrseitiger Spielplan | `pdfs/11-multipage-schedule.pdf` |
| 12 | A4-QR-Plakat | `pdfs/12-a4-qr-poster.pdf` |
| 13 | A3-QR-Plakat | `pdfs/13-a3-qr-poster.pdf` |
| 14 | Turnier ohne Sponsoren | `screenshots/14-tournament-no-sponsors.png` |

Zusätzlich enthält das Paket die gerenderten QR-Prüfbilder, Messwerte, den
Playwright-Bericht und Fehlertraces (falls ein zukünftiger Lauf fehlschlägt).

## Logo-Provenienz

Das originale VfL-Wappen stammt aus `public/vfl-logo-transparent.png`. In der
isolierten Testumgebung waren keine originalen Produktions-Sponsorenlogos
vorhanden. Deshalb wurden klar benannte synthetische Partner verwendet; es wurden
keine fremden oder nachgezeichneten Sponsorenlogos vorgetäuscht.

## Noch gesperrt

- Merge nach `main`
- Vercel-Deployment von Release 7.0
- produktive Supabase-Migration
- visuelle Produktfreigabe
