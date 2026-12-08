# Release 7.1.1 Hotfix – Scope-Matrix (verbindlich)

**Branch:** `fix/release-7-1-1-hotfix-bambini-pdf-modes` · **PR #151** (Draft, MERGEABLE)  
**Exact HEAD:** `470cc471815e52a2ace3de204f40faeb6b90e702`  
**Immutable Preview:** `dpl_5kpKtKdgin8rjQH265hR4RoFTDEW` / `3is1u5sq1` READY  
**Gesamtstatus:** **BLOCKED – Session-Bind Apply auf shared DB ausstehend**

Legende: PASS / FAIL / OPEN / BLOCKED

| Anforderung | Status | Implementierungsnachweis | Testnachweis | Commit | Migration | Owner |
|---|---|---|---|---|---|---|
| Helfer-Zugang Mehrfach Link/QR | PASS (Code) | Exchange ohne Consume; URL-Strip dokumentiert | E2E helper flow | `470cc47` | – | Preview |
| Session-Bind absolut = Token | BLOCKED | Prepared RPC-only `PREPARED-…190000` | Isoliert PG 180/180 | `3ddb6cf`+ | prepared `…190000` | Freigabe Apply |
| Countdown HH:MM:SS | PASS | `HelperAccessValidity` | Unit + UI | `0b5a59b`+ | – | Preview |
| Admin Zugang Restlaufzeit | PASS | `HelperTokenPanel` | Code | `0b5a59b`+ | – | Preview |
| Mobile Feldüberschrift Kontrast | PASS | `h1 text-white` | Code | `3ddb6cf` | – | Preview |
| Mobile Reset-Button Kontrast | PASS | `resetButton` white on live | Code | `3ddb6cf` | – | Preview |
| Desktop Dark Isolation | PASS | `[data-helper-theme]` only | Design regression fix | `c79dbf1`+ | – | Preview |
| Uhr stoppt 00:00 | PASS | `formatRegulationClock` helper | Unit + Code | `3ddb6cf` | – | Preview |
| Kein Auto-Ende / Auto-Start | PASS | Clock never finishes; start gated | Code | `3ddb6cf` | – | – |
| Entscheidungsbereich bei 00:00 | PASS | `data-helper-decision-panel` | Code | `3ddb6cf` | – | Preview |
| Formale Verlängerung (Period) | OPEN | Keine ET-Period-Architektur in DB | – | – | ggf. neu | Scope freeze |
| Elfmeterschießen KO | PASS | `decided_by=penalties` + UI | bestehende Finish | – | – | Preview |
| KO-Siegerweitergabe | PASS | bestehende Finish-RPC | bestehende Tests | – | – | – |
| Helfer/Admin/Bambini Reset | PASS | Reset RPC | PG + E2E | `cb74b63`+ | applied `…160000` | Isoliert |
| Nächstes Spiel Karte | PASS | MatchPanel next | E2E | `470cc47` | – | Preview |
| Weitere Spiele 4 + Expand | PASS | `data-helper-further-matches` | E2E „Weitere Spiele“ | `470cc47` | – | Preview |
| Endrunde Labels/Feeder | PASS | `knockoutRoundLabel` + feeders | Code | `3ddb6cf` | – | Preview |
| Feldfortschritt | PASS | `data-helper-field-progress` | Code | `3ddb6cf` | – | Preview |
| Turnierfortschritt gesamt | OPEN | Nur Feldfortschritt; keine feldübergreif. Writes | – | – | – | optional |
| Zuletzt beendet | PASS | last completed card | Code | `3ddb6cf` | – | Preview |
| Desktop 2-Spalten | PASS | `lg:grid-cols-2` | Code | `3ddb6cf` | – | Preview |
| 4 Wettbewerbsmodi Regeln | PARTIAL | Bambini/RR/KO/CL Finish; ET OPEN | E2E Bambini/Control | – | – | – |
| PDF 14/14 | PASS | Matrix + Owner | Owner PASS | – | – | – |
| Bisherige Owner-Abnahmen | PASS | PDF/Bambini/Bilder | Owner | – | – | – |
| CI / Immutable Preview | PASS | CL+Inbox+E2E+Vercel | Runs `48147675*` | `470cc47` | – | – |
| SSR Cookie-Crash Fix | PASS | Cookie refresh nur Exchange-Route | E2E | `ea72938` | – | – |
| Reset-Migration verify | PASS | local=remote tip `…160000` | `supabase migration list` | – | applied | – |

## Explizit nicht freigegeben / nicht getan

- Session-Bind Apply shared DB  
- Merge / Prod-Deploy  
- U7/U15 Auto-Reset  
- U13 / 7.1.2  
- Formale Verlängerungs-Migration  

## Verlängerung – technische Notwendigkeit

Es existiert nur **Anzeige-Overtime** (Uhr über Dauer). Keine konfigurierbaren ET-Minuten, kein Period-State, kein „Verlängerung starten“-RPC. Formale Verlängerung erfordert separates Migrations-/Config-Preflight und ist **OPEN** (nicht als PASS markiert). Feature-Freeze: keine neue ET-Architektur in diesem Hotfix ohne separate Freigabe.
