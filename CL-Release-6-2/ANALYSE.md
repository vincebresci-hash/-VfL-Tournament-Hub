# CL Release 6.2 — Phase A: Bestandsanalyse & Umsetzungsplan

Branch: `feat/cl-release-6-2-professional-tournament-ux` (von `main` = `4996ee5`, enthält Release 6.1 vollständig).
Stand: 2026-11-30. Reine Analyse — noch keine Verhaltensänderung.

## A.1 Architektur-Landkarte (maßgebliche Datenquellen)

| Bereich | Datei(en) | Rolle |
|---|---|---|
| Gespeicherter Modus | `src/lib/schedule/competition-config.ts` | Enum `CompetitionFormat = "round-robin" \| "groups-knockout" \| "champions-league"`. **Kein eigener Modus für "Bambini/Funino ohne Wertung"** — dieser wird aus Altersklasse/`playFormat` abgeleitet (`src/lib/schedule/pdf-layout.ts` `BAMBINI_AGE`, `playFormat` „Kinderfestival ohne Ergebniswertung"). |
| Admin-Navigation | `src/components/admin/TournamentAdminChrome.tsx` | **Statische** Tab-Gruppen (Übersicht / Vorbereitung / Durchführung). Nur `leaguePhase`-Flag schaltet Label „Gruppen"↔„Ligaphase". Nicht modusabhängig. |
| Öffentliche Navigation | `src/components/tournaments/TournamentPublicStage.tsx` | `baseTabs` (Übersicht/Teilnehmer/Gruppen/Spielplan/Tabelle/KO) bzw. `championsLeagueTabs` (Ligatabelle/Spielplan/KO/Live). Teils modusabhängig (CL-Sonderfall), aber nicht für alle 4 Modi und nicht deckungsgleich mit Admin. |
| Ligatabelle / Gruppentabelle | `src/lib/schedule/standings.ts` (`computeGroupStandings`), `src/components/tournaments/ChampionsLeagueStandings.tsx` | Standings-Kern ist formatneutral; `StandingRow` hat played/won/drawn/lost/goalsFor/goalsAgainst/goalDiff/points/rank. **Kein `qualified`-Flag in den Daten** — Qualifikation wird in der View berechnet. |
| Qualifikationszustand | `src/lib/tournaments/champions-league-public.ts` | `championsLeagueQualificationState` (none/provisional/final), `championsLeagueQualificationBand(rank,cutoff)`, `isChampionsLeaguePhaseComplete`. Public-CL-Tabelle nutzt dies korrekt (0 Spiele → keine Marken). |
| KO-Planung (Preview/Plan) | `src/lib/schedule/league-knockout-preview.ts`, `league-phase.ts` (`buildLeagueKnockoutPlan`, `selectLeagueQualifiers`), `knockout-placeholders.ts` | Platzhalter-Bracket + Seed-Plan (6.1 §E). |
| KO-Zeitplanung | `src/lib/schedule/knockout-timetable.ts` + `timetable.ts`; Start-Ableitung in `src/lib/db/knockout-actions.ts` | Wellen-basiert (`KNOCKOUT_SCHEDULE_WAVES` in `knockout.ts`). |
| KO-Persistenz (atomar) | `src/lib/db/knockout-actions.ts` → RPC `apply_champions_league_knockout_plan` (6.1 M4) | SECURITY DEFINER, FOR UPDATE, Optimistic Concurrency. |
| Admin KO-Board | `src/components/admin/TournamentKnockoutBoard.tsx` | Großes Formular; zeigt Qualifikationsvorschau + Spiele. |
| PDF | `src/app/admin/turniere/[id]/spielplan/pdf/page.tsx`, `src/lib/schedule/draft-schedule-pdf.ts`, `pdf-layout.ts` | Layouts `cl-single`/`cl-multi`/`groups`/`bambini`. |
| Live | `src/components/tournaments/ChampionsLeagueLiveView.tsx`, `TournamentPublicStage` Live-Tab | |

## A.2 Bestätigte Defekte (mit Ursache)

### D1 — Phase H: Wechselzeit wird an Phasengrenzen verschluckt *(Produktion bestätigt)*
- **Liga → K.-o.-Start:** `knockout-actions.ts:244-246` berechnet `defaultStart = max(Liga-Endzeiten) + rest`. Die **Wechselzeit (`break_minutes`) fehlt**. Bei 9′ Spielzeit, 1′ Wechsel, 0′ Ruhe: letztes Ligaspiel endet 17:39 → Start 17:39 statt **17:40**.
- **Zwischen K.-o.-Wellen:** `knockout-timetable.ts:74-77` setzt `waveStart = lastKickoff + durationMinutes + minimumRestMinutes`. Auch hier fehlt `breakMinutes`. Innerhalb einer Welle ist die Taktung korrekt (`timetable.ts:131` `end + breakMinutes`).
- **Folge:** exakt das beobachtete Muster 17:30→17:39/17:49/… statt 17:40/17:50/….
- **Fix:** Grenze = `+ max(breakMinutes, minimumRestMinutes)` (Feldwechsel immer, Mindestruhe nur wenn größer).

### D2 — Phase H: Platzierungsspiele hinter dem Finale
- `KNOCKOUT_SCHEDULE_WAVES` (`knockout.ts:648`) hat letzte Welle `["third-place","final"]`. Auf 1 Feld ist die Reihenfolge innerhalb der Welle beliebig → Produktion zeigte Finale 18:37 **vor** Spiel um Platz 3 18:47.
- **Fix:** Platzierungsspiele in eigene Welle **vor** `["final"]`; Abhängigkeit placement-5 → placement-7 beachten (dürfen nicht in derselben Welle liegen).

### D3 — Phase G: Qualifikationsmarken uneinheitlich / „nur 2 Q bei Top 8, 0 Spiele"
- Die 3-Zustands-Logik existiert (`champions-league-public.ts`) und wird von der **öffentlichen** CL-Tabelle korrekt genutzt. Der beobachtete Fehler liegt in einem **anderen Consumer** (Admin-KO-Board bzw. klassische Gruppentabelle), der nicht dieselbe zentrale Funktion verwendet. Phase G verlangt ausdrücklich „Qualifikationsstatus zentral berechnen und in allen Ansichten identisch verwenden".
- **Vorgehen:** Reproduktionstest (Top 8, 0 Spiele, 11 Teams) schreiben, dann **einen** gemeinsamen Qualifikations-Selektor einführen und in Admin-Board, Public-Tabelle, Live und PDF verwenden.

### D4 — Phase B: Navigation nicht modusabhängig
- Admin-Chrome zeigt immer alle Bereiche (inkl. „KO-Runde", „Gruppen") unabhängig vom gespeicherten Modus; öffentliche Navigation nur teilweise modusabhängig und nicht deckungsgleich. Kein einheitlicher „ein KO-Einstieg, dahinter modus-passende Funktion".

## A.3 Konzepte aus professionellen Plattformen (adaptiert, kein 1:1)

- **Challonge** — minimalistischer, bracket-first Baum mit direkter Inline-Ergebniseingabe an der Paarung. → Übernahme: Ergebnis-Ansicht als kompakte Spielkarten, Ergebnis direkt an der Karte, kein großes Formular.
- **Toornament** — Match-Seiten, aus denen der Baum automatisch fortschreitet; Check-in/Result-Schritte. → Übernahme: Ergebnis gespeichert ⇒ Sieger/Verlierer automatisch weitergeleitet (bereits in 6.1 angelegt, in 6.2 im Baum sichtbar machen).
- **Tournify** — Erstellung, Rundenfortschritt und ergebnisgetriebene Updates an einem Ort, mobile-web-first. → Übernahme: KO-Cockpit mit 3 Ansichten (Planung/Baum/Ergebnisse), responsive.
- **MeinTurnierplan** — automatische Tabellen (Zuschauer rechnen nicht selbst), einbettbar, Assistenten-Link-Ergebniseingabe, läuft auf Handy/Tablet. → Übernahme: vollständige Gesamttabelle (Jeder-gegen-jeden) überall identisch; Baum vor Turnierbeginn vollständig sichtbar.

Quellen: [MeinTurnierplan Hilfe](https://meinturnierplan.de/help.php?setlang=en) · [MeinTurnierplan About](https://www.meinturnierplan.de/about.php?setlang=en) · [Best online bracket makers (Sofascore)](https://www.sofascore.com/news/the-best-online-bracket-makers) · [Tournament manager software 2026 (Gitnux)](https://gitnux.org/best/tournament-manager-software/).

## A.4 Migrations- & Sicherheitslage
- `home_seed`/`away_seed` (6.1 M3) und RPC (6.1 M4) sind produktiv vorhanden. Die 6.2-Defekte D1–D4 sind **rein code-seitig** → voraussichtlich **keine neue Migration** nötig (Phase I-Vorgabe). Falls Bambini-„ohne Wertung" einen persistenten Schalter braucht, zuerst Ableitung aus Altersklasse/`playFormat` prüfen, bevor eine Migration erwogen wird.
- 6.1-Sicherheit bleibt unangetastet: RBAC/RLS/atomare RPC/Versionsprüfung/Schutz gespielter Spiele/keine doppelten Ligapaarungen/kein Vereinsduell in CL-Ligaphase.

## A.5 Umsetzungsreihenfolge (fundamentzuerst, dann UI)
1. **H** Zeitplanung (D1+D2) — isoliert, testbar, Produktions-Schmerzpunkt. *(migrationsfrei)*
2. **G** Zentraler Qualifikationsstatus (D3) + Reproduktionstest. *(migrationsfrei)*
3. **E** Vollständige Jeder-gegen-jeden-Gesamttabelle in allen Ansichten.
4. **B** Modusabhängige Navigation (Admin + öffentlich, konsistent, ein KO-Einstieg).
5. **C** Öffentlicher Endrunden-Baum vor Turnierbeginn (alle Formate, nur veröffentlicht).
6. **F** Professionelles KO-Cockpit (Planung/Baum/Ergebnisse) + grafischer responsiver Baum.
7. **D** PDF-Synchronisierung aus derselben Datenquelle.
8. **I** Gemeinsame Daten-/Darstellungslogik konsolidieren; 6.1-Sicherheit verifizieren.
9. **J** Vollständige Abnahme (echte Browser-E2E, Screenshots, PDFs).

Begründung der Reihenfolge: H und G sind die zentralen, von allen Views gemeinsam genutzten Berechnungen (Phase I verlangt eine gemeinsame Logik), daher zuerst — obwohl im Spec-Text später gelistet. UI-Phasen (B/C/F/D) bauen darauf auf.
