# Release 7.1.1 Hotfix – Scope-Matrix (verbindlich)

**Branch:** `fix/release-7-1-1-hotfix-bambini-pdf-modes` · **PR #151** (Draft)  
**Exact HEAD:** `e1db7db76444b7593a5ae6ccef8ba50068fd842b`  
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
| **Partner-/Sponsoren-Audit systemweit** | **PASS (technik)** | `PARTNER-SPONSOR-REGRESSION.md` · 14 Partner · 109 Zuordnungen |
| **JAKO/KSK Logo-Darstellung** | **PASS (technik, Display)** | Remap + Same-Origin-KSK + scoped Well; DB-URL JAKO nur Vorschlag |
| CI + Preview | **PASS** | HEAD `e1db7db` · Preview `9a1kqj8ki` · `CxnaqRqKZ9UViVxo12koRtRfXDd7` |
| Owner-Browser KO / Live-Prognose / Partner | OWNER-PENDING | – |

## Offen

- Owner-Browser-Abnahme
- Dauerhafte JAKO-`logo_url` in DB nur mit Owner-Freigabe (`JAKO-LOGO-URL-VORSCHLAG.md`)
- Merge/Prod-Deploy nicht freigegeben
