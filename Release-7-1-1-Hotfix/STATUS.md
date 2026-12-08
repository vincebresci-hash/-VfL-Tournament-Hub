# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Exact HEAD: *(wird nach Push/CI auf finalen Commit gepinnt)*  
Draft-PR bleibt offen.

## Gesamtstatus

**RELEASE 7.1.1 HOTFIX – BLOCKED**

Blocker: vollständige Helfer-Zugangsgültigkeit erfordert prepared Migration  
`PREPARED-20261208190000_helper_token_session_bind.sql` (shared Preview≡Prod-DB).  
Keine eigenständige Produktionsfreigabe. Details: `HELPER-ACCESS-VALIDITY.md`.

## Fortschritt

| Phase | Status |
|---|---|
| PDF/Bambini/Bilder Owner | **PASS** (erhalten) |
| P0 Helfer public-client + fail-closed | **PASS** (erhalten) |
| Globale Design-Regression Fix (Public + Admin + Club) | **PASS** (erhalten) |
| Helfer Dark-Mode Kontrast (scoped `--helper-*`) | **PASS** (Code; Owner-Visual pending) |
| KO-Labels / Feeder / neutrale Logos / Hilfe-FAB | **PASS** (Code) |
| Gültigkeits-Countdown UI (Helper + Admin) | **PASS** (Code; absolute Token-Zeit nach Migration) |
| Zugang Wiederverwendung App-Fix | **PARTIAL** · vollständige Bindung **BLOCKED** |
| Reset-Migration `20261208160000` | **PASS** applied · nicht erneut angewendet |
| Spiel-Reset isolierte Tests (PG17) | **PASS** |
| PDF-Matrix 14/14 | **PASS** |
| CI / Immutable Preview am neuen HEAD | **PENDING** Push |
| Owner-Abnahme Design + Zugang + Reset | **OWNER-PENDING** |
| U7/U15 Fehlstart-Korrektur | **OWNER-PENDING** (nicht auto-reset) |

## Migration

- `20261208160000_release_7_1_1_helper_reset_live_match.sql` — **applied** (local=remote).  
  Backup SHA-256 `8F114CD3C2EAC8EE8A3F6770492EB2189E315FFA2219DFB91B74304615C5CC97`.
- `PREPARED-20261208190000_helper_token_session_bind.sql` — **prepared only**, nicht angewendet.

## Constraints

Kein Prod-Merge/Deploy. Keine weiteren produktiven Migrationen ohne Freigabe. Keine produktiven Datenänderungen. Kein Auto-Reset U7/U15. Kein Start 7.1.2.
