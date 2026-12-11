# Release 7.1.1 Hotfix – PRODUCTION LIVE

**Verdict:** **RELEASE 7.1.1 HOTFIX – PRODUCTION LIVE – FINAL PASS**  
**Stand:** 2026-12-11 · PR #151 merged · Feature freeze remains binding  
**No further features / design / migrations · Do not start 7.1.2 / 7.2 / 7.3**

---

## Merge

| Item | Result |
|---|---|
| Freigegebener HEAD reconfirmed | `68ce21f441d33db7af4226088804e2ed757110d9` · CI full PASS · MATCH |
| Draft → Ready | PASS |
| Merge method | **merge commit** (repo standard) |
| Merge | **PASS** |
| Merge SHA | `a8c42f4058dfecbdb2b36c6166b60bed0953c83a` (`a8c42f4`) |
| Merged at | 2026-12-11T10:20:08Z |
| Acceptance Code included | `348309441f30e2bca87286bec3d145dad0ea14f5` (ancestor) |

---

## Production deploy

| Item | Result |
|---|---|
| Deploy | **PASS** (automatic Vercel Production) |
| Production SHA | `a8c42f4058dfecbdb2b36c6166b60bed0953c83a` |
| Deployment-ID | `8468446709` |
| Canonical Production URL | `https://vf-l-tournament-hub.vercel.app` (HTTP 200) |
| Deployment alias | `https://vf-l-tournament-ir9b2tpki-briefscan-s-projects.vercel.app` (Vercel SSO-gated; not public) |
| DB push / migrations | **NONE performed** |
| Remote tip | `20261210150000` unchanged |

---

## Smoke tests (read-only)

Artifact: `Release-7-1-1-Hotfix/artifacts/production-smoke/production-smoke-report.json`

| Area | Result |
|---|---|
| Public home + tournaments | PASS |
| Admin login gate | PASS (no credentials used) |
| Public live U13 desktop/phone L+D + tablet | PASS · no section-gap overlap |
| Live leftovers | **0** |
| U13 test trio reset | PASS |
| U8 KO 4/4 · U14 KO 8/8 | PASS |
| Productive match/tournament data | **unchanged** (read-only inventory) |
| Helper routes | PASS (no 500; no token exercise that mutates) |
| Overall smoke | **PASS** (15/15) |

Not exercised with secrets (by design): authenticated admin CRUD, helper token exchange with real tokens, PDF binary regenerate on prod. Pre-merge PDF 14/14 + Bambini/CL acceptance remain the binding evidence.

---

## Rollback (available, not used)

| Target | Value |
|---|---|
| Prior Production code | `537ea3ea1abdee26f2ac870dba4abebe2d0cbd8b` |
| Prior Deployment-ID | `8346678852` |
| Verified before merge | YES |
| DB restore | not performed · not required |

---

## Final pins

- Exact Acceptance Code: `348309441f30e2bca87286bec3d145dad0ea14f5`
- Freigegebener PR-HEAD: `68ce21f441d33db7af4226088804e2ed757110d9`
- Merge / Production SHA: `a8c42f4058dfecbdb2b36c6166b60bed0953c83a`
- Production Deployment-ID: `8468446709`
- Production URL: `https://vf-l-tournament-hub.vercel.app`
- DB tip: `20261210150000` · project `ogopebvpojuvheimzged`

**STOP.** Release closed.
