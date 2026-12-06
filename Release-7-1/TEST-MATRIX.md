# Release 7.1 – Testmatrix

Stand: 2026-12-06 · Final HEAD: `9741464`

| Ebene | Status |
|-------|--------|
| Unit/Contract `test:release7-1-all` | **PASS** |
| Disposable PG17 `test:release7-1-pg` | **PASS 170/170** |
| Empty-Field Concurrency F/G/H | **PASS** |
| Integriert PG-52 A/Reset/B | **PASS** |
| Offline CL-Sim 52 | **PASS** |
| Playwright E2E (Control/Reset/Favorites) | **PASS** (CI) |
| Visual 320–1920 + Spot-Check | **PASS** |
| Preview mutierend | **NOT RUN** (verboten) |
| Prod Migration | **NOT RUN** (NO-GO) |

## Isolierung

localhost Playwright · disposable PG17 `127.0.0.1` · keine Prod/Preview-Mutationen
