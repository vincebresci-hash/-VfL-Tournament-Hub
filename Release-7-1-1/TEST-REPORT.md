# Release 7.1.1 – TEST-REPORT

## PDF-Owner-Gate
| Suite | Result | Notes |
|---|---|---|
| Owner Admin-Reexport U15 | **PASS** | 2 pages; artifact retained |
| PDF pagination | **UNCHANGED** | no matrix re-run required for this tip |

## Preview / URL (Phase A)
| Check | Result |
|---|---|
| Preview deploy SHA ↔ HEAD | aligned at `cbcba0b` deployment |
| Preview→Prod HTTP redirect | **none** (SSO only) |
| Prod HTML old stack | **confirmed** (`sm:hidden` + `sm:grid`) |
| Feature card no `sm:hidden` | **confirmed** |
| Share URL rewrite unit | **PASS** (`runSiteUrlAndCspChecks`) |

## Mobile / clock
| Suite | Result | Notes |
|---|---|---|
| Prior Chromium fixture matrix | retained evidence | 0 overflow on feature fixture |
| Local retest this session | **BLOCKED** | missing `.env.local` |
| Android Chrome emulation | **NOT RUN** this session (blocked on local Next) |
| WebKit | **BLOCKED** | browser not installed |
| Owner smartphone Preview | **OPEN** | |

## Changed files (this tip)
- `src/lib/site.ts` — `rewriteShareUrlForCurrentHost`
- `src/components/live/LiveShareActions.tsx` — use rewrite for share/copy/QR dialog
- `src/lib/site-checks.ts` — contracts
- `scripts/release-7-1-1/capture-live-mobile.mjs` — Android device emulation hooks

## Flakes
e2e `cl-release-6-2-full` previously timed out on completed-banner; treat as flake unless tip fails again — do not disable.
