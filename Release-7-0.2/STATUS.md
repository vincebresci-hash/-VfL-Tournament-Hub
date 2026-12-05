# Release 7.0.2 – Team Identity Visual Consistency

Stand: 2026-12-05 · Branch `fix/release-7-0-2-team-identity-visual-consistency`  
HEAD: `9e1aff6db058bcdb2d265842cb4b52295372f338`  
Basis: `24123a905285bc1b99e1d6cb7292e28cf3a588b6`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/144

## Phasen

| Phase | Status | Hinweis |
| --- | --- | --- |
| 1 Normannia Datenkorrektur | **DONE** | 1 Prod-Zeile; siehe `DATA-CORRECTION-NORMANNIA.md` |
| 2 RLS/`club_public_identity` | **DONE** | lokal/CI only; siehe `SECURITY.md` |
| 3 Team Identity | **DONE** | keine Merge-über-Namen bei distinct club_ids |
| 4 Card Design | **DONE** | einheitliches 4:3; siehe `DESIGN.md` |
| 5 Regression | **DONE** | lokal + CI CL/PG17/Inbox/E2E PASS |
| 6 Runtime Logs | **LIMITATION** | Vercel Login nicht verfügbar |
| 7 Draft-PR / Preview | **DONE** | Draft #144; Pflicht-CI green; Preview SSO |

## Nicht im Scope / verboten

- Weitere produktive Daten-UPDATEs / Mass-Cleanup
- Prod-Migration apply / Deploy / Merge / Push main
- U14 Schedule-Änderungen / Original-Grafik-Assets
- Neue Keys / Restore / Release-7.1-Naming

## Wartend

**Produktions-Freigabe** für Merge, Prod-Migration und Deploy.
