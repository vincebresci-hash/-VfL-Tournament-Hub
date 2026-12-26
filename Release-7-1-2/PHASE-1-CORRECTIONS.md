# Release 7.1.2 – Phase 1 Owner Review Corrections

Stand: 2026-12-11  
Branch: `feature/release-7-1-2-smart-tournament-management`  
Feature baseline: `ef7a3b7`  
Corrections feature: `7e86b81`  
Prior tip: `279a058`  
Mehr-fix tip: `17f1360f58b8fd7c111c8d8c0ee044125d243ea3`  
Immutable Vercel Preview: https://vf-l-tournament-2ukuo8mfy-briefscan-s-projects.vercel.app  
Preview deploy: `8474464755`  
CI one-shot: Vercel **success**; Preview Comments **success**  
DB push: **None** · Merge/Prod: **Blocked**

## Owner Phase-1 acceptance (2026-12-26)

Visual **7/7 PASS**: Mehr menu Dashboard/overview/steuerung; extra actions visible, positioning, mobile, dark-mode.  
Accepted Mehr-fix: `17f1360` · docs `77818c2` · Preview deploy `8474464755`.

## Final UI – Mehr dropdown (Owner re-review)

**Surfaces:** Dashboard Aktive Turniere · `/admin/turniere` · `/admin/steuerung` (shared `TournamentQuickActionsBar`).

**Actual root cause:** In the Mehr menu, **every** item received `xl:hidden` via `menuOnlyWide = opts.inMenu ? "xl:hidden" : undefined`. On desktop (xl+), the menu opened but all actions were CSS-hidden — including overflow-only items (Öffnen, Bearbeiten, Bewerbungen, Spielplan-PDF). Looked like „Mehr does not open“.

**Fix:**
- `xl:hidden` only for `primaryWide` items (inline on xl); overflow-only actions always visible in Mehr
- Menu rendered via `createPortal` → `document.body` with `position: fixed` + z-index 200 (avoids parent clip)
- Flip above when near bottom of viewport (`computeMehrMenuPosition`)
- Outside click + Escape close; RBAC unchanged (`isQuickActionAllowed`)
- Shared helpers: `src/lib/admin/tournament-quick-actions-menu.ts`
- Regression: `npm run test:release7-1-2-mehr` (opens menu model at xl; asserts visible overflow actions)

## P0 – Page crash — root cause

**Route:** `/admin/steuerung` (selected tournament → Control HQ + Schnellsteuerung).

**Actual root cause:** Phase 1 mounted **both** `TournamentControlHq` and `TournamentQuickControl`, each with `LiveAutoRefresh` on the **same** Realtime topic `live-tournament-${tournamentId}`. Duplicate channels + dual `router.refresh()` → client runtime failure on load/switch.

**Fix:**
- Control center: `enableLiveRefresh={false}` on QuickControl (HQ owns refresh)
- Distinct `channelKey` on LiveAutoRefresh (`control-hq` / `quick-control`)
- Remount by `tournamentId`; data load try/catch; JSX **outside** try/catch
- Regression in `tournament-quick-actions-checks.ts`

## P1 – Helper service

Preview lacks service-role presence (`isHelperServiceConfigured()` fail-closed). Banner labels Preview; **no secrets printed**; no Production secret copy; no productive helper tokens.

## P1 – Live status & sorting

Publish ≠ running. Ops badges + Live filter = actually running/paused. Sort: running → upcoming → finished.

## P2 – UX / German / quick actions

Auto-select; URL respect; DE labels; wide-desktop QR/link actions.

## Tests (verified this pass)

tsc · eslint (touched files) · production build · `test:release7-1-2-module-a` · `test:release7-1-2-mehr` — PASS.

## Known limits

Preview SSO for authenticated screenshots; Preview helper env fail-closed; no merge/prod/DB push.

## Closing status

**RELEASE 7.1.2 – PHASE 1 – OWNER ACCEPTED (7/7 PASS)**
