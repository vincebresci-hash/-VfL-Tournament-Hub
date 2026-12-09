# Release 7.1.1 Hotfix – Scope-Matrix (verbindlich)

**Branch:** `fix/release-7-1-1-hotfix-bambini-pdf-modes` · **PR #151** (Draft)  
**Exact HEAD:** `f38ce1098395e45042e138716c9861ffd5dd9ca2`  
**Preview:** https://vf-l-tournament-11renor66-briefscan-s-projects.vercel.app  
**Gesamtstatus:** **TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**  
**Feature-Freeze:** aktiv

| Anforderung | Status | Nachweis |
|---|---|---|
| Default ohne ET = direkt Elfmeter | PASS (technik) | Extra-Time / Penalty-UI |
| Admin ET-Konfiguration | PASS (technik) | Spielparameter |
| ET / Pause 00:00 / Zuletzt beendet | PASS (technik) | bestehende Checks |
| Session-Bind / Reset / PDF 14/14 | PASS | `PDF-ABNAHMEMATRIX.md` |
| CI Supabase Port-Stabilität | PASS | `start-local-supabase.sh` |
| P0 Öffentliche Prognosezeiten | PASS (technik) | `PUBLIC-SCHEDULE-PROGNOSIS-P0.md` |
| Partner-/Sponsoren-Audit + Logo-Display | PASS (technik) | `PARTNER-SPONSOR-REGRESSION.md` · Remaps erhalten |
| **U14 / Spielreihenfolge Liga vor KO** | **PASS (technik)** | `U14-SCHEDULE-ORDER-REGRESSION.md` · `match-center-checks` |
| U14 produktive KO-Datumszeilen | **OPEN** | Datenkorrektur-Vorschlag, keine Mutation |
| Owner-Browser | OWNER-PENDING | – |

## Offen

- Owner-Abnahme U14 Live/Helfer/Public
- Optionale DB-Korrektur KO-Datum U14 (Freigabe)
- Merge/Prod-Deploy nicht freigegeben
