# Release 7.1.1 Hotfix – Scope-Matrix (verbindlich)

**Branch:** `fix/release-7-1-1-hotfix-bambini-pdf-modes` · **PR #151** (Draft)  
**Gesamtstatus:** **TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**  
**Feature-Freeze:** aktiv

Legende: PASS / FAIL / OPEN / BLOCKED

| Anforderung | Status | Implementierungs-/Testnachweis | Migration |
|---|---|---|---|
| Helfer-Zugang Mehrfach Link/QR | PASS | E2E + PG helper/session contracts | – |
| Session-Bind absolut = Token | PASS | `SESSION-BIND-MIGRATION-APPLY.md` + PG 205/205 | applied `…190000` |
| Countdown/Admin-Ablauf ident | PASS | UI + helper token tests | – |
| Mobile Kontraste + Design-Isolation | PASS | bestehende Fixes + CI | – |
| Uhr 00:00 + Entscheidungsbereich | PASS | control/helper tests + E2E | – |
| Formale Verlängerung | PASS (technik) | `helper_start_extra_time`, ET state, reset clear, 25 ET checks | applied `…200000` |
| Elfmeterschießen / KO-Siegerweitergabe | PASS | existing finish + penalties tests | – |
| Reset (Helfer/Admin/Bambini) | PASS | PG contracts + E2E | applied `…160000` |
| Nächstes/Weitere Spiele (4+expand) | PASS | E2E | – |
| Endrunde-Darstellung | PASS | code + tests | – |
| Feldfortschritt | PASS | helper UI + code | – |
| Gesamtturnierfortschritt | PASS | helper progress logic + code | – |
| Zuletzt beendet | PASS | helper board | – |
| Responsive 2-Spalten | PASS | helper layout + E2E | – |
| Alle 4 Wettbewerbsmodi | PASS/Teilabhängig Regeln | Bambini/RR/KO/CL flows + ET nur KO | – |
| PDF-Matrix 14/14 | PASS | Owner-PASS erhalten | – |
| CI + Preview | PASS | CL+Inbox+E2E+Vercel am HEAD 80010f2 | – |

## Offen (nicht technisch blockierend)

- Owner-Browser-Abnahme für Zugang/Verlängerung/Visuals
- Merge/Prod-Deploy explizit nicht freigegeben

