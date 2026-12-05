# Release 7.1 – Status

Stand: 2026-03-05  
Branch: `feat/release-7-1-smart-tournament-control`  
Basis: `origin/main` = `dd9305e` (nach Prod 7.0.5 Merge `d3ecfaa`, Deploy `8315750248`)

## Ergebnis

- **Phase A implementiert** — Control HQ unter `/admin/turniere/[id]/steuerung`
- **Phase B Kern implementiert** — Helper-Tokens (Hash-only) + Live-Scoring (Interim ≠ Official)
- **Phase C implementiert** — Smart Zeitmanagement (Prognose, Countdown, bestätigte Verschiebung)
- **Kein Merge / kein Prod-Deploy / keine Prod-Migration** (Freigabe ausstehend)
- Draft PR: noch nicht

## Phasenfortschritt

| Phase | Status | Commit | Hinweis |
|-------|--------|--------|---------|
| Inventar | DONE | — | Schema/RPC/RLS/Token/Realtime kartiert |
| Docs A–F Suite | DONE | `5b3462f` | MASTERPLAN…HANDOVER |
| 7.1A Control HQ | DONE | `344043d` | Metriken, Felder, Realtime+Polling, Responsive, Nav |
| 7.1B Helper + Live Scoring | **CORE DONE** | `feat(release-7.1B)` | Anwendungsschicht umgesetzt; Migrationen nur lokal/CI, nicht auf Prod |
| 7.1C Zeitmanagement | **DONE** | `feat(release-7.1C)` | Prognose-Engine, Countdown, Admin-Bestätigung (predict-only / confirm-reschedule) |
| 7.1D Konflikte + Assistant | PENDING | — | |
| 7.1E Live Messages | PENDING | — | |
| 7.1F Abnahme + Gates | PENDING | — | |
| Draft PR + GO/NO-GO | PENDING | — | |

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

- `20260305120000_release_7_1_match_live_control.sql`
- `20260305120500_release_7_1_control_audit.sql`
- `20260305121000_release_7_1_helper_tokens.sql`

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

## Bestand Prod (unverändert, READ-ONLY)

Supabase `ogopebvpojuvheimzged` — keine Writes aus diesem Release-Zweig ohne Freigabe.

## Nächster Schritt

Phase D: Konflikte + Assistant — nach Review von Phase C (nicht Teil dieses Commits).
