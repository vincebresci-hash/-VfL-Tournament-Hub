# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Exact HEAD: `ea72938d936c43ddbb7d049eb5ad1087c60656f4` (`ea72938`)  
Immutable Preview: https://vf-l-tournament-hnv6l42tc-briefscan-s-projects.vercel.app  
Vercel Deployment: `dpl_3Tc67PrC3ukts1Wyz2uWWLcZ5ww6` (Commit `ea72938`, Preview Ready)  
Preview (Branch alias): https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app

## Gesamtstatus

**RELEASE 7.1.1 HOTFIX – BLOCKED**

Blocker: vollständige Helfer-Zugangsgültigkeit (Session/Cookie/Countdown = Admin-`token.expires_at`) erfordert prepared Migration  
`PREPARED-20261208190000_helper_token_session_bind.sql` auf shared Preview≡Prod-DB.  
Keine eigenständige Produktionsfreigabe. Details: `HELPER-ACCESS-VALIDITY.md`.

## Fortschritt

| Phase | Status |
|---|---|
| PDF/Bambini/Bilder Owner | **PASS** (erhalten) |
| P0 Helfer public-client + fail-closed | **PASS** (erhalten) |
| Globale Design-Regression Fix (Public + Admin + Club) | **PASS** (erhalten) |
| Helfer Dark-Mode Kontrast (scoped `--helper-*`) | **PASS** (Code; Owner-Visual pending) |
| KO-Labels / Feeder / neutrale Logos / Hilfe-FAB | **PASS** (Code; CI e2e green) |
| Gültigkeits-Countdown UI (Helper + Admin) | **PASS** (Code; absolute Token-Zeit nach Migration) |
| Zugang Wiederverwendung App-Fix | **PARTIAL** · vollständige Bindung **BLOCKED** |
| Reset-Migration `20261208160000` | **PASS** applied · nicht erneut angewendet |
| Spiel-Reset isolierte Tests (PG17) | **PASS** 173/173 |
| PDF-Matrix 14/14 | **PASS** |
| CI Exact HEAD `ea72938` | **PASS** (lint/build/PG17/inbox/e2e) |
| Immutable Preview ID-verify | **PASS** `dpl_3Tc67PrC3ukts1Wyz2uWWLcZ5ww6` / `hnv6l42tc` |
| Owner-Abnahme Design + Zugang + Reset | **OWNER-PENDING** |
| U7/U15 Fehlstart-Korrektur | **OWNER-PENDING** (nicht auto-reset) |

## Migration

- `20261208160000_release_7_1_1_helper_reset_live_match.sql` — **applied** (local=remote).  
  Backup SHA-256 `8F114CD3C2EAC8EE8A3F6770492EB2189E315FFA2219DFB91B74304615C5CC97`.
- `PREPARED-20261208190000_helper_token_session_bind.sql` — **prepared only**, nicht angewendet.

## Constraints

Kein Prod-Merge/Deploy. Keine weiteren produktiven Migrationen ohne Freigabe. Keine produktiven Datenänderungen. Kein Auto-Reset U7/U15. Kein Start 7.1.2.
