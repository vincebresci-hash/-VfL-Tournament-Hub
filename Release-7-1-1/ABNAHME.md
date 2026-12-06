# Release 7.1.1 – ABNAHME

## Verdict

**RELEASE 7.1.1 – TECHNISCHER GO – BEREIT ZUR VISUELLEN OWNER-ABNAHME** *(pending CI green on Exact HEAD after this push — verify below)*

Kein Merge · keine Prod-Freigabe · Draft PR bleibt Draft · STOP.

## Phase matrix

| Phase | Status | Notes |
|---|---|---|
| A PDF pagination | **PASS** | Root cause fixed; U15 exactly 2 pages; no orphan hint page |
| B PDF sponsors + matrix | **PASS** | Matrix generated+rendered+reviewed; sponsors enlarged |
| C Live header ~380×125 | **PASS** | Measured **376×119** on compact MainSponsor |
| D Mobile viewports | **PASS** | 320–1920 + landscape; 0 overflows |
| E Clock / runtime | **PASS** | Isolated unit/contracts; no mutating Preview |
| F Regression | **PASS** local build + 7.1-all + PDF matrix; CI after push |
| G Docs evidence | **PASS** | This pack + artifacts |
| H Checklist | **PASS** if CI Exact HEAD green |

## Migrations
None.

## Constraints kept
No merge, no prod deploy/migration/test data, no schedule regen, no sponsor assignment changes, Normannia OOS, no 7.2/7.3. Untracked `Release-7-0.3/prod-*` dumps left alone.

## Known limits
- Branch Preview is Vercel SSO-gated; agent used Prod (read-only) + local fixtures for visual/PDF
- Active matchday live clock UI not observable today (unit contracts cover logic)
- Post-push CI must confirm Exact HEAD
