# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  
**Tip (pre-fix):** `5ba267a`  
**PDF-Owner-Gate:** **PASS** (unverändert; PDF nicht angefasst)  
**Mobile-Owner-Abnahme:** **FAIL** (Owner Android 01:40; bleibt FAIL bis reale Android-Prüfung)  
**TECHNISCHER GO:** **WIDERRUFEN** — keine vorzeitige GO-Meldung

## Owner 01:40 (direkter Preview-Link)

Weiterhin: horizontale Verschiebung, abgeschnittene Inhalte, überbreiter Fortschritt, gestapelte Mannschaften, VS, doppelte Anstoßzeit, Leerflächen.

## Deployment-Probe (nachgewiesen)

| Fakt | Nachweis |
|------|----------|
| Branch-Alias Preview | `vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app` |
| Tip-Deployment | Vercel Ready für `5ba267a` → Inspect `C9vqx1GVZJJbJ7PeasrdA2tZ8GJ8` |
| Preview HTML für Agent | **BLOCKED** — HTTP 302 → `vercel.com/sso-api` (Deployment Protection). Browser/curl ohne Auth sehen **kein** Feature-App-HTML. |
| Production U15 `dpl_8YyuuvsXt18WZUk9gpk98t5W8NH6` | DOM enthält **duales** `sm:hidden` + `hidden sm:grid` LiveMatchCard (main-Code). Featured zeigt Anstoß in Meta **und** erneut unter dem Stack. |
| Feature-Source `LiveMatchCard` | **kein** `sm:hidden`; ein 3-Spalten-Grid + `data-live-match-card`. |

Agent behauptet **nicht** ohne Host-Nachweis, dass der Owner auf Production war. Agent kann Preview-HTML ohne SSO nicht lesen.

## DOM-Overflow auf Production U15 @390 (Android-Profil)

| Messwert | Wert |
|----------|------|
| visualViewport.width | 390 |
| documentElement.clientWidth | 390 |
| documentElement.scrollWidth | **792** |
| body.scrollWidth | **792** |
| Viewport-Meta | `width=device-width, initial-scale=1` |
| matchMedia `(max-width: 639px)` | true (Tailwind `sm` greift) |

**Root cause Seiten-Overflow:** `#live-ko` / `.vflko-bracket` (`min-width: min-content`) dehnt die Hauptspalte. Nach `display:none` auf `#live-ko`: **scrollWidth = 390** (Overflow weg). Fixture-Abnahme hatte bisher **leeren** KO-Baum → False Negative.

## Fix in Arbeit (dieses Tip folgt)

1. `.vflko-wrap`: `width:100%; min-width:0` — Scrollport in der Spalte, nicht Seitenbreite.
2. Live-Container/`#live-ko`/`progress`/`sponsors`: `min-w-0 max-w-full`, kompaktere Abstände.
3. LiveMatchCard: inline `gridTemplateColumns`, zentriertes VS, eine Anstoßzeile.
4. Preview-Badge `Preview · 7.1.1 · {sha}` (`data-live-build`) zur Host-Verifikation.
5. Abnahme-Fixture inkl. VF/HF/Finale-Bracket.

## Direct Preview U15 (SSO)

https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d

## Grenzen

Kein Merge · kein Prod · keine Prod-Migration · keine vorzeitige GO-Meldung
