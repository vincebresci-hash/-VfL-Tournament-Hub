# Release 7.1.1 – ABNAHME

## Verdict

**TECHNISCHER GO: WIDERRUFEN**  
**Mobile-Owner-Abnahme: FAIL** (Owner Android 01:40) — bleibt FAIL bis reale Android-Prüfung auf neuem Preview  
**PDF-Owner-Gate: PASS** (unverändert; PDF nicht angefasst)

Draft PR #150 bleibt Draft. **Kein** Merge · **keine** Prod-Freigabe · **STOP**.

## Owner 01:40

Direkter Preview-U15-Link; weiterhin Overflow / gestapelte Teams / VS / doppelte Anstoßzeit / Leerflächen.

## Deployment-Nachweis (vor KO-Fix, tip `5ba267a`)

| Item | Wert |
|------|------|
| Deployment-ID | `dpl_C9vqx1GVZJJbJ7PeasrdA2tZ8GJ8` |
| Immutable URL | https://vf-l-tournament-43ir5kx3s-briefscan-s-projects.vercel.app |
| Branch-Alias | https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app |
| Commit | `5ba267a` |
| Preview HTML (via `vercel curl` Bypass) | **0×** `sm:hidden`, **36×** `data-live-match-card`, side-by-side grid classes |
| Preview public access | SSO **BLOCKED** ohne Auth |
| Production U15 | dual `sm:hidden` + featured doppelte Anstoßzeit |

Agent behauptet **nicht** ohne Host-Nachweis, dass der Owner Production geöffnet hat. Preview-HTML des Tips enthält bereits das neue Card-Markup; gestapelte Teams matchen Production-DOM, nicht Preview-Markup.

## Overflow-Root-Cause (Production U15 @390 + Preview tip)

`#live-ko` / `.vflko-bracket` (`min-width: min-content`) dehnt die Seite. Hide `#live-ko` → scrollWidth 390. Fixture hatte bisher leeren KO-Baum → False Negative.

## Fix (dieses Tip, nach Push)

- `.vflko-wrap`: `width:100%; min-width:0` — interner Horizontal-Scroll, keine Seitenbreite
- Live-Container / Progress / Sponsoren / Cards gehärtet
- Preview-Badge `Preview · 7.1.1 · {sha}`
- Fixture inkl. VF/HF/Finale-Bracket

## Agent-Messung lokal (Fixture + KO, nach Fix)

| Viewport | scrollWidth | overflow | side-by-side cards | KO wrap |
|----------|-------------|----------|--------------------|---------|
| 360 | 360 | **false** | 37 | w=328, sw=776, overflow-x:auto |
| 390 | 390 | **false** | 37 | w=358, sw=776, overflow-x:auto |
| 414 | 414 | **false** | 37 | w=382, sw=776, overflow-x:auto |

Screens: `Release-7-1-1/artifacts/live-fixture-{360,390,414}-after-ko-fix.png`  
Report: `Release-7-1-1/artifacts/dom-overflow-after-ko-fix.json`

## Owner: Tip Preview prüfen

Exact HEAD `2ca12ea` · Deployment `dpl_F5Uqc6BkeB8jjQTWTzRwifj8mEju` · CI grün.

1. Badge im Hero: `Preview · 7.1.1 · 2ca12ea` (oder kurzer SHA)
2. Immutable U15: https://vf-l-tournament-879r63epi-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d
3. Alias U15 (SSO): https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d

Mobile-Owner bleibt **FAIL** bis Android-PASS.

## Constraints
No merge, no prod, Normannia OOS, no 7.2/7.3, PDF pagination unchanged, no premature GO.
