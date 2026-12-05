# Release 7.1 – SMART TOURNAMENT CONTROL – Masterplan

Stand: 2026-03-05  
Basis: `origin/main` = `dd9305e` (docs nach Merge `d3ecfaa` / Prod Release 7.0.5, Deploy `8315750248`)  
Branch: `feat/release-7-1-smart-tournament-control`  
Repo: `vincebresci-hash/-VfL-Tournament-Hub`  
Prod: https://vf-l-tournament-hub.vercel.app · Supabase `ogopebvpojuvheimzged` (READ-ONLY bis Freigabe)

## Ziel

Integrierte Smart-Tournament-Steuerung: Control HQ, feldbezogene Helper-QR, Live-Scoring mit Interim-vs-Official, Zeitmanagement, regelbasierter Konflikt-Assistent, Live-Nachrichten — ohne 7.2 (Arena/TV) und ohne 7.3.

## Harte Sicherheitsregeln

- Bestehende App/Infra wiederverwenden; kein neues Supabase/Vercel-Projekt; keine neuen API-Kosten
- Keine Secrets in Git/Logs/Docs; Credentials wiederverwenden
- Keine produktiven Datenänderungen; Migrationen nur lokal/CI bis Freigabe
- Kein Merge / Prod-Deploy ohne Freigabe
- Kein Regen produktiver Spielpläne; keine Änderung produktiver Scores; kein DB-Restore
- Tests nur auf isolierten Test-DBs/Daten
- RLS/RBAC/Completed-Locks nicht umgehen
- 7.2/7.3 nicht vorziehen

## Phasen (sequentiell)

| Phase | Inhalt | Exit |
|-------|--------|------|
| **Docs** | MASTERPLAN → HANDOVER | Commit |
| **A** | Control HQ (Metriken, Felder, Realtime+Polling, Responsive, VfL DS) | Tests + Commit + STATUS |
| **B** | Helper-Tokens (Hash-only) + Live-Scoring (Interim ≠ Official) | Tests + Commit + STATUS |
| **C** | Zeitmanagement (planned/predicted/actual, Countdown, Knock-on) | Tests + Commit + STATUS |
| **D** | Konflikte + Smart Assistant (regelbasiert, Confirm+Audit) | Tests + Commit + STATUS |
| **E** | Live-Messages (Audiences, kein Leak, Struktur für 7.2) | Tests + Commit + STATUS |
| **F** | Abnahme (Formate, Security, CL 18/3 Felder E2E, Regression, Gates, Screenshots) | Draft PR + GO/NO-GO |

## Inventar-Kern (Ist)

- `tournament_matches`: `status` scheduled|live|completed|cancelled; `home_score`/`away_score` = offiziell; **keine** Interim-Spalten
- Felder: `tournament_fields`
- Scoring heute: Admin `saveMatchResultAction` / KO → sofort `completed`
- Tokens: `secure_access_tokens` (application-gebunden) — **nicht** feldgeeignet → neue Helper-Token-Tabelle
- Realtime: `tournament_matches` + `tournaments` in `supabase_realtime`; `LiveAutoRefresh` + 45s Polling
- RBAC: `schedule.manage`, `results.manage`, `tournaments.manage`
- Completed-Lock: Trigger `reject_completed_tournament_match_mutation`
- Bambini: abgeleitet (`bambini-no-scoring`) — kein Scoring/Tabellen/KO
- Design: `--brand-yellow`, `--brand-blue`, Navy/Surface in `globals.css`

## Architekturentscheidungen

1. **Additive Migrationen** nur; lokale/CI-Anwendung; Prod erst nach Freigabe
2. **Interim ≠ Official**: `live_home_score` / `live_away_score` (+ Penalties live) getrennt von `home_score`/`away_score`; Standings/KO nur nach bestätigtem Finish
3. **Helper-Tokens**: eigene Tabelle `tournament_helper_tokens` (tournament+field, Hash-only, TTL, revoke/renew/disable-all); Session-Cookie nach Exchange; Token aus URL strippen
4. **Keine Service-Role im Browser**; kein Anon-Write auf Match-Tabellen; Writes nur über authz’d SECURITY DEFINER RPCs / Server Actions
5. **Optimistic concurrency** (`row_version`) + atomare Finish-RPC
6. **Zeit**: Original `scheduled_at` bleibt; Predictions separat; Admin bestätigt Schedule-Shifts; nie auto-move von gestarteten/finished Matches
7. **Assistant**: rein regelbasiert; Apply nur mit Confirm + Revalidate + Audit; keine Pairing-/Ergebnis-/Completed-Änderungen
8. **Messages**: Audience-Trennung; interne nie in Public APIs/Realtime

## Nicht-Ziele (explizit)

- Arena / TV-Mode (7.2)
- Weitere 7.3-Features
- Bezahlte KI / externe LLM-APIs
- Produktive Migrationen ohne Freigabe

## Abschluss

Draft PR, volles CI auf Final HEAD, Vercel Preview, Screenshots, Migration/Rollback-Docs, technisches GO/NO-GO, Owner Preview — **warten auf Freigabe**. Kein Merge/Prod-Deploy.
