# Release 7.1.1 – ABNAHME

## Verdict

**NO-GO** until CI E2E green on Exact HEAD **and** Owner smartphone re-check on Preview U15.

- PDF-Owner-Gate: **PASS**
- Feature mobile (local fixture Chromium + Android Chrome emu): **0 horizontal overflow**
- Mobile Owner smartphone: **FAIL / OPEN** (00:28 Android = Production dual layout)
- WebKit matrix: **BLOCKED** (Playwright WebKit binary missing)

Draft PR #150 bleibt Draft. **Kein** Merge · **keine** Prod-Freigabe.

### Owner: bitte diesen Link öffnen (Vercel SSO)
https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d

Nicht `vf-l-tournament-hub.vercel.app` und nicht einen alten „Teilen“-Link vor dem Share-Fix.

## Phase matrix

| Phase | Status | Notes |
|---|---|---|
| A Preview/URL | **PASS** | Kein Preview→Prod HTTP-Redirect (SSO only); Share→Prod trap fixed |
| B/C Mobile UX (Feature) | **PASS (code+fixture)** | Single side-by-side grid; no `sm:hidden` |
| D Viewport matrix | **PASS Chromium/Android fixture**; WebKit **BLOCKED**; Owner smartphone **OPEN** |
| E PDF protect | **PASS** | unverändert |
| F Clock | **PASS (contracts)** | `test:release7-1-1` green |
| G Docs | **PASS** | dieser Stand |
| H CI | **PENDING E2E** on `d232754` (CL+Inbox green; prior cancel ≠ regression) |

## Constraints kept
No merge, no prod, Normannia OOS, no 7.2/7.3, PDF pagination unchanged.
