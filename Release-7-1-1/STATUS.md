# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  
**Exact HEAD:** `60a1c1d` (+ contract-test follow-up tip after this pin)  
**PDF-Owner-Gate:** **PASS** (unverändert)  
**Mobile-Owner-Abnahme:** **FAIL** bis Owner-Android auf neuem Preview  
**TECHNISCHER GO:** **WIDERRUFEN**

## Neues Preview (KO-Containment)

| Item | Wert |
|------|------|
| Exact HEAD (fix commit) | `60a1c1db4a2791b4f01b63e3c788ce97b22d700e` |
| Deployment-ID | `dpl_8iHbp7uPj1hjWykABASMBkEC9zUP` |
| Immutable URL | https://vf-l-tournament-jlydxtfk4-briefscan-s-projects.vercel.app |
| Branch-Alias | https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app |
| Direct U15 live | https://vf-l-tournament-jlydxtfk4-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d |
| Alias U15 live (SSO) | https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d |

Preview HTML (`vercel curl`): **0** `sm:hidden`, **36** `data-live-match-grid`, new `.vflko-wrap` `width:100%;min-width:0`, Badge `Preview · 7.1.1 · …`.

## Root cause

Production U15 @390: scrollWidth 792; hide `#live-ko` → 390. Tip `5ba267a` Preview hatte bereits side-by-side Cards, aber alten KO-Wrap → Seiten-Overflow.

## Local evidence (Fixture inkl. KO)

360/390/414: overflow **false**; KO nur interner Scroll. Screens under `Release-7-1-1/artifacts/live-fixture-*-after-ko-fix.png`.

## Grenzen

Kein Merge · kein Prod · keine vorzeitige GO-Meldung
