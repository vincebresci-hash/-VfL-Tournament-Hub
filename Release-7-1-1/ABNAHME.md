# Release 7.1.1 – ABNAHME

## Verdict

**RELEASE 7.1.1 – TECHNISCHER GO – BEREIT ZUR FINALEN MOBILEN OWNER-ABNAHME**

- PDF-Owner-Gate: **PASS**
- Feature mobile (Chromium + Android Chrome emu fixture): **0 horizontal overflow**
- CI `78faa2f`: **green** (CL, Inbox SQL, E2E, Vercel); tip `8ef3e3c` = GO docs + screens
- Mobile Owner smartphone: **OPEN** — bitte Preview-U15-Link prüfen
- WebKit: **BLOCKED** (local binary) — dokumentiert; Owner-Android entscheidet

Draft PR #150 bleibt Draft. **Kein** Merge · **keine** Prod-Freigabe · **STOP**.

### Owner: Preview U15 live (Vercel SSO)
https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d

Nicht Production `vf-l-tournament-hub.vercel.app`.

## Phase matrix

| Phase | Status | Notes |
|---|---|---|
| A Preview/URL | **PASS** | Kein Preview→Prod HTTP-Redirect; Share-Fix deployed |
| B/C Mobile UX | **PASS** | Single side-by-side; Prod war dual `sm:hidden` |
| D Viewport matrix | **PASS** Chromium/Android; WebKit BLOCKED; Owner smartphone OPEN |
| E PDF protect | **PASS** | unverändert |
| F Clock | **PASS** | `test:release7-1-1` |
| G Docs | **PASS** | |
| H CI | **PASS** | tip `78faa2f` full green |

## Constraints kept
No merge, no prod, Normannia OOS, no 7.2/7.3, PDF pagination unchanged.
