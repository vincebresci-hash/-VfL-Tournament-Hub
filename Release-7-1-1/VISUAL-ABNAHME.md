# Release 7.1.1 – VISUAL-ABNAHME

**TECHNISCHER GO widerrufen.** Mobile Owner **FAIL** until Android recheck. PDF Owner **PASS**.

## Local fixture after KO containment
- `live-fixture-360-after-ko-fix.png`
- `live-fixture-390-after-ko-fix.png`
- `live-fixture-414-after-ko-fix.png`
- `dom-overflow-after-ko-fix.json` — scrollWidth==clientWidth at 360/390/414; KO wrap internal scroll only
- Matrix: `artifacts/screens/live-mobile-overflow-report.json` — Chromium/Android 0 overflow

## Preview tip `5ba267a` (pre-fix HTML)
Cards already side-by-side in markup; `.vflko-wrap` still old CSS (page overflow). New tip must show `width: 100%; … min-width: 0` in bracket CSS + Preview badge.
