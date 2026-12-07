# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  
**Exact HEAD:** `d232754cc0c681cf37775a720a3b65c981577170`  
**PDF-Owner-Gate:** **PASS** (unverändert)  
**Mobile Owner-Abnahme:** **FAIL / OFFEN** (Owner Android sah Prod-Layout)  
**TECHNISCHER GO:** **NO-GO** bis Owner U15 auf **direktem Preview-Live-Link** bestätigt + CI green

## Direct Preview U15 live URL (SSO)
https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d

Prod (ohne Fix): https://vf-l-tournament-hub.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d

## Phase A – Preview/URL
| Check | Result |
|---|---|
| Preview deploy SHA | tip `d232754`; Vercel follows push |
| HTTP Preview→Prod redirect | **Nein** (Preview → Vercel SSO, return URL stays Preview) |
| Internal nav (`Zum Turnier`, sticky) | relative → bleibt auf Host |
| Share/copy on Preview | war **Prod-URL** via `getSiteUrl()` → **behoben** (`rewriteShareUrlForCurrentHost`) |
| QR/canonical/email | bleiben Production (gewollt) |
| Prod HTML markers | **42×** `flex flex-col gap-3 sm:hidden` (dual layout) |

## Root cause Owner 00:28 Overflow
Production HTML enthält duales Layout (`sm:hidden` Stack + desktop grid). Feature-Branch: single side-by-side ohne `sm:hidden`. Owner-Screenshot = **Prod**, nicht Feature. Preview ist SSO-geschützt → Owner öffnete oft Prod / Share-Prod-Link.

## PDF
Owner-Gate PASS; Paginierung unverändert.

## CI / Phase H
- Workflow `47715415729` @ `064d94b`: **cancelled** (concurrency) — kein Regression.
- `c348255` CL lint fail (`set-state-in-effect`) → fixed in `d232754`.

## Grenzen
Kein Merge · kein Prod ohne ausdrückliche Freigabe
