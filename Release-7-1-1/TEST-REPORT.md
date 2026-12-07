# Release 7.1.1 – TEST-REPORT

**Exact HEAD:** `8ef3e3c23ec61cdbf51d6308eeceb81964fd96f8` (CI green proven on `78faa2f`)  
**Verdict:** TECHNISCHER GO – bereit zur finalen mobilen Owner-Abnahme

## PDF-Owner-Gate
| Suite | Result |
|---|---|
| Owner Admin-Reexport U15 | **PASS** (2 pages) |
| PDF pagination | **UNCHANGED** |

## Preview / URL
| Check | Result |
|---|---|
| Preview→Prod HTTP redirect | **none** (SSO) |
| Prod dual `sm:hidden` | **42×** |
| Feature no `sm:hidden` | **0×** |
| Share rewrite | **PASS** |

## Mobile / clock
| Suite | Result |
|---|---|
| Chromium fixture 320–1920 + landscape | **0 overflow** (12) |
| Android Chrome emu 360/390/414 | **0 overflow** (3) |
| WebKit | **BLOCKED** |
| Owner smartphone Preview | **OPEN** |
| `test:release7-1-1` | **PASS** |

## CI / Phase H
| Run | Result |
|---|---|
| `47715415729` @ `064d94b` | **cancelled** (concurrency) ≠ regression |
| `78faa2f` Champions League | **success** |
| `78faa2f` Inbox SQL | **success** |
| `78faa2f` Release 7.0 E2E (`47721161773`) | **success** |
| Vercel Preview | **success** |

## Changed files
- `src/lib/site.ts` — `rewriteShareUrlForCurrentHost`
- `src/components/live/LiveShareActions.tsx` — Preview share at click
- `src/lib/site-checks.ts` — contracts
- `scripts/release-7-1-1/capture-live-mobile.mjs` — Android emu
