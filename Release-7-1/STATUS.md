# Release 7.1 – Status

Stand: 2026-03-05  
Branch: `feat/release-7-1-smart-tournament-control`  
Basis: `origin/main` = `dd9305e` (nach Prod 7.0.5 Merge `d3ecfaa`, Deploy `8315750248`)

## Ergebnis

- **Phase A implementiert** — Control HQ unter `/admin/turniere/[id]/steuerung`
- **Phase B Kern implementiert** — Helper-Tokens (Hash-only) + Live-Scoring (Interim ≠ Official)
- **Phase C implementiert** — Smart Zeitmanagement (Prognose, Countdown, bestätigte Verschiebung)
- **Phase D implementiert** — Konflikterkennung + regelbasierter Smart Assistant (ohne KI, nur mit Bestätigung anwendbar)
- **Phase E implementiert** — Live-Nachrichten mit Zielgruppen-Isolation (öffentlich / Helfer / ein Feld), Entwurf-first, kein Auto-Publish
- **Phase F implementiert** — Abnahme-Gates, CL-18-Team/3-Feld-Simulation (offline), Concurrency-Vertrag, Screenshots, GO/NO-GO
- **Technisches Votum:** GO für Draft Preview / Owner Preview · **NO-GO** für Merge / Prod-Migration / Prod-Deploy ohne Freigabe (`TECHNICAL-GO-NO-GO.md`)
- **Kein Merge / kein Prod-Deploy / keine Prod-Migration** (Freigabe ausstehend)
- Draft PR: [#149](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149) (`isDraft=true`, HEAD `4316c6a`)
- CI Final HEAD: **PASS** (Typecheck/CL, PG17, Inbox SQL, e2e, Vercel)
- Vercel Preview: https://vf-l-tournament-hub-git-feat-releas-aee040-briefscan-s-projects.vercel.app (**Ready** — Owner Preview zur Abnahme freigegeben)

## Phasenfortschritt

| Phase | Status | Commit | Hinweis |
|-------|--------|--------|---------|
| Inventar | DONE | — | Schema/RPC/RLS/Token/Realtime kartiert |
| Docs A–F Suite | DONE | `5b3462f` | MASTERPLAN…HANDOVER |
| 7.1A Control HQ | DONE | `344043d` | Metriken, Felder, Realtime+Polling, Responsive, Nav |
| 7.1B Helper + Live Scoring | **CORE DONE** | `b374524` | Anwendungsschicht umgesetzt; Migrationen nur lokal/CI, nicht auf Prod |
| 7.1C Zeitmanagement | **DONE** | `d78ae2c` | Prognose-Engine, Countdown, Admin-Bestätigung (predict-only / confirm-reschedule) |
| 7.1D Konflikte + Assistant | **DONE** | `9395202` | Regelbasierter Detektor, Lösungsvorschläge mit Impact-Vorschau, Apply nur mit `confirmed: true` |
| 7.1E Live Messages | **DONE** | `cbeac66` | Audience-Isolation (public/helpers/fields), Entwurf-first, Verspätungs-Entwurf, Leak-Tests |
| 7.1F Abnahme + Gates | **DONE (technisch, mit BLOCKED-Punkten)** | `138d2c9` | Gates grün; PG/RLS lokal BLOCKED; CI/Preview auf PR #149 |
| Draft PR + GO/NO-GO | **DRAFT PR + CI PASS** | `4316c6a` | [#149](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149) · Owner Preview Ready · siehe `TECHNICAL-GO-NO-GO.md` |

## Phase A – Abnahme kurz

- Route `/steuerung` mit Chrome-Nav „Steuerung“
- Kennzahlen: Gesamt/Live/Geplant/Beendet/Felder/Ohne Feld
- Feldübersicht aller Felder + Unassigned-Board
- `LiveAutoRefresh` Connection-Status + 45s Polling-Fallback
- Desktop/Tablet/Mobile Grid (`md`/`xl`)
- VfL Tokens (`brand-yellow`/`brand-blue`/navy)
- Bambini-Hinweis ohne Scoring
- Test: `npm run test:release7-1-hq` PASS
- `tsc --noEmit` PASS

## Phase B – Kern (implementiert)

Migrationen (bereits im Repo, **nur lokal/CI anwenden**):

- `20261206120000_release_7_1_match_live_control.sql`
- `20261206120500_release_7_1_control_audit.sql`
- `20261206121000_release_7_1_helper_tokens.sql`

Anwendungsschicht:

- **Typen/Mapping:** `TournamentMatchRecord` + `TournamentMatchRow` um Live-Felder erweitert (`liveHomeScore`, `liveAwayScore`, Penalties, `actualStartedAt/EndedAt`, `pausedAt`, `pauseTotalSeconds`, `predictedKickoffAt`, `rowVersion`); `mapMatch` mappt sie, `rowVersion` default `1`.
- **Interim ≠ Official:** `src/lib/control/live-score-display.ts` (`displayScoreForLiveCard`, `officialScoresOnly`). Live-Karte zeigt Zwischenstand, Beendet nur offizielles Ergebnis. Tabellen/KO lesen weiterhin nur `completed` + offizielle Scores. `LiveMatchCard` nutzt die Anzeige-Funktion.
- **Helper-Tokens:** `src/lib/control/helper-tokens.ts` (Krypto aus `@/lib/cancellations/tokens`, Cookie `vfl_helper_session`, Standard-Gültigkeit 12 h), `helper-session.ts` (server-only; HttpOnly, Secure in Prod, SameSite=Lax, path=/; Rate-Limit in-memory).
- **Admin-Actions:** `src/lib/db/helper-token-actions.ts` (ausstellen/erneuern/widerrufen/alle deaktivieren/listen). Klartext-Token nur einmal in der Antwort, in der DB nur der Hash (RPCs).
- **Helper-Aktionen:** `src/lib/db/helper-live-actions.ts` (Start, Zwischenstand, Pause/Fortsetzen, Beenden) per Service-Role, nur serverseitig; Session-Cookie → Hash → RPC. Nach Beenden eines Gruppenspiels best-effort `fillChampionsLeagueKnockoutQualifiers`. Bambini: Scoring-Mutation serverseitig abgelehnt.
- **Exchange-API:** `POST /api/helper/exchange` (Rate-Limit, Formatprüfung, Hash, RPC, Cookie, kein Logging des Tokens).
- **Seiten:** `/helper` (Token aus `?token=` wird sofort aus der URL entfernt), `/helper/feld/[fieldId]` (große Touch-Bedienung, `LiveAutoRefresh`, ehrlicher Offline-Hinweis, Bambini nur Status/Zeit).
- **Admin-UI:** `HelperTokenPanel` auf `/admin/turniere/[id]/steuerung` (erstellen, erneuern, widerrufen, alle deaktivieren, QR, Link kopieren, Drucken).

Tests:

- `npm run test:release7-1-live` PASS
- `npm run test:release7-1-helper` PASS
- `npm run test:release7-1-hq` PASS
- `tsc --noEmit` PASS, ESLint (neue/geänderte Dateien) PASS

Bekannte Grenzen (bewusst, Phase B Kern):

- Die CL-Qualifier-Befüllung nach Helfer-Finish läuft im Request-Kontext ohne Admin-Session und ist best-effort; die Admin-Aktion „KO befüllen“ bleibt der verlässliche Retry.
- Rate-Limit für den Token-Exchange ist pro Serverinstanz (in-memory), Defense-in-Depth zusätzlich zum 256-Bit-Token.
- Bambini „Spiel beenden“ übernimmt den serverseitigen Stand (0:0) ohne Wertungsanzeige.
- Noch offen: Verifikation der Migrationen gegen lokale Postgres (Phase F), Zeitmanagement (C), Konflikte (D), Live-Messages (E).

## Phase C – Zeitmanagement (DONE)

Keine neue Migration (nutzt `predicted_kickoff_at`, `actual_*`, `paused_at`, `pause_total_seconds`, `row_version` aus Phase B; Audit best-effort in `tournament_control_audit`).

- **Prognose-Engine:** `src/lib/control/time-predictions.ts` (rein, keine I/O, `now` als Parameter). Pro Spiel: `plannedKickoff`, `predictedKickoff`, `actualStart`, `delayMinutes`, `predictedEnd`. `scheduledAt` bleibt immer der unveränderte Plan.
- **Knock-on:** Verzug auf einem Feld schiebt spätere **geplante** Spiele desselben Felds (Lücken im Plan werden aufgefangen, andere Felder bleiben unberührt). `live`/`completed` werden nie verschoben; laufende Spiele enden frühestens „jetzt“, Pausen verlängern das Ende. Prognostiziertes Turnierende = Maximum aller prognostizierten Enden. Optionale Verzugs-Overrides pro Feld/Spiel. Anzeige-Helfer (Europe/Berlin) über `formatBerlinClock`/`isoToBerlinParts`.
- **Countdown:** `src/lib/control/match-countdown.ts` — Restzeit aus `actualStartedAt + Dauer + pause_total (+ laufende Pause)`, Server-Zeitbasis (`serverClockOffsetMs`). Liefert nur Rest/Überzeit; **kein Auto-Finish**. UI: `MatchCountdown` (Helper-Feldansicht + Control HQ).
- **Bestätigtes Anwenden (kein stilles Umschreiben):** `proposePredictedScheduleShifts(model)` (nur `scheduled`, Prognose ≠ Plan). Server-Action `applyPredictedScheduleShiftsAction(tournamentId, matchIds, expectedVersions, mode)` in `src/lib/db/control-time-actions.ts`: `requireScheduleManage` → Abschluss-Sperre (`requireEditableTournament`) → Planer `time-shift-apply.ts` (serverseitig neu berechnet, `row_version` je Spiel, live/completed/cancelled werden abgelehnt). Standard `predict-only` schreibt **nur** `predicted_kickoff_at`; `confirm-reschedule` darf zusätzlich `scheduled_at` nur für `scheduled`-Spiele ändern. Schreibvorgang mit Status- und Versions-Guard; Audit best-effort.
- **UI:** `ControlTimePanel` auf `/admin/turniere/[id]/steuerung`: Geplant · Prognose · Tatsächlich, Verzug/nächster Anstoß pro Feld, Prognose Turnierende (Berlin), Live-Countdown, Buttons „Vorhersagen aktualisieren“, „Vorhersagen übernehmen“ (predict-only) und separat „Spielplan verschieben…“ mit expliziter Bestätigung (Dialog).
- **Tests:** `npm run test:release7-1-time` PASS (Knock-on, Live/Completed nie in Vorschlägen, `scheduledAt` unverändert, Countdown ohne Auto-Finish, Planer-/Action-Verträge). `tsc --noEmit` PASS, ESLint (neue/geänderte Dateien) PASS.

Bekannte Grenzen: Das Anwenden schreibt Spiel für Spiel mit Versions-Guard (keine DB-Transaktion über alle Spiele); bei Konflikt wird abgebrochen und die Anzahl bereits angewendeter Spiele gemeldet. Prognosen werden bei Aktualisieren/Refresh neu berechnet (kein Dauer-Tick). Kein Prod-Apply der Migrationen.

## Phase D – Konflikte + Smart Assistant (DONE)

Keine neue Migration, keine Prod-Änderung. Regelbasiert, **keine kostenpflichtige KI**.

- **Typen:** `src/lib/control/conflicts/types.ts` — `ConflictSeverity` (`critical|warning|hint`), `ConflictIssue`, `SolutionProposal` mit Impact-Vorschau (`affectedMatchIds` + Einträge mit von → nach).
- **Detektor:** `detect-conflicts.ts` (rein, `now` als Parameter, nutzt die Prognose-Engine aus 7.1C):
  - *critical:* Überschneidung live/geplant auf demselben Feld (Zeitfenster), Team doppelt eingeplant, laufendes Spiel ohne Feld
  - *warning:* Verzug > Schwelle (Standard 10 Min), Ruhezeit unter `minimum_rest_minutes`, Prognose-Turnierende nach Zeitlimit (Turnierende `end_time`, wenn gesetzt)
  - *hint:* große Lücke auf einem Feld, anstehendes geplantes Spiel ohne Feld
- **Vorschläge:** `propose-solutions.ts` — pro Konflikt 0–N Lösungen: `set_predicted_kickoffs` (nur Prognose), `confirm_reschedule_scheduled`, `assign_field` (nur bei genau einem freien Feld), `flag_for_admin` (nur Information, nie anwendbar). Vorschläge betreffen **nur `scheduled`-Spiele**; Paarungen, offizielle Ergebnisse und beendete/laufende Spiele sind nicht darstellbar. Jeder Vorschlag hat einen Fingerprint der konkreten Änderungen.
- **Apply-Planer:** `apply-plan.ts` (rein) — verlangt `confirmed === true`, re-detektiert auf frischen Daten, lehnt veraltete Vorschauen (Fingerprint/`row_version`) und nicht erlaubte Aktionen ab.
- **Server-Actions:** `src/lib/db/control-assistant-actions.ts`
  - `previewAssistantSolutionAction` — `requireScheduleManage`, lädt frisch, **revalidiert** (re-detect) und liefert die frische Vorschau
  - `applyAssistantSolutionAction` — Bestätigungs-Flag zuerst, `requireScheduleManage`, Abschluss-Sperre, **Revalidierung vor dem Schreiben**, nur `predicted_kickoff_at` / `scheduled_at` (nur `scheduled`) / `field_id` (nur wenn aktuell `null`); je Spiel Status- und `row_version`-Guard, Abbruch beim ersten Konflikt; Audit best-effort in `tournament_control_audit`
- **UI:** `ControlAssistantPanel` auf `/admin/turniere/[id]/steuerung` — Konflikte nach Schweregrad, aufklappbare Vorschläge mit Auswirkung, Bestätigungs-Checkbox vor „Änderung anwenden“, Erfolg-/Fehlermeldung.
- **Tests:** `npm run test:release7-1-conflicts` PASS (Feldüberschneidung kritisch, Team-Doppelbuchung, Verzug/Ruhezeit/Zeitlimit, Hinweise, Vorschläge berühren nie completed/live/Ergebnisse/Paarungen, Apply ohne `confirmed` abgelehnt, Revalidierung im Apply-Pfad). `test:release7-1-hq|live|helper|time` PASS, `tsc --noEmit` PASS, ESLint (neue/geänderte Dateien) PASS.

Bekannte Grenzen: Apply schreibt Spiel für Spiel (keine DB-Transaktion über mehrere Spiele); bei Konflikt wird abgebrochen und die Anzahl bereits angewendeter Spiele gemeldet. Ruhezeit-/Zeitlimit-/Doppelbuchungs-Konflikte werden nur gemeldet („Manuell prüfen“), nicht automatisch gelöst. Phase E/F nicht Teil dieses Commits (Phase E: siehe unten).
## Bestand Prod (unverändert, READ-ONLY)

Supabase `ogopebvpojuvheimzged` — keine Writes aus diesem Release-Zweig ohne Freigabe.

## Phase E – Live Messages (DONE)

Migration (**nur lokal/CI anwenden, nicht auf Prod ohne Freigabe**): `supabase/migrations/20261206122000_release_7_1_live_messages.sql`.

- **Tabelle `tournament_live_messages`:** Kategorie `delay|info|emergency|helper|system`, Zielgruppe `public|helpers|fields` (`field_id` Pflicht genau bei `fields`, CHECK + Trigger „Feld gehört zum Turnier“), Status `draft|published|withdrawn` (`withdrawn_at` genau bei `withdrawn`), `pinned`, `publish_at`, `expires_at`, optionale Flags `surface_live` (Standard `true`) und `surface_arena` (Standard `false`, nur Vorbereitung für Arena 7.2 – **keine TV-Oberfläche**).
- **RLS:** Anon/Besucher lesen nur `audience = public AND status = published AND withdrawn_at IS NULL AND (publish_at IS NULL OR publish_at <= now()) AND (expires_at IS NULL OR expires_at > now())`. Admin-Verwaltung (alle Zielgruppen/Status) nur mit `schedule.manage` ODER `tournaments.manage`. Anon hat nur `SELECT`. Realtime-Publication wird nur ergänzt, wenn sie existiert (RLS gilt auch für Realtime → kein Leak von Helfer-/Feld-Nachrichten).
- **Typen/Sanitizing:** `src/types/live-messages.ts` (voller Datensatz + schmale DTOs `PublicLiveMessage` ohne Zielgruppe/Feld/Autor und `HelperLiveMessage`), `src/lib/control/live-message-sanitize.ts` (reiner Text via `sanitize-html` mit leerer Tag-Liste; Skripte/Tags/Attribute/URLs/Steuer- und Bidi-Zeichen entfernt, Längenlimit 120/1000; Validierung der Enums und Zielgruppe↔Feld).
- **Sichtbarkeit (rein):** `src/lib/control/live-message-visibility.ts` — öffentlich / Helfer (public + helpers + **nur das eigene Feld**) / Sortierung (angeheftet zuerst, dann neueste). Wird zusätzlich zur RLS im Code angewendet, weil ein angemeldeter Admin sonst über die Admin-Policy Entwürfe auf der öffentlichen Seite lesen würde.
- **Queries:** `src/lib/db/live-message-queries.ts` — `listPublicForTournament` (explizite Spalten ohne `field_id`/`audience`/Autor, filtert `audience=public`, `published`, nicht zurückgezogen; kein Service-Role), `listForHelper({tournamentId, fieldId})` (server-only, Service-Role, Kontext aus der validierten Helfer-Session, nicht aus der URL), `listForAdmin` (RBAC-geprüft).
- **Actions:** `src/lib/db/live-message-actions.ts` — Vorschau, Erstellen (immer **Entwurf**), Bearbeiten, Veröffentlichen (explizit, auch geplant per `publish_at`), Zurückziehen (mit Bestätigung, bleibt im Verlauf, erneut veröffentlichbar), Anheften, Ablauf setzen/entfernen, Entwurf löschen (nur Entwürfe). Autorisierung `requireLiveMessagesManage` (`tournaments.manage` ODER `schedule.manage`), Session-Client + RLS (kein Service-Role).
- **Verspätungs-Entwurf:** `draftDelayMessageFromPrediction(tournamentId)` + reiner Textbaustein `live-message-draft.ts`. Erstellt **ausschließlich einen Entwurf** aus der serverseitig berechneten Prognose (ab 5 Min Verzug), veröffentlicht **nie** automatisch. Button „Draft Verspätungs-Hinweis“ im `ControlTimePanel`.
- **UI:** `LiveMessagesPanel` auf `/admin/turniere/[id]/steuerung` (Formular, Vorschau mit ehrlicher Sichtbarkeitsangabe, Gruppen Veröffentlicht/Entwürfe/Verlauf, Veröffentlichen/Zurückziehen/Anheften/Ablauf/Löschen). Öffentliche Live-Seite `/live/[publicId]`: `LiveMessagesBanner` (nur öffentliche, angeheftete zuerst). Helferseite `/helper/feld/[fieldId]`: `HelperMessages` (public + Helfer + eigenes Feld).
- **Aktualisierung:** `LiveAutoRefresh` hat die Option `watchMessages` (Postgres-Changes auf `tournament_live_messages`, nur auf der veröffentlichten Live-Seite); die Helferseite lädt serverseitig alle 30 s neu (Helfer-/Feld-Nachrichten erreichen anon-Realtime nie).
- **Leak-Tests:** `npm run test:release7-1-messages` PASS — Sanitizer, Validierung, Sichtbarkeitsmatrix (Entwurf/zurückgezogen/abgelaufen/geplant/andere Felder/anderes Turnier), öffentliches DTO ohne Scoping-Felder, Migration-RLS-Vertrag (Anon-Policy erwähnt weder `helpers` noch `fields`, keine Anon-Schreibrechte), Quellcode-Verträge (öffentliche Query ohne Helfer/Feld, Live-Seite lädt nie `listForHelper`/`listForAdmin`, kein `dangerouslySetInnerHTML`, Aktionen ohne Auto-Publish/Service-Role). `tsc --noEmit` PASS.

Bekannte Grenzen: Migration vor dem Deploy anwenden (sonst zeigt die Live-Seite schlicht keine Nachrichten, das Panel meldet „Migration ausstehend“; die Realtime-Option fällt bei fehlender Tabelle auf Polling zurück). Die 7.1-Migrationen liegen chronologisch nach dem aktuellen Schema-Stand (`20261206…` nach `20261205…`). Keine Arena/TV-Anzeige (7.2), kein Prod-Apply.

## Phase F – Abnahme + Gates (DONE, technisch)

Lauf am 2026-12-05 auf `feat/release-7-1-smart-tournament-control`, Node 24, Windows. Details/Checkliste: `ABNAHME.md`. Verdikt: `TECHNICAL-GO-NO-GO.md`.

### Technische Gates

| Gate | Ergebnis | Detail |
|------|----------|--------|
| `npx tsc --noEmit` | **PASS** | 0 Fehler |
| `npm run lint` (voll) | **PASS** | 0 Fehler, 5 Warnungen (alle vorbestehend, keine in Release-7.1-Dateien) |
| `npm run build` | **PASS** | Platzhalter-`NEXT_PUBLIC_SUPABASE_URL/ANON/PUBLISHABLE_KEY/SITE_URL`; `/helper`, `/helper/feld/[fieldId]`, `/api/helper/exchange` im Routenbaum |
| `test:release7-1-hq` / `-live` / `-helper` / `-time` / `-conflicts` / `-messages` | **PASS** | je 1/1 |
| `test:release7-1-cl-sim` (neu) | **PASS** | 4/4 (CL-18/3-Feld, klassisch, Bambini, Finish-Concurrency-Vertrag) |
| Regression `test:release7` / `-design` / `-0-4` / `-0-5` | **PASS** | 5 / 10 / 5 / 4 |
| Regression `test:nav` / `schedule-consistency` / `live-display-name` | **PASS** | 7 / 18 / 1 |
| Regression `test:cl-public` + 10 weitere CL-Suiten | **PASS** | cl-public 16, advanced 11, scenarios 14, edit 9, club 11, ko-seeding 5, no-dup-pairings 9, club-identity 15, team-numbering 11, ko-placeholders 7, ko-timetable 5, ko-persistence 10 |
| PostgreSQL / RLS / echte RPC-Concurrency | **BLOCKED** | Docker-Daemon läuft nicht (`dockerDesktopLinuxEngine` fehlt), `supabase`-CLI nicht installiert; Migrationen **nie** gegen Postgres ausgeführt |
| Playwright-E2E gegen Supabase-Stack | **BLOCKED / SKIPPED** | gleicher Grund; für 7.1 existiert zudem noch keine E2E-Spec und der Workflow `release-7-e2e.yml` listet den 7.1-Branch nicht |
| Vercel Preview / CI auf Final HEAD | **OFFEN** | noch kein Draft PR / Push |

### CL-18-Team / 3-Feld-Simulation (offline, rein)

`src/lib/control/release-7-1-cl-sim-checks.ts` + `scripts/tests/release-7-1-cl-sim.test.mjs` (`npm run test:release7-1-cl-sim`). Synthetische Daten, keine DB, keine Uhr (`now` explizit).

- **CL 18 Teams / 3 Felder:** 36 Ligaspiele (Kreismethode, jedes Team genau 4×, keine Wiederholung) + 7 KO-Platzhalter. Prüft Control-HQ-Modell (Baseline + Mitte), Zeitprognose mit Knock-on **nur auf dem verspäteten Feld** (Feld 1: 10 Min Spätstart + 5 Min Pause → 12 Min Verzug, durch Planlücken bis zum Finale abgebaut), nur `scheduled` in Verschiebungsvorschlägen, `live` nie verschiebbar, veraltete `row_version` abgelehnt, Konflikterkennung (Live-Überlauf, injizierte Feldüberschneidung + Team-Doppelbuchung, Sortierung critical zuerst), bestätigte Prognosen lösen die Überschneidung, Assistent ohne `confirmed` / mit veraltetem Fingerprint abgelehnt, **Interim ≠ Official** (Live-Karte zeigt Zwischenstand, Tabelle zählt nur `completed`, Interim ändert Tabelle nie), Nachrichten-Isolation über 3 Felder.
- **Klassisch Gruppen + KO (Mini):** 2 Gruppen × 3 Teams, 2 Felder; Spätstart innerhalb/außerhalb der Planlücke; Tabelle nur offiziell.
- **Bambini:** `bambini-no-scoring`-Modus, kein Score/Tabelle/KO/Ergebnis in Navigation + HQ, Zeit-/Konfliktlogik weiterhin aktiv, serverseitiger Scoring-Guard (Quelltext: vor RPC, fail-closed).
- **Concurrency-Vertrag (Quelltext-SQL):** `finish_live_match_result` und `helper_finish_match` — `FOR UPDATE` → idempotenter `completed`-Pfad (`idempotent: true`, schreibt nichts) → `row_version`-Vergleich (`40001`) → `UPDATE … WHERE row_version = expected` → `NOT FOUND` ⇒ `40001`; Feld-Scope vor Idempotenz; Abschluss-Sperre; Interim wird beim Finish geleert; `helper_set_live_score` lehnt `completed` ab und schreibt nie offizielle Scores; App mappt `40001` → `conflict`. **Kein Ersatz** für einen echten Zwei-Sessions-Test auf Postgres.

### Screenshots

`Release-7-1/screens/` (Desktop 1440×900, Tablet 820×1180, Mobile 390×844), erzeugt mit `capture-screens.mjs` (Playwright-Chromium gegen `next dev` auf `localhost:3000`, Platzhalter-Supabase, keine Netzwerk-Schreibzugriffe):

- **Echte App-Route:** `/helper` (`r71-helper-entry-REAL-ROUTE-*`).
- **Echte Komponenten + synthetische Daten** (temporäre Harness-Route, nicht committet): Control HQ CL-18 + Bambini, Helper-Feldansicht CL + Bambini, Live-Karten Zwischenstand vs. offiziell.
- **Nicht als echte Route möglich** (Supabase-Stack fehlt): `/admin/turniere/[id]/steuerung` (Login/RBAC), `/helper/feld/[fieldId]` (Session), `/live/[publicId]` (DB). Die Panels Zeit/Assistent/Nachrichten/Helfer-Token der Admin-Seite sind daher **nicht** abgebildet.

### Funde

- `next dev` schreibt `AGENTS.md` um (Überschriftenebene) und hinterlässt `.next/dev/types`, das `tsc`/`next build` nach Entfernen der Harness-Route bricht. Das Capture-Skript räumt `.next/dev` auf; `AGENTS.md` wurde per `git checkout` zurückgesetzt (nicht Teil des Commits).
- Der Detektor meldet einen Live-Überlauf in den nächsten geplanten Slot desselben Felds korrekt als `critical` (Feldüberschneidung), bis die Prognose bestätigt (`predicted_kickoff_at`) wurde — gewolltes Verhalten.

## Nächster Schritt

1. Draft PR öffnen (Eltern-Agent), CI laufen lassen; CI/Workflow um den 7.1-Branch und die 7.1-Migrationen erweitern (PG/RLS + Playwright DTM auf Wegwerf-Supabase-Stack).
2. Owner Preview mit echten Daten **nur** nach Anwenden der vier 7.1-Migrationen auf einer Preview-/Wegwerf-DB (nie Prod).
3. Merge, Prod-Migration und Prod-Deploy ausschließlich nach ausdrücklicher Owner-Freigabe.
