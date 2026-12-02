# CL Release 6.2 — Abnahmebericht (Professional Tournament Experience)

Branch: `feat/cl-release-6-2-professional-tournament-ux` (von `main` = `4996ee5`).
Stand: 2026-12-01. **Keine neue DB-Migration. Kein Merge, keine Produktionsmigration,
kein Deployment** — alles auf dem isolierten Entwicklungsbranch, wartet auf die
persönliche Freigabe.

## 1. Gefundene Ursachen

| # | Symptom (Produktion/6.1) | Ursache |
|---|---|---|
| D1 | Endrunde begann eine Minute zu früh (17:30 → 17:39 statt 17:40), Wechselzeit „verschluckt" | Liga→K.-o.-Start und Wellengrenzen rechneten nur mit `minimumRest`, nicht mit der Wechselzeit (`break`). |
| D2 | Finale vor dem Spiel um Platz 3 | Letzte Zeitplanungswelle war `["third-place","final"]` — auf einem Feld beliebige Reihenfolge. |
| D3 | „Nur 2 Q bei Top 8 und 0 Spielen" / uneinheitliche Qualifikationsmarken | Jede Oberfläche markierte selbst; das PDF markierte rein nach Rang (`row.rank <= cutoff`), ohne den 3-Zustand (none/provisional/final). |
| D4 | Navigation zeigte immer alle Bereiche, unabhängig vom Modus | `TournamentAdminChrome` war statisch; öffentliche Tabs nur teilweise modusabhängig. |
| D5 | Öffentlicher K.-o.-Baum zeigte „steht noch nicht fest" statt Platzhaltern; Top 16 fehlte im Live-Baum | `buildLiveKnockoutViews` und der öffentliche Baum hatten getrennte Logiken ohne Seed-/Feeder-Platzhalter; `publicRounds` ließ `round-of-16` aus. |
| D6 | Jeder-gegen-jeden hatte öffentlich keine Tabelle („nicht verfügbar") | Alle Tabellen-Views iterierten `stage.groups`; Round-Robin hat 0 Gruppen. |
| D7 | Ergebniseingabe für Platzhalter-Spiele möglich | `saveKnockoutResultAction` prüfte die Teilnehmer nicht. |

## 2. Implementierte Verbesserungen (Phasen A–J)

- **§A** Vollständige Bestandsanalyse (`CL-Release-6-2/ANALYSE.md`), Plattformvergleich
  (MeinTurnierplan, Tournify, Toornament, Challonge), adaptierte Konzepte.
- **§H** Wechselzeit an allen Phasengrenzen (`phaseTransitionGapMinutes` = `max(break, rest)`);
  Platzierungsspiele vor dem Finale (eigene Welle); durchgehende 9+1-Planung 17:40→18:50.
- **§G** Zentraler Qualifikationszustand `championsLeagueRowQualification` (none/provisional/final);
  eine 0-Spiele-Tabelle markiert niemanden; PDF + Tabelle nutzen dieselbe Quelle.
- **§E** Vollständige Jeder-gegen-jeden-Gesamttabelle (alle 9 Spalten) in Admin, öffentlicher
  Seite, Live und PDF; reine, testbare `lib/live/live-standings`.
- **§B** Modusabhängige Navigation aus einem gemeinsamen Modell (`tournament-navigation`),
  Admin + öffentlich konsistent, ein K.-o.-Einstieg; 4 Modi inkl. Bambini-ohne-Wertung.
- **§C** Öffentlicher Endrunden-Baum vor Turnierbeginn: Platzhalter (Platz n / Sieger VF n /
  Verlierer HF n), gespeicherte Zeiten/Felder; echte Teams automatisch nach Qualifikation.
- **§D** PDF-Endrunde aus derselben Datenquelle; Platzhalter-Labels aus gespeicherten Seeds/
  Verbindungen (nicht mehr positionsgeraten); gespeicherte Zeiten/Felder.
- **§F** Professionelles K.-o.-Cockpit mit drei Ansichten (Planung / Turnierbaum / Ergebnisse),
  grafischer responsiver Baum, kompakte Ergebniskarten, Ergebniseingabe für unbekannte
  Teilnehmer deaktiviert (+ serverseitiger Schutz), Elfmeterschießen erhalten.
- **§I** Gemeinsame Kerne: `knockout-bracket-view` (Baum), `live-standings` (Tabellen),
  `champions-league-public` (Qualifikation), `knockout-timetable` (Zeiten),
  `tournament-navigation` (Modus) — Admin, öffentliche Seite, Live und PDF sind nur
  Projektionen desselben Modells (keine getrennten Berechnungen mehr).
- **§J** Echte Browser-E2E (Chromium, Desktop + Mobile) in isolierter CI, Screenshots + PDF.

### Architektur-Grundlage für 7.0–7.3 (siehe `ROADMAP.md`)
UI-unabhängige Datenmodelle; stabile Turnier-/Mannschafts-/Spiel-IDs im Baum-Modell
durchgereicht (Basis für dauerhafte Live-Links/QR in 7.0); öffentliche Projektionen nur
mit freigegebenen Daten; Design unverändert; PDF-Kopf QR-vorbereitet (Flex-Zeile, oben
rechts erweiterbar ohne Überdeckung — **kein QR, kein Leerraum** in 6.2).

## 3. Geänderte Komponenten

Neu: `src/lib/schedule/knockout-bracket-view.ts`, `src/lib/schedule/tournament-navigation.ts`,
`src/lib/live/live-standings.ts`, `src/lib/live/knockout-round-views.ts`,
`e2e/cl-release-6-2.spec.ts`, `.github/workflows/cl-release-6-2-e2e.yml`, `ROADMAP.md`.
Geändert: `knockout-timetable.ts`, `knockout.ts` (Wellen), `db/knockout-actions.ts`
(Start-Ableitung + Ergebnis-Serverschutz), `tournaments/champions-league-public.ts`,
`components/tournaments/{TournamentPublicStage,ChampionsLeagueStandings}.tsx`,
`components/admin/{TournamentKnockoutBoard,TournamentResultsBoard,TournamentAdminChrome,AdminTournamentDetailView}.tsx`,
`components/live/LivePageView.tsx`, `db/live-queries.ts`,
`app/admin/turniere/[id]/{page,spielplan/page,ko-runde/page,ergebnisse/page,gruppen/page,spielplan/pdf/page}.tsx`,
`app/turniere/[slug]/page.tsx`, `e2e/seed/ci-seed.mjs`.

## 4. Testresultate (lokal, grün)

- `tsc --noEmit`: sauber. `eslint`: sauber. `next build`: erfolgreich.
- Node-Unit-Suites: 23 Suites, alle grün, davon neu für 6.2:
  `cl-knockout-timetable` (5, §H), `champions-league-public` §G (5),
  `round-robin-gesamttabelle` (4, §E), `tournament-navigation` (7, §B),
  `knockout-bracket-view` (8, §C/§D/§I), `knockout-cockpit` (8, §F + P0),
  `knockout-started-phase` (9, P0 Phase/Lock/4-Zustände), `bracket-and-numbers`
  (4, P1 Baum/Nummern/Chronologie).
- PG17-Vertragstests (6.1-Sicherheit): **65/0** — RBAC, atomare RPC (M4), Versionsprüfung,
  Schutz gespielter Spiele, Same-Club-Verletzung, unauthorisierte Ablehnung, voller Rollback.
- R6→6.2-Migrationskompatibilität: PASS (Bambini/CL/Classic + Knockout, additiv).
- Vollständiger 30-Spiele-Browser-E2E: **PASS** (siehe §5c).

## 5. Echte Browser-E2E, Screenshots & PDF-Beispiele (§J)

Isolierter CI-Lauf `CL Release 6.2 E2E` (GitHub Actions, Ubuntu, Docker-Supabase PG17,
alle Migrationen, synthetische Daten, echtes Chromium, Desktop + Mobile):
- 6.1-Regression `admin-schedule` (11-Team-CL-Flow, 22/22-Übernahme, Endrunde planen,
  Speichern/Reload, PDF).
- 6.2 `cl-release-6-2`: Cockpit 3 Ansichten, Platzhalter im grafischen Baum (Admin) und
  im öffentlichen K.-o.-Tab, deaktivierte Ergebniseingabe bei unbekannten Teilnehmern,
  öffentliche Gesamttabelle + kein Gruppen-Tab bei Jeder-gegen-jeden.
- Artefakte: Screenshots (`e2e/screenshots/*.png`, Desktop + Mobile) und echte A4-PDFs
  (`*-schedule.pdf`) im Workflow-Artefakt `cl62-e2e-artifacts`.

> **E2E-Lauf-Status: PASS.** Finaler GitHub-Actions-Lauf **`46844747336`** (Workflow
> „CL Release 6.2 E2E", Ubuntu, isolierte lokale Supabase PG17, echtes Chromium),
> Fazit **success** — inkl. des vollständigen 30-Spiele-Durchlaufs (siehe §5c):
> - 6.1-Regression `admin-schedule`: **8 passed** (Desktop + Mobile).
> - 6.2-Abnahme `cl-release-6-2`: **4 passed** (Desktop + Mobile) — CL-Cockpit (3 Ansichten),
>   **echter grafischer Turnierbaum** (`.vflko-bracket`), öffentlicher K.-o.-Baum mit
>   Platzhaltern, deaktivierte Ergebniseingabe bei unbekannten Teilnehmern, **NONE-
>   Qualifikationshinweis** (keine „Q"), **keine K.-o.-Phasen-Aktivierung durch den
>   Platzhalter-Baum**, **Ligaergebnis bleibt speicherbar**, öffentliche Gesamttabelle ohne
>   Gruppen-Tab.
> - Artefakt `cl62-e2e-artifacts`: Screenshots (Desktop + Mobile, inkl. `*-cockpit-turnierbaum`,
>   `*-ergebnisse-not-locked`) + A4-PDF-Beispiele.
> Kein Remote-Projekt, keine Produktionsgeheimnisse, keine Produktionsdatenbank berührt.

## 5b. Nachtrag — Finale visuelle Prüfung (Korrekturen aus der Screenshot-Durchsicht)

Nach der persönlichen Screenshot-Prüfung behoben (gleicher Branch):

- **P0 Phasenstatus/Ergebnissperre:** Eine vorgeplante Endrunde mit Platzhaltern
  aktiviert die K.-o.-Phase nicht mehr und sperrt die Liga-Ergebniseingabe nicht.
  Eine K.-o.-Runde gilt erst als „gestartet", wenn eine Mannschaft eingesetzt ist
  oder ein Ergebnis vorliegt (`knockoutHasStarted`, von Lifecycle, UI-Sperre und
  Server-Guard gemeinsam genutzt). Vor Turnierbeginn bleibt der Status
  Vorbereitung/Ligaphase; CL nutzt überall „Ligaphase".
- **P0 Qualifikationslogik:** Die Admin-Vorschau markierte fix Rang 1|2 als „Q".
  Jetzt steuert der zentrale Zustand none/provisional/final alle Marken: NONE
  markiert niemanden, zeigt nur Platzhalter + Hinweis „Noch keine Spiele
  absolviert", keine konkreten Mannschaften in Qualifikationsplätzen; PROVISIONAL
  markiert Top-N als vorläufig; FINAL die Qualifizierten. PDF-Hinweis dynamisch
  (keine Erwähnung gelber Marken, wenn keine vorhanden).
- **P1 Grafischer Turnierbaum:** Neue `KnockoutBracket`-Komponente — echte
  horizontale Rundenspalten mit Verbindungslinien, hervorgehobenem Finale (VfL-
  Design), Sieger-Markierung, separaten Platzierungsspielen, responsiv (seitlich
  scrollbar) + Umschalter Turnierbaum/Liste öffentlich. Aus dem gemeinsamen
  `buildKnockoutBracketView`-Kern; wiederverwendbar für 7.0/7.2.
- **P1 Chronologie:** Listen-/Ergebnisansichten sind nach gespeicherten Zeiten
  sortiert (Spiel um Platz 3 vor dem Finale, Finale zuletzt); der grafische Baum
  behält das Finale zentral.
- **P1 Einheitliche Spielnummern:** `assignTournamentGameNumbers` — eine
  turnierweite Nummerierung (Liga 1..N, Endrunde fortlaufend) für Cockpit,
  öffentliche Seite und PDF; Rundenlabels (VF 1/HF 2) bleiben; DB-IDs unverändert.
- **P1 Planungsseite kompakter:** Qualifikationsdetails einklappbar, kompakte
  Zusammenfassung (Spiele/Beginn/Ende/Spielfelder), chronologische Spielübersicht,
  einzelne Begegnungen einklappbar bearbeiten, destruktive Aktion separat.
- **P1 Mindestruhezeit:** zwischen abhängigen Endrundenspielen durch die
  Wellen-Lücke `Spielzeit + max(Wechselzeit, Mindestruhe)` gewährleistet
  (Timetable-Test).
- **„Firmenturnier" beim B-Jugend-Turnier:** Ursache ist gespeicherte Daten
  (`age_group = 'Firmenturnier'`); der Code zeigt den gespeicherten Wert korrekt,
  der Mapper-Fallback ist U10 — kein Code erzwingt „Firmenturnier". **Nicht
  automatisch geändert** (Vorgabe). Empfehlung: Altersklasse im Adminbereich
  korrigieren; „B-Jugend" als Kategorie wäre eine Produktentscheidung
  (neue Altersklasse + Bild).

Neue/erweiterte Tests: `knockout-started-phase` (5), Qualifikations-/PDF-Guards,
`bracket-and-numbers` (4), E2E `cl-release-6-2` erweitert (grafischer Baum, NONE,
keine KO-Aktivierung, Ligaergebnis speicherbar).

## 5c. Finaler vollständiger 30-Spiele-Browser-Durchlauf (verbindliches Kriterium)

Vollständiges Turnier im echten Chromium (11 Teams, CL, 4 Gegner, Top 8, 1 Feld,
9′+1′) **bis zum Turnierabschluss** – GitHub-Actions-Lauf **`46844747336`**,
Schritt „6.2 full tournament": **1 passed** (Desktop; Mobile-Ansichten per
Viewport im selben Lauf), zusammen mit 6.1-Regression (8) und 6.2-Abnahme (4).

Nachgewiesen (echte UI-Eingaben, keine Direkt-DB-Befüllung):
- Ligaspielplan erzeugt + gespeichert; Endrunde vorgeplant + gespeichert; Reload;
  Platzhalter/Zeiten/Felder korrekt; **keine falschen Q-Markierungen**; **keine
  falsche K.-o.-Aktivierung**; Liga-Ergebniseingabe möglich.
- **Alle 22 Ligaergebnisse** über die Oberfläche eingegeben und gespeichert
  (unterschiedliche Tabellenplätze); automatische Tabelle; korrekte Top-8.
- **Automatische Qualifikation** unmittelbar nach dem letzten Ligaergebnis: die
  acht Mannschaften werden ohne manuelle Aktion in die Seeds 1–8/4–5/2–7/3–6
  eingesetzt; gespeicherte Zeiten/Felder bleiben; keine doppelte Endrunde.
- **Alle 8 Endrundenspiele** über das Cockpit gespielt, inkl. **einem
  Elfmeterschießen** (HF 1 · n.E. 4:3); automatische Sieger-/Verliererweitergabe;
  korrekte Teilnehmer im Spiel um Platz 3 und im Finale; Schutz gespielter Spiele.
- **Turnierabschluss**: eindeutiger Sieger, Abschlussplatzierung 1.–4., Status
  „abgeschlossen".
- Grafischer Desktop-Turnierbaum + Mobile-Baum/Liste; vollständige Ergebnis-PDF.
- Artefakt `cl62-e2e-artifacts` mit `full-01-before-start` … `full-08-completed`,
  `full-09-public-bracket-desktop`, `full-10/11` (Mobile Baum/Liste),
  `full-12-pdf-view`, `full-13-tournament.pdf`.

### Zuverlässige Ergebnis-Speicherung (für 7.0/7.1 relevant)
Die Speicherung wurde in der **Anwendung** robust gemacht (nicht nur im Test):
- `ResultRow` ist eigenständig – **pro Zeile** eigener Pending-/Saved-/Fehler-
  Zustand. Schnelles Speichern mehrerer Ergebnisse blockiert und verliert nichts
  (kein gemeinsamer Pending-Riegel, keine Verluste durch `router.refresh`).
- **Bestätigung erst nach Persistierung** („✓ Gespeichert"); **ungespeicherte
  Eingaben** werden als „● Nicht gespeichert" angezeigt (nie als gespeichert);
  **Fehlermeldung pro Zeile**; gespeicherte Werte bleiben nach Reload erhalten.
- **Vier eindeutige Zustände** (`knockoutHasStarted`/`knockoutHasResults`):
  vorgeplante Endrunde → Ligaphase (editierbar); qualifizierte Teams eingesetzt,
  kein KO-Ergebnis → Ligaphase/„Qualifikation bereit" (**Korrekturen möglich**);
  gespieltes KO-Spiel → K.-o.-Phase (Liga gesperrt, gespielte Spiele geschützt);
  Finale entschieden → abgeschlossen. CL zeigt überall **Ligaphase**.
- Teamnamen konsistent (Admin/öffentlich/PDF): die Ergebnisseite nutzt die
  Roster-Labels statt der fabrizierten „Verein"-Clubbezeichnung.

## 6. Offene Punkte

- Smartphone/Tablet: über die beiden Playwright-Projekte (Desktop Chrome / Pixel 7)
  abgedeckt; ein dediziertes Tablet-Viewport kann bei Bedarf ergänzt werden.
- Bambini-ohne-Wertung: aus Altersklasse/`playFormat` abgeleitet (kein eigener gespeicherter
  Modus). Falls später ein expliziter Schalter gewünscht ist, wäre das eine kleine Migration.
- Automatische Qualifikation + Sieger-/Verliererweitergabe über alle 22 Ligaspiele: durch
  Unit-/Vertragstests abgedeckt (`fillKnockoutSeeds`, `knockout-qualifier-fill`, M4-RPC
  „atomic/idempotent/played-guard/rollback") und durch das Baum-E2E (Platzhalter→reale Teams).
  Der vollständige 22-Spiele-Browserdurchlauf kann als zusätzlicher E2E ergänzt werden, falls
  gewünscht (läuft wegen 22 UI-Eingaben deutlich länger in der CI).
- „B-Jugend"-Altersklasse: aktuell nicht im Katalog (`AGE_GROUPS`); bei Bedarf als
  Produktentscheidung ergänzen.

### Altersklasse korrekt einstellen (Punkt 4 – keine Code-Änderung)
Die gespeicherte Altersklasse „Firmenturnier" wird **nicht automatisch geändert**
und es wird **keine neue Altersklassen-Systematik** eingeführt. So wird sie im
Adminbereich korrigiert: Turnier öffnen → **Bearbeiten** (`/admin/turniere/<id>/bearbeiten`)
→ Feld **Altersklasse** auf den gewünschten Wert setzen (U7–U15 bzw. Firmenturnier)
→ speichern. Der Wert steuert nur Anzeige/Titelbild; der Wettbewerbsmodus bleibt
davon unberührt. Verfügbare Werte: `AGE_GROUPS` in `src/types/tournament.ts`.

## 7. Eventuell erforderliche Migrationen

**Keine.** Alle 6.2-Änderungen sind rein code-seitig; `home_seed`/`away_seed` (M3) und die
atomare RPC (M4) aus 6.1 genügen. R6→6.2-Kompatibilität ist getestet.

## 8. Rollback-Strategie

- **App:** Vercel-Rollback auf den vorherigen Build (`main = 4996ee5`), bzw. der Branch wird
  schlicht nicht gemergt. Keine DB-Änderung, daher kein Datenrisiko.
- **Keine DB-Migration** → kein DB-Rollback nötig. Bestehende gespeicherte Spielpläne werden
  nicht automatisch verändert (Zeitplanung greift nur bei Neuplanung).
- 6.1-Sicherheitsmechanismen bleiben unverändert (PG17-Vertrag 65/0).
