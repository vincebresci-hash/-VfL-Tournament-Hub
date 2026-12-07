# Release 7.1.1 – TEST-REPORT

**Exact HEAD:** `2ca12eab3b10798f77a1b6fadefef759fec73305`  
**Deployment:** `dpl_F5Uqc6BkeB8jjQTWTzRwifj8mEju`  
**Verdict:** TECHNISCHER GO **WIDERRUFEN** · Mobile Owner **FAIL** · PDF Owner **PASS** · CI **grün**

## PDF-Owner-Gate
| Suite | Result |
|---|---|
| Owner Admin-Reexport U15 | **PASS** (2 pages) |
| PDF | **UNCHANGED** |

## Preview tip
| Check | Result |
|---|---|
| Immutable | https://vf-l-tournament-879r63epi-briefscan-s-projects.vercel.app |
| HTML markers | 0× sm:hidden, 36× data-live-match-grid, new vflko-wrap, Preview badge |
| Public SSO | BLOCKED without auth (`vercel curl` used for HTML proof) |

## Mobile
| Suite | Result |
|---|---|
| Chromium fixture matrix | **0 overflow** |
| Android emu 360/390/414 | **0 overflow** |
| DOM+KO 360/390/414 | **0 page overflow** |
| WebKit | **BLOCKED** (local binary) |
| Owner Android Preview | **FAIL** open |

## CI @ Exact HEAD
All required checks **pass** (CL, Postgres, Inbox SQL, e2e, Vercel).
