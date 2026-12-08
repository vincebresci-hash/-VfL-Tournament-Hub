# Release 7.1.1 Hotfix – Scope-Matrix (verbindlich)

**Branch:** `fix/release-7-1-1-hotfix-bambini-pdf-modes` · **PR #151** (Draft)  
**Exact HEAD:** `c78cf308809da3973eee7780f76395137aa394cc`  
**Gesamtstatus:** **TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**  
**Feature-Freeze:** aktiv

Legende: PASS / FAIL / OPEN / BLOCKED

| Anforderung | Status | Implementierungs-/Testnachweis | Migration |
|---|---|---|---|
| Helfer-Zugang Mehrfach Link/QR | PASS | E2E + PG helper/session contracts | – |
| Session-Bind absolut = Token | PASS | `SESSION-BIND-MIGRATION-APPLY.md` + PG contracts | applied `…190000` |
| Countdown/Admin-Ablauf ident | PASS | UI + helper token tests | – |
| Admin QR/Link 30 Min erneut abrufbar | PASS (technik) | sealed HttpOnly AES-GCM cookie, MM:SS, multi-entry upsert, revoke/renew/logout invalidate; Node tests | keine |
| Mobile Kontraste + Design-Isolation | PASS (technik) | `.bg-helper-panel h1` → `--helper-panel-ink` + `-webkit-text-fill-color` | – |
| Weitere Spiele Layout | PASS (technik) | Uhr einzeilig, Logo/Name \| VS \| Name/Logo, expand z-index | – |
| Uhr 00:00 + Entscheidungsbereich | PASS | control/helper tests + E2E | – |
| Formale Verlängerung | PASS (technik) | `helper_start_extra_time`, ET state, reset clear | applied `…200000` |
| Elfmeterschießen / KO-Siegerweitergabe | PASS | existing finish + penalties tests | – |
| Reset (Helfer/Admin/Bambini) | PASS | PG contracts + E2E | applied `…160000` |
| Nächstes/Weitere Spiele (4+expand) | PASS | E2E + layout fix | – |
| Endrunde-Darstellung | PASS | code + tests | – |
| Feldfortschritt | PASS | helper UI + code | – |
| Gesamtturnierfortschritt | PASS | helper progress logic + code | – |
| Zuletzt beendet | PASS | helper board | – |
| Responsive 2-Spalten | PASS | helper layout + E2E | – |
| Alle 4 Wettbewerbsmodi | PASS/Teilabhängig Regeln | Bambini/RR/KO/CL flows + ET nur KO | – |
| PDF-Matrix 14/14 | PASS | `artifacts/pdf/matrix-summary.json` status PASS, 14/14 | – |
| CI + Preview | PASS | CL+Inbox+E2E+Vercel am HEAD `c78cf30` | – |
| Owner-Browser Visuals (Light/Dark Device) | OWNER-PENDING | Preview bereit; authentifizierte Helper-Screenshots Owner | – |

## Offen (nicht technisch blockierend)

- Owner-Browser-Abnahme für QR-Reload/Kontrast/Weitere Spiele/Zugang/Verlängerung
- Merge/Prod-Deploy explizit nicht freigegeben
