# Release 7.1.1 Hotfix – Bambini-Abnahme

## Owner-Workflow-Abnahme

| Schritt | Status |
|---|---|
| Wettbewerbsmodus Bambini auswählen | **PASS** (Owner) |
| Spielplanvorschau erstellen | **PASS** (Owner) |
| Spielplan übernehmen | **PASS** (Owner) |
| Wettbewerbsmodus speichern | **PASS** (Owner) |

**Bambini-Workflow-Owner-Abnahme: PASS**

Technische Unit-, Integration- und E2E-Nachweise bleiben getrennt dokumentiert (unten).

## Technische Ursache (behoben im Code)

Draft Bambini war UI-only; Preview/Generate erforderten `draft === saved`; Apply schrieb `competition_format` nicht. Migration war bereits produktiv (`20261207121000`).

## Implementierter Workflow

1. Bambini im Wettbewerbsmodus wählen (Entwurf)
2. „Vorschau erstellen“ aktiv (auch wenn gespeichert noch Gruppenphase/CL≠Bambini)
3. „Spielplan übernehmen“ persistiert Begegnungen + `competition_format='bambini'`, entfernt resultlose KO-Zeilen
4. Reload → gespeicherter Modus Bambini
5. Danach klassische Parameter-/Schedule-Ops; Scoring bleibt serverseitig aus

## Priority-2 / Unit / E2E

| Anforderung | Suite | Status |
|---|---|---|
| Draft → Vorschau → Übernehmen → Reload | `test:bambini-workflow-711` + Playwright E2E | PASS |
| Spielstart / Uhr / Pause / Fortsetzen / Ende | `test:bambini-priority2-711` | PASS |
| Öffentliche Live ohne Ergebnisse | Priority-2 + E2E (`hideScores`) | PASS (unit); E2E-Kernworkflow PASS |
| PDF ohne Ergebnisfelder / Tabellen / KO | Priority-2 + Matrix `bambini-*` | PASS |
| Server/API Reject unerlaubter Ergebnisänderungen | Priority-2 | PASS |
| Legacy-Bambini (null + age/playFormat) | Priority-2 | PASS |
| Moduswechsel mit bestehenden Ergebnissen | Priority-2 (`RESULTS_EXIST`) | PASS |
| Speichern / Neuladen Timing-Werte | E2E | PASS (CI) |
| Keine produktiven Schreibtests | — | PASS (nur Seed/CI) |

## Verbleibende E2E-Lücken (ehrlich)

| Lücke | Bewertung |
|---|---|
| Volle Live-Steuerung (Start/Pause/Ende) im Playwright-E2E gegen Seed ohne startbares Match | **NOT RUN** in E2E — abgedeckt durch Priority-2 Units |
| Produktiv-Turnier Bambini End-to-End Schreibtest | **NOT RUN** (Constraint) |

## Scoring-Guards

| Schicht | Status |
|---|---|
| `tournamentScoringEnabled` / `resolveTournamentMode` | PASS |
| Admin live actions | PASS |
| Helper live actions | PASS (`code: "bambini"`) |
| Schedule result mutations | PASS |
| Live UI | PASS – Tabellen/KO/Scores ausgeblendet |
