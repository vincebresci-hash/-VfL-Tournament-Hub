# Release 7.1.1 Hotfix – Scope-Matrix (verbindlich)

**Branch:** `fix/release-7-1-1-hotfix-bambini-pdf-modes` · **PR #151** (Draft)  
**Exact HEAD:** `c7b23553e09e874fe6b652e135ef71a12f1bb77b`  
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
| Session-Bind / Reset / PDF 14/14 | PASS | unverändert |
| CI + Preview | PASS | HEAD `c7b2355` |
| Owner-Browser KO | OWNER-PENDING | – |

## Offen

- Owner-Browser-Abnahme  
- Merge/Prod-Deploy nicht freigegeben
