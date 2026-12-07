# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  
**Exact HEAD:** `2ca12ea`  
**PDF-Owner-Gate:** **PASS** (unverändert)  
**Mobile-Owner-Abnahme:** **FAIL** bis Owner-Android auf diesem Preview  
**TECHNISCHER GO:** **WIDERRUFEN** — keine vorzeitige GO-Meldung

## Tip Preview (CI grün)

| Item | Wert |
|------|------|
| Exact HEAD | `2ca12eab3b10798f77a1b6fadefef759fec73305` |
| Deployment-ID | `dpl_F5Uqc6BkeB8jjQTWTzRwifj8mEju` |
| Immutable URL | https://vf-l-tournament-879r63epi-briefscan-s-projects.vercel.app |
| Branch-Alias | https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app |
| Direct U15 live (immutable) | https://vf-l-tournament-879r63epi-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d |
| Alias U15 live (SSO) | https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d |

Preview HTML (`vercel curl`): **0** `sm:hidden`, **36** `data-live-match-grid`, `.vflko-wrap` mit `width:100%;min-width:0`, Badge `Preview · 7.1.1 · …`.

## CI @ `2ca12ea`

| Check | Result |
|-------|--------|
| Type check / lint / CL | pass |
| Disposable PostgreSQL | pass |
| Inbox SQL | pass |
| e2e | pass |
| Vercel Preview | pass |

## RCA (kurz)

- Production U15 @390: scrollWidth 792; Hide `#live-ko` → 390.
- Tip `5ba267a` Preview: Cards bereits side-by-side; alter KO-Wrap → Seiten-Overflow.
- Gestapelte Teams im Owner-Screenshot matchen Production-DOM (`sm:hidden`); Preview-Markup tip hatte das nicht. Agent behauptet ohne Host-Nachweis nicht, welche URL der Owner sah.

## Local evidence

360/390/414 Fixture+KO: overflow false. `Release-7-1-1/artifacts/live-fixture-*-after-ko-fix.png`, `dom-overflow-after-ko-fix.json`.

## Grenzen

Kein Merge · kein Prod · keine Prod-Migration · keine vorzeitige GO-Meldung
