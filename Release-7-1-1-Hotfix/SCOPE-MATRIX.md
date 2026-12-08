# Release 7.1.1 Hotfix – Scope-Matrix (verbindlich)

**Branch:** `fix/release-7-1-1-hotfix-bambini-pdf-modes` · **PR #151** (Draft)  
**Code-Stand dieser Matrix:** nach diesem Push (siehe STATUS Exact HEAD)  
**Gesamtstatus:** **BLOCKED – Session-Bind Apply auf shared DB ausstehend**

Legende: PASS / FAIL / OPEN / BLOCKED

| Anforderung | Status | Nachweis | Migration | Owner |
|---|---|---|---|---|
| Helfer-Zugang Mehrfach Link/QR | PASS (Code/E2E) | Exchange ohne Consume; e2e helper flow | – | Preview |
| Session-Bind absolut = Token | BLOCKED | Prepared RPC-only; isoliert PG PASS | prepared `…190000` | Freigabe Apply |
| Countdown HH:MM:SS | PASS | `HelperAccessValidity` | – | Preview |
| Admin Zugang Restlaufzeit | PASS | `HelperTokenPanel` | – | Preview |
| Mobile Feldüberschrift Kontrast | PASS | `h1 text-white` | – | Preview |
| Mobile Reset-Button Kontrast | PASS | `resetButton` white on live | – | Preview |
| Desktop Dark Isolation | PASS | `[data-helper-theme]` only | – | Preview |
| Uhr stoppt 00:00 | PASS | `formatRegulationClock` helper | – | Preview |
| Kein Auto-Ende / Auto-Start | PASS | Clock never finishes; start gated | – | – |
| Entscheidungsbereich bei 00:00 | PASS | `data-helper-decision-panel` | – | Preview |
| Formale Verlängerung (Period) | OPEN | Keine ET-Period-Architektur in DB | ggf. neu | Scope freeze / später |
| Elfmeterschießen KO | PASS | `decided_by=penalties` + UI | – | Preview |
| KO-Siegerweitergabe | PASS | bestehende Finish-RPC | – | – |
| Helfer/Admin/Bambini Reset | PASS | Reset RPC applied `…160000` | applied | Isoliert |
| Nächstes Spiel Karte | PASS | MatchPanel next | – | Preview |
| Weitere Spiele 4 + Expand | PASS | `data-helper-further-matches` | – | Preview |
| Endrunde Labels/Feeder | PASS | `knockoutRoundLabel` + feeders | – | Preview |
| Feldfortschritt | PASS | `data-helper-field-progress` | – | Preview |
| Turnierfortschritt gesamt | OPEN | Nur Feldfortschritt; keine feldübergreif. Writes | – | optional |
| Zuletzt beendet | PASS | last completed card | – | Preview |
| Desktop 2-Spalten | PASS | `lg:grid-cols-2` | – | Preview |
| 4 Wettbewerbsmodi Regeln | PARTIAL | Bambini/RR/KO/CL Finish; ET OPEN | – | – |
| PDF 14/14 | PASS | Owner PASS erhalten | – | – |
| Bisherige Owner-Abnahmen | PASS | PDF/Bambini/Bilder | – | – |
| CI / Immutable Preview | PENDING | nach Push | – | – |

## Explizit nicht freigegeben / nicht getan

- Session-Bind Apply shared DB  
- Merge / Prod-Deploy  
- U7/U15 Auto-Reset  
- U13 / 7.1.2  

## Verlängerung – technische Notwendigkeit

Es existiert nur **Anzeige-Overtime** (Uhr über Dauer). Keine konfigurierbaren ET-Minuten, kein Period-State, kein „Verlängerung starten“-RPC. Formale Verlängerung erfordert separates Migrations-/Config-Preflight und ist **OPEN** (nicht als PASS markiert).
