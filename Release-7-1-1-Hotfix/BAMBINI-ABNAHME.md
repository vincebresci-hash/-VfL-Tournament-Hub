# Release 7.1.1 Hotfix – Bambini-Abnahme

## Technische Ursache (behoben im Code)

Draft Bambini war UI-only; Preview/Generate erforderten `draft === saved`; Apply schrieb `competition_format` nicht. Migration war bereits produktiv.

## Implementierter Workflow

1. Bambini im Wettbewerbsmodus wählen (Entwurf)
2. „Vorschau erstellen“ aktiv (auch wenn gespeichert noch Gruppenphase/CL≠Bambini)
3. „Spielplan übernehmen“ persistiert Begegnungen + `competition_format='bambini'`, entfernt resultlose KO-Zeilen
4. Reload → gespeicherter Modus Bambini
5. Danach klassische Parameter-/Schedule-Ops; Scoring bleibt serverseitig aus

## Scoring-Guards (bestehend, erneut geprüft)

| Schicht | Status |
|---|---|
| `tournamentScoringEnabled` / `resolveTournamentMode` | EXISTS – `competition_format='bambini'` → no-scoring |
| Admin live actions | EXISTS – blockt Scoring |
| Helper live actions | EXISTS – `helperTournamentScoringEnabled` |
| Schedule result mutations | EXISTS – `schedule-actions` nutzt `tournamentScoringEnabled` |
| Live UI | EXISTS – Tabellen/KO/Scores ausgeblendet |

## E2E-Checkliste

| # | Schritt | Status |
|---|---|---|
| Unit: Draft-Preview-Gates + Persist-Guard + Board-Wiring | PASS (`test:bambini-workflow-711`) |
| 1–7 | Konfigurieren → Vorschau → Übernehmen | PASS Playwright (`release-7-1-1-bambini.spec`) |
| 8–10 | Reload / gespeicherter Modus | PASS Playwright |
| 11–12 | Spieluhr / Scoring-Reject | NOT RUN (Guards EXIST) |
| 13–14 | Live / PDF ohne Wertung | NOT RUN |
| 15 | Legacy-Bambini-Regression | NOT RUN (0 prod `bambini` rows vor Hotfix) |
| Moduswechsel ohne Spielplan | PASS (E2E seed startete als groups-knockout) |
| Moduswechsel mit Ergebnissen blockiert | PARTIAL (CL-Block Guard PASS unit) |
| Owner Walkthrough | OWNER-PENDING |

## UI-Hinweise

- Bambini-spezifischer Hilfetext (keine CL-/Gruppen-Zwangsformulierung)
- Deaktivierte Buttons mit konkretem Grund (`aria-describedby` + sichtbarer Hinweis)
