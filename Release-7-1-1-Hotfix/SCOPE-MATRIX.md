# Release 7.1.1 Hotfix – Scope-Matrix (verbindlich)

**Branch:** `fix/release-7-1-1-hotfix-bambini-pdf-modes` · **PR #151** (Draft)  
**Exact HEAD:** `d81e3c504eba5f1a3a04eb1f69811b249c2ab2fb`  
**Gesamtstatus:** **TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**  
**Feature-Freeze:** aktiv

| Anforderung | Status | Nachweis |
|---|---|---|
| Default ohne ET = direkt Elfmeter | PASS (technik) | `extra_time_minutes` NULL → Penalty-UI |
| Admin ET-Konfiguration | PASS (technik) | Spielplan → Spielparameter |
| ET-Migration ↔ Admin/Helfer | PASS (technik) | save + helper read + RPC |
| Bei ET zuerst ET, dann Elfmeter | PASS (technik) | `showPenaltyEntry` / `!canStartExtraTime` |
| Pause bei 00:00 aus | PASS (technik) | `pauseAllowed` |
| Zuletzt beendet offiziell + n.E. | PASS (technik) | `formatMatchResultLabel`; Bambini „Beendet“ |
| Session-Bind / Reset / PDF 14/14 | PASS | unverändert · `PDF-ABNAHMEMATRIX.md` |
| CI local Supabase Port-Stabilität | PASS | `start-local-supabase.sh` + E2E/Inbox green |
| **P0 Öffentlicher Spielplan Prognose/Sortierung** | **PASS (technik)** | `PUBLIC-SCHEDULE-PROGNOSIS-P0.md` · Engine + Live-Gate + Checks |
| **Partner-/Sponsoren-Audit systemweit** | **PASS (technik)** | `PARTNER-SPONSOR-REGRESSION.md` · 14 Partner · 109 Zuordnungen · Logos 13/14 HTTP 200 |
| CI + Preview | **PASS** | HEAD `d81e3c5` · Preview `85sokssnn` · `dpl_DzBbBTRHa5gE3YUUoUx65ft1Ur5M` |
| Owner-Browser KO / Live-Prognose / Partner | OWNER-PENDING | – |

## Offen

- Owner-Browser-Abnahme (Live-Prognose vor Start, Partnerlogos inkl. JAKO 403 / KSK-Kontrast)
- JAKO externes Logo HTTP 403 (Daten, kein Code-Fix ohne Logo-Austausch)
- Merge/Prod-Deploy nicht freigegeben
