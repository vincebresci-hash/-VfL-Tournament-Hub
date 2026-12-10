# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
**Feature-Freeze:** aktiv

## Gesamtstatus

**TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

Multi-field layout optimization (Helper Übersicht + Public live equal cards) landed and CI-green. Functional Exact Acceptance preserved. Owner visual re-acceptance required.

## Exact Acceptance Pins

| Pin | Value |
|---|---|
| Exact Acceptance Code HEAD (functional multi-field) | `07bf31c57900a59b84dd175252c1317319703593` (`07bf31c`) |
| PR #151 HEAD (layout) | `504d54599e74e3927ebab9c14c57bc8a4bbf9956` (`504d545`) |
| Immutable Preview | `https://vf-l-tournament-mv8qg1lgd-briefscan-s-projects.vercel.app` |
| Deployment-ID | `8452820976` · Vercel `7k71ukmgBUNDqzcYWVJy35WJYxhi` |
| CI @ layout HEAD | **PASS** · CL / inbox SQL / PG17 / E2E×2 / Vercel |

## Productive freigaben

| Item | Status |
|---|---|
| U8 KO 4/4 | **PASS** |
| Migration `20261210150000` tip | **PASS** (no correction migration) |
| U14 preserved | **PASS** |
| Multi-field P0 overview Realtime fix | **PASS (technik)** · Owner functional re-accept |
| Multi-field layout optimization | **PASS (technik)** · `MULTI-FIELD-HELPER-UI-REGRESSION.md` / `MULTI-FIELD-PUBLIC-LIVE-REGRESSION.md` |

## Offen

- Owner-Browser-Re-Abnahme (layout 2/3-field Helper + Public live)
- Kein Merge / kein Prod-Deploy
