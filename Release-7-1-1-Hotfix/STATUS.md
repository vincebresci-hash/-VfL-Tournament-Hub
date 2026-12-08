# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Exact HEAD: *(wird nach Push/CI in diesem Dokument auf den finalen SHA gesetzt)*  
Immutable Preview: *(ID-verifiziert nach Deploy)*  
Preview (Branch alias): https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app

## Fortschritt

| Phase | Status |
|---|---|
| 1–4 PDF/Bambini/Bilder | **PASS** |
| P0 Helfer public-client + fail-closed | **PASS** |
| Helfer-UI Design-Finish | **PASS** (Code `77fa58a`+) |
| Spiel zurücksetzen (Helfer RPC + Admin Reuse 7.1G) | **PASS** (Code; Migration lokal, **kein Prod-Apply**) |
| Contract-Tests helper/HQ/Bambini | **PASS** lokal |
| CI am Exact HEAD + Helper E2E | **PENDING** |
| Immutable Preview ID-verify | **PENDING** |
| Owner-Abnahme Design + Reset | **OWNER-PENDING** |

## Migration (Freigabe erforderlich)

- Neu: `20261208160000_release_7_1_1_helper_reset_live_match.sql` (`helper_reset_live_match_to_unplayed`)
- Lokal/CI anwenden ok; **Preview/Prod nicht ohne Owner-Freigabe**
- Admin-Reset nutzt bestehende `reset_match_result_to_unplayed` (7.1G)

## Constraints

Kein Prod-Merge/Deploy. Keine produktive Migration ohne Freigabe. Keine produktiven Datenänderungen. Kein Start 7.1.2.
