# Release 7.1.1 Hotfix – Bambini-Abnahme

## Technische Ursache (behoben im Code)

Draft Bambini war UI-only; Preview/Generate erforderten `draft === saved`; Apply schrieb `competition_format` nicht. Migration war bereits produktiv.

## Implementierter Workflow

1. Bambini im Wettbewerbsmodus wählen (Entwurf)
2. „Vorschau erstellen“ aktiv (auch wenn gespeichert noch Gruppenphase/CL≠Bambini)
3. „Spielplan übernehmen“ persistiert Begegnungen + `competition_format='bambini'`, entfernt resultlose KO-Zeilen
4. Reload → gespeicherter Modus Bambini
5. Danach klassische Parameter-/Schedule-Ops; Scoring bleibt serverseitig aus

## Priority-2 Abdeckung

| Anforderung | Suite | Status |
|---|---|---|
| Draft → Vorschau → Übernehmen → Reload | `test:bambini-workflow-711` + Playwright E2E | PASS |
| Spielstart / Uhr / Pause / Fortsetzen / Ende | `test:bambini-priority2-711` (countdown + helper/admin RPC wiring) | PASS |
| Öffentliche Live ohne Ergebnisse | Priority-2 + E2E-Assertions (`hideScores`, kein Tabellen/KO-Nav) | PASS (unit); E2E erweitert |
| PDF ohne Ergebnisfelder / Tabellen / KO / Platzierungen | Priority-2 + Matrix `bambini-*` | PASS |
| Server/API Reject unerlaubter Ergebnisänderungen | Priority-2 (`tournamentScoringEnabled`, admin/helper/schedule) | PASS |
| Legacy-Bambini (null + age/playFormat) | Priority-2 | PASS |
| Moduswechsel mit bestehenden Spielen/Ergebnissen | Priority-2 (`decidePersistenceGuard`, `RESULTS_EXIST`) | PASS |
| Speichern / Neuladen / unveränderte Timing-Werte | E2E `#duration`/`#break` nach Apply | PASS (CI E2E); lokal Chromium ggf. nachinstallieren |
| Keine produktiven Schreibtests | — | PASS (nur Seed/CI) |

## Scoring-Guards

| Schicht | Status |
|---|---|
| `tournamentScoringEnabled` / `resolveTournamentMode` | PASS |
| Admin live actions | PASS |
| Helper live actions | PASS (`code: "bambini"`) |
| Schedule result mutations | PASS |
| Live UI | PASS – Tabellen/KO/Scores ausgeblendet |

## Owner Walkthrough

OWNER-PENDING (kein Merge/Deploy ohne Freigabe).
