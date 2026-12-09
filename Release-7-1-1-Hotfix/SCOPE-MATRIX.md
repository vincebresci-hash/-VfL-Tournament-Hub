# Release 7.1.1 Hotfix – Scope-Matrix (verbindlich)

**Branch:** `fix/release-7-1-1-hotfix-bambini-pdf-modes` · **PR #151** (Draft)  
**Gesamtstatus:** **TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**  
**Feature-Freeze:** aktiv

Legende: PASS / FAIL / OPEN / BLOCKED

| Anforderung | Status | Implementierungs-/Testnachweis | Migration |
|---|---|---|---|
| Helfer-Zugang Mehrfach Link/QR | PASS | E2E + PG helper/session contracts | – |
| Session-Bind absolut = Token | PASS | applied `…190000` | applied |
| Admin QR/Link 30 Min erneut abrufbar | PASS (technik) | sealed HttpOnly cookie + tests | keine |
| Mobile Kontraste + Design-Isolation | PASS (technik) | helper panel h1 ink | – |
| Weitere Spiele Layout | PASS (technik) | HelperFieldBoard UpcomingRow | – |
| Uhr 00:00 + Entscheidung | PASS | helper decision panel; Pause bei Expiry ausgeblendet | – |
| Formale Verlängerung | PASS (technik) | Admin Spielparameter + helper ET-first + RPC | applied `…200000` |
| ET-Default ohne Config = direkt Elfmeter | PASS | NULL `extra_time_minutes` → penalties UI | – |
| Admin ET-Konfiguration | PASS (technik) | Spielplan → Spielparameter | keine |
| Elfmeterschießen nach ET bei Gleichstand | PASS (technik) | showPenaltyEntry erst wenn !canStartExtraTime | – |
| Zuletzt beendet inkl. n.E. | PASS (technik) | `formatMatchResultLabel`; Bambini „Beendet“ | – |
| Reset / PDF 14/14 / 4 Modi | PASS | unverändert erhalten | – |
| CI + Preview | OPEN | nach Push | – |
| Owner-Browser KO-Abnahme | OWNER-PENDING | – | – |

## Offen

- Owner-Browser-Abnahme
- Merge/Prod-Deploy nicht freigegeben
