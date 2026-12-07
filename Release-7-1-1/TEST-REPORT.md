# Release 7.1.1 – TEST-REPORT

**Exact HEAD:** `d232754cc0c681cf37775a720a3b65c981577170`

## PDF-Owner-Gate
| Suite | Result | Notes |
|---|---|---|
| Owner Admin-Reexport U15 | **PASS** | 2 pages; artifact retained |
| PDF pagination | **UNCHANGED** | no matrix re-run |

## Preview / URL (Phase A)
| Check | Result |
|---|---|
| Preview→Prod HTTP redirect | **none** (SSO only; return URL = Preview live) |
| Prod HTML old stack | **confirmed** (42× `sm:hidden`) |
| Feature card no `sm:hidden` | **confirmed** (fixture + source) |
| Share URL rewrite unit | **PASS** (`site-checks` asserts) |

## Mobile / clock
| Suite | Result | Notes |
|---|---|---|
| Chromium fixture matrix | **PASS** | 0 overflow / 12 viewports |
| Android Chrome emu | **PASS** | 0 overflow / 360·390·414 |
| WebKit | **BLOCKED** | Playwright WebKit missing |
| Owner smartphone Preview | **OPEN** | |
| `npm run test:release7-1-1` | **PASS** | |

## Changed files (this tip series)
- `src/lib/site.ts` — `rewriteShareUrlForCurrentHost`
- `src/components/live/LiveShareActions.tsx` — resolve Preview share at click (no effect setState)
- `src/lib/site-checks.ts` — contracts
- `scripts/release-7-1-1/capture-live-mobile.mjs` — Android device emulation

## CI / Phase H
| Run | Result |
|---|---|
| `47715415729` @ `064d94b` | **cancelled** (concurrency at checkout) — not a regression |
| `d232754` Champions League | **success** |
| `d232754` Inbox SQL | **success** |
| `d232754` Release 7.0 E2E | **pending** |

## Flakes
Prior e2e cancel on tip bump is concurrency, not product flake. Do not disable suites.
