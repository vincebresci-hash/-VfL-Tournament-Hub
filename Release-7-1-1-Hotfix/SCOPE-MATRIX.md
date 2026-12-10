# Release 7.1.1 Hotfix – Scope-Matrix (verbindlich)

**Branch:** `fix/release-7-1-1-hotfix-bambini-pdf-modes` · **PR #151** (Draft)  
**Exact HEAD:** `d958891a464ae9af9bdfa031911ff524922e274f`  
**Preview:** https://vf-l-tournament-949y88bc2-briefscan-s-projects.vercel.app  
**Gesamtstatus:** TECHNISCH TEIL-GO · OWNER-PENDING  
**Feature-Freeze:** aktiv

| Anforderung | Status | Nachweis |
|---|---|---|
| Default ohne ET = direkt Elfmeter | PASS (technik) | Extra-Time / Penalty-UI |
| Admin ET-Konfiguration | PASS (technik) | Spielparameter |
| ET / Pause 00:00 / Zuletzt beendet | PASS (technik) | bestehende Checks |
| Session-Bind / Reset / PDF 14/14 | PASS | `PDF-ABNAHMEMATRIX.md` |
| CI Supabase Port-Stabilität | PASS | `start-local-supabase.sh` |
| P0 Öffentliche Prognosezeiten | PASS (technik) | `PUBLIC-SCHEDULE-PROGNOSIS-P0.md` |
| Partner-/Sponsoren-Audit + Logo-Display | PASS (technik) | `PARTNER-SPONSOR-REGRESSION.md` |
| U14 / Spielreihenfolge Liga vor KO | PASS (technik) | `U14-SCHEDULE-ORDER-REGRESSION.md` |
| U14 produktive KO-Datumszeilen | PASS | `U14-SCHEDULE-DATA-CORRECTION.md` |
| **U8 Nachmittag KO-Zeiten RCA** | **PASS (RCA)** | `U8-SCHEDULE-ORDER-REGRESSION.md` · Korrektur **OPEN** |
| Systemweite Schedule-Audit | PASS (read-only) | `SYSTEMWIDE-SCHEDULE-DATA-AUDIT.md` |
| **Multi-Field Helper Access (Code)** | **PASS (CI)** | `MULTI-FIELD-HELPER-ACCESS.md` |
| Multi-Field Helper Migration Remote | **STOP / Freigabe** | `…150000` not on remote |
| CI Exact HEAD `d958891` | PASS | typecheck/lint/build/CL/PG17/inbox/E2E/Vercel |
| Owner-Browser | OWNER-PENDING | – |

## Offen

- Owner-Freigabe U8 KO `scheduled_at` (4 Zeilen) + optional U10 Feld-Overlap
- Owner-Freigabe Remote-Apply `20261210150000`
- Owner-Browser-Abnahme
- Merge/Prod-Deploy nicht freigegeben
