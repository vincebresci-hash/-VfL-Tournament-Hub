# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  
**Exact HEAD:** `6b03475`  
**PDF-Matrix / Admin-Fidelity:** **TECHNISCH PASS** (U8 = 2 Seiten, U15 = 2 Seiten)  
**PDF-Owner-Gate U15:** **PASS** (unverändert)  
**PDF-Owner-Gate U8:** Owner-Reexport noch ausstehend (technisch 2 Seiten nachgewiesen)  
**Mobile-Owner-Abnahme:** **FAIL** bis Owner-Android auf diesem Preview  
**TECHNISCHER GO:** **WIDERRUFEN** — keine vorzeitige GO-Meldung

## Tip Preview (CI grün @ `6b03475`)

| Item | Wert |
|------|------|
| Exact HEAD | `6b034756b5aa3557b8593bafdc20e41c6d8c3cf0` |
| Deployment | `J7TSgBvhs7ChBz6k9VDpycKoxxd9` |
| Immutable URL | https://vf-l-tournament-6usc03pkc-briefscan-s-projects.vercel.app |
| Branch-Alias | https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app |
| U8 Admin-PDF | https://vf-l-tournament-6usc03pkc-briefscan-s-projects.vercel.app/admin/turniere/64711cf5-f026-43a5-bd8c-d4b9cbe88e8d/spielplan/pdf |
| U15 Admin-PDF | https://vf-l-tournament-6usc03pkc-briefscan-s-projects.vercel.app/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan/pdf |
| U15 Live | https://vf-l-tournament-6usc03pkc-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d |

Preview HTML (`vercel curl` U15 live): **0** `sm:hidden`, **36** `data-live-match-grid`, `vflko-wrap` vorhanden, Badge `Preview · 7.1.1 · …`.

## CI @ `6b03475`

| Check | Result |
|-------|--------|
| Type check / lint / CL | pass |
| Disposable PostgreSQL | pass |
| Inbox SQL | pass |
| e2e | pass |
| Vercel Preview | pass |

## PDF-Nachweis

| Check | Result |
|-------|--------|
| `test:pdf-layout` | PASS |
| `test:pdf-matrix-711` | PASS (`classic-u8-10-1-ko4` = **2**, U15 = **2**) |
| `test:pdf-u8-fidelity-711` | PASS 2 Seiten |
| `test:pdf-u15-fidelity-711` | PASS 2 Seiten |
| Mobile-Code seit `2ca12ea` | unverändert |

## Pagination (formatübergreifend)

- Classic groups+KO: `secondaryPageStartsAt=standings` + `packSecondaryPage` + multi-column tables
- CL pack path: `packPrimaryPage` + break at knockout (U15 unverändert)

## Grenzen

Kein Merge · kein Prod · keine Prod-Migration · kein Beginn 7.1.2 · keine vorzeitige GO-Meldung
