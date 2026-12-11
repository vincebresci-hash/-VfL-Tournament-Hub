# Release 7.1.2 – Phase 1 Owner Review Corrections

Stand: 2026-12-11  
Branch: `feature/release-7-1-2-smart-tournament-management`  
Feature baseline: `ef7a3b7`  
Corrections commit: `7e86b81cf007a67928be29169cae8cc83ef272fb`  
Immutable Vercel Preview: https://vf-l-tournament-86dwv4lfj-briefscan-s-projects.vercel.app  
Preview deploy: `8470804238`

## P0 – Page crash — root cause

**Route:** `/admin/steuerung` (with selected tournament loading Control HQ + Schnellsteuerung).

**Actual root cause:** Phase 1 mounted **both** `TournamentControlHq` and `TournamentQuickControl`, each with `LiveAutoRefresh` subscribing to the **same** Supabase Realtime channel topic `live-tournament-${tournamentId}`. Duplicate channels on one client + dual `router.refresh()` callbacks caused client runtime failure (“This page couldn’t load”) on load / tournament switch — not an assumed hydration bug.

**Fix:**
- Control center: `enableLiveRefresh={false}` on QuickControl (HQ owns the single refresh).
- Distinct `channelKey` on LiveAutoRefresh (`control-hq` / `quick-control`) as belt-and-suspenders.
- Remount panels by `tournamentId`; isolate detail load with try/catch so one bad tournament cannot crash the page.
- Data load remains try/catch; JSX rendered **outside** try/catch (eslint eact-hooks/error-boundaries).
- Regression assertions in `tournament-quick-actions-checks.ts`.

## P1 – Helper service

**Finding:** Preview lacks `SUPABASE_SERVICE_ROLE_KEY` (presence-only check via `isHelperServiceConfigured()`). Fail-closed by design — **no secrets printed**, no Production secret copy into Preview, no productive helper tokens created.

**UX:** Preview banner now explicitly labels Preview and states the service is not configured there; Production copy unchanged. Helper contracts remain covered by local `test:release7-1-helper`.

## P1 – Live status & sorting

Publishing ≠ running. New derived ops statuses: Laufender Betrieb · Pausiert · Live veröffentlicht · Anstehend · Abgeschlossen (from match `live`/`paused_at` + publish flag; DB registration status unchanged).

- Filter **Live** = actually running (or paused live matches).
- Sort: running → upcoming (date + start time, morning first) → finished.

## P2 – UX / German / quick actions

Auto-select first matching tournament; respect explicit URL; highlight selection; scrollable left list; mobile picker; date filter; German labels (Live-Ansicht, Öffentlicher QR-Code, Helfer-QR-Code, Noch nicht geprüft); wide-desktop QR/link actions; description without technical jargon.

## Tests

- `tsc --noEmit` PASS  
- `npm run lint` PASS  
- `npm run build` PASS  
- `npm run test:release7-1-2-module-a` PASS  
- `npm run test:release7-1-helper` PASS  
- `npm run test:release7-1-hq` PASS  

Authenticated viewport screenshots: Preview SSO-gated — document only; Owner re-review on new Preview after SSO login.

## Hard limits honored

No merge · no prod deploy · no DB push · no remote migration · no productive data / helper tokens / score / match mutations · Module B not started.

