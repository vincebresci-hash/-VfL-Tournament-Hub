# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  
**Exact HEAD:** `8ef3e3c23ec61cdbf51d6308eeceb81964fd96f8` (CI proven green on parent `78faa2f`; this tip = GO docs + screens)  
**PDF-Owner-Gate:** **PASS**  
**Mobile Owner-Abnahme:** **FAIL / OFFEN** (Smartphone-Re-Check auf Preview)  
**TECHNISCHER GO:** **BEREIT ZUR FINALEN MOBILEN OWNER-ABNAHME**

## Direct Preview U15 live URL (SSO)
https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d

## Phase A – Preview/URL
| Check | Result |
|---|---|
| HTTP Preview→Prod redirect | **Nein** (SSO only; return = Preview live) |
| Share/copy on Preview | war Prod → **fixed** (`rewriteShareUrlForCurrentHost`) |
| QR/canonical/email | Production (gewollt) |
| Prod HTML | **42×** `sm:hidden` dual layout |
| Feature fixture HTML | **0×** `sm:hidden` |

## Root cause Owner 00:28
Owner sah **Production** dual LiveMatchCard. Feature side-by-side korrekt. Preview SSO + Share→Prod erklärten den Pfad.

## Evidence
- Chromium 12 VP + Android 3 devices: **0 overflow**
- CI on `78faa2f`: CL + Inbox + E2E + Vercel **success**
- WebKit: **BLOCKED** (binary missing) — non-blocking for TECHNISCHER GO; Owner Android is decisive
- PDF: Owner PASS, unchanged

## Grenzen
Kein Merge · kein Prod ohne ausdrückliche Freigabe · STOP nach TECHNISCHER GO
