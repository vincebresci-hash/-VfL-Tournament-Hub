# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
**Feature-Freeze:** aktiv

## Gesamtstatus

**TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

Public-live layout RCA: Owner saw **Production** still on old `side-by-side` grid. Fix hardened on Preview; Helper unchanged.

## Exact Acceptance Pins

| Pin | Value |
|---|---|
| Exact Acceptance Code HEAD (functional multi-field) | `07bf31c57900a59b84dd175252c1317319703593` (`07bf31c`) |
| Exact Acceptance HEAD (public-live layout fix) | `60c6ddbccfad4a561262cfc32166af3d293b2991` (`60c6ddb`) |
| Immutable Preview | `https://vf-l-tournament-hwca2c1dz-briefscan-s-projects.vercel.app` |
| Deployment-ID | `8455873443` · Vercel `6S1eWrbB8thEkHAZ2ZeZAHmVRSpx` |
| CI @ layout HEAD | **PASS** · CL / inbox SQL / PG17 / E2E×2 / Vercel |
| Remote tip | `20261210150000` · `ogopebvpojuvheimzged` |

## Notes

- Production (`vf-l-tournament-hub.vercel.app`) remains on Dec-7 SHA until Owner freigabe deploy — will still show broken layout.
- Preview is Vercel SSO protected.
- Live inventory (read-only): 3 U13 live/paused matches — **no resets**.

## Offen

- Owner-Browser-Abnahme on **new Preview** (not Production)
- Kein Merge / kein Prod-Deploy
