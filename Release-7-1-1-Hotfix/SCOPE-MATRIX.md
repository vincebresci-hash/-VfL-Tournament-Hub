# Release 7.1.1 Hotfix – Scope-Matrix (verbindlich)

**Branch:** `fix/release-7-1-1-hotfix-bambini-pdf-modes` · **PR #151** (Draft)  
**Exact HEAD:** `3f0324e9d292014f01c5f1042adc667c07713477`  
**Immutable Preview:** `dpl_AuVP7gPkyfKFuLxVwUwyChaP1JUb` / `1bju5et1v` READY  
**Gesamtstatus:** **BLOCKED – Extra-Time Apply auf shared DB ausstehend**  
**Feature-Freeze:** aktiv

Legende: PASS / FAIL / OPEN / BLOCKED

| Anforderung | Status | Implementierungsnachweis | Testnachweis | Migration | Owner |
|---|---|---|---|---|---|
| Helfer-Zugang Mehrfach Link/QR | PASS | Exchange ohne Consume | E2E + PG | – | Preview |
| Session-Bind absolut = Token | PASS | RPC bind `session.expires_at:=token.expires_at`; resolve `token_*` | PG Session-Bind + Apply-Verify | **applied** `…190000` | Preview Browser |
| Countdown HH:MM:SS | PASS | `HelperAccessValidity` | Unit + UI | – | Preview |
| Admin Zugang Restlaufzeit | PASS | `HelperTokenPanel` | Code | – | Preview |
| Mobile Feldüberschrift Kontrast | PASS | `h1 text-white` | Code | – | Preview |
| Mobile Reset-Button Kontrast | PASS | `resetButton` white on live | Code | – | Preview |
| Desktop Dark Isolation | PASS | `[data-helper-theme]` | Design fix | – | Preview |
| Uhr stoppt 00:00 | PASS | `formatRegulationClock` | Unit | – | Preview |
| Kein Auto-Ende / Auto-Start | PASS | Clock never finishes; start gated | Code | – | – |
| Entscheidungsbereich bei 00:00 | PASS | `data-helper-decision-panel` | Code | – | Preview |
| Formale Verlängerung (Period) | BLOCKED | App gated (`extra-time.ts`, Button nur bei Config); Prepared SQL | Isoliert PG Extra-Time 25/25 | prepared `…200000` | Freigabe Apply |
| Elfmeterschießen KO | PASS | `decided_by=penalties` + UI | Finish + PG | – | Preview |
| KO-Siegerweitergabe | PASS | Finish-RPC | bestehende Tests | – | – |
| Helfer/Admin/Bambini Reset | PASS | Reset RPCs | PG + E2E | applied `…160000` | Isoliert |
| Nächstes Spiel | PASS | MatchPanel next | E2E | – | Preview |
| Weitere Spiele 4 + Expand | PASS | `data-helper-further-matches` | E2E | – | Preview |
| Endrunde Labels/Feeder | PASS | `knockoutRoundLabel` | Code | – | Preview |
| Feldfortschritt Mein Spielfeld | PASS | `data-helper-field-progress` | Code | – | Preview |
| Turnierfortschritt gesamt | PASS | `data-helper-tournament-progress`; public match read only | Unit progress | – | Preview |
| Zuletzt beendet | PASS | last completed + `i. E.` | Code | – | Preview |
| Desktop 2-Spalten | PASS | `lg:grid-cols-2` | Code | – | Preview |
| 4 Wettbewerbsmodi | PARTIAL | Bambini/RR/KO/CL; ET gated bis Apply | E2E | – | – |
| PDF 14/14 + Owner-Abnahmen | PASS | erhalten | Owner | – | – |
| CI / Immutable Preview | PASS | CL+Inbox+E2E+Vercel `48160093*` | `3f0324e` | – | – |
| Reset-Migration verify | PASS | tip vor Apply `…160000` | migration list | applied | – |
| Session-Bind Apply verify | PASS | tip `…190000`; inventory/U7/U15 unchanged | `SESSION-BIND-MIGRATION-APPLY.md` | applied | – |

## Explizit nicht freigegeben

- Extra-Time Apply (`PREPARED-…200000`)  
- Merge / Prod-Deploy  
- U7/U15 Auto-Reset · U13 · 7.1.2  

## Verlängerung

Ohne Apply bleibt UI gated (kein Button). Nach Freigabe: Backup → Apply nur Extra-Time → Config `tournaments.extra_time_minutes` setzen. Siehe `EXTRA-TIME-MIGRATIONS-PREFLIGHT.md`.
