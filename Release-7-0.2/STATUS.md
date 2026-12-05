# Release 7.0.2 – Team Identity Visual Consistency

Stand: 2026-12-05 · Branch `fix/release-7-0-2-team-identity-visual-consistency`  
Verifizierter Feature-/E2E-HEAD: `d01fe5f2954b9a5ace2511b3fa1da98c1414e7a2`  
Basis: `24123a905285bc1b99e1d6cb7292e28cf3a588b6`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/144

## Phasen

| Phase | Status | Hinweis |
| --- | --- | --- |
| 1 Normannia Datenkorrektur | **DONE** | 1 Prod-Zeile; siehe `DATA-CORRECTION-NORMANNIA.md` |
| 2 RLS/`club_public_identity` | **DONE** | lokal/CI only; siehe `SECURITY.md` |
| 3 Team Identity | **DONE** | keine Merge-über-Namen bei distinct club_ids |
| 4 Card/Detail Design | **DONE** | KSK 4:3 Landscape auf Start+Cards+Detail; siehe `DESIGN.md` |
| 5 Regression | **DONE** | lokal + CI CL/PG17/Inbox/E2E PASS @ `d01fe5f` (+ Docs-Tip CI) |
| 6 Runtime Logs | **LIMITATION** | Vercel Login nicht verfügbar |
| 7 Draft-PR / Preview | **DONE** | Draft #144; Pflicht-CI green; Preview SSO |

## Nicht im Scope / verboten

- Weitere produktive Daten-UPDATEs / Mass-Cleanup / Normannia Re-UPDATE
- Prod-Migration apply / Deploy / Merge / Push main
- U14 Schedule-Änderungen / Square-KSK-Originale ersetzen / Standardbilder ändern
- Neue Keys / Restore / Release-7.1-Naming

## Wartend

**Produktions-Freigabe** für Merge, Prod-Migration und Deploy.
