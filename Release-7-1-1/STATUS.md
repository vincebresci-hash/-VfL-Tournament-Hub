# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  
**Exact HEAD:** *(nach Push dieses Tips – siehe Tip-Preview unten)*  
**PDF-Matrix / Admin-Fidelity:** **TECHNISCH PASS** (U8 = 2 Seiten, U15 = 2 Seiten)  
**PDF-Owner-Gate U15:** **PASS** (unverändert)  
**PDF-Owner-Gate U8:** Owner-Reexport noch ausstehend (technisch 2 Seiten nachgewiesen)  
**Mobile-Owner-Abnahme:** **FAIL** bis Owner-Android auf diesem Preview  
**TECHNISCHER GO:** **WIDERRUFEN** — keine vorzeitige GO-Meldung

## Tip Preview

| Item | Wert |
|------|------|
| Exact HEAD | *(CI/Preview nach Push)* |
| Deployment-ID | *(nach `vercel deploy`)* |
| Immutable URL | *(nach Deploy)* |
| Branch-Alias | https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app |
| U8 Admin-PDF | `/admin/turniere/64711cf5-f026-43a5-bd8c-d4b9cbe88e8d/spielplan/pdf` |
| U15 Admin-PDF | `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan/pdf` |
| U15 Live | `/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d` |

## PDF-Nachweis (dieses Tip)

| Check | Result |
|-------|--------|
| `test:pdf-layout` | PASS |
| `test:pdf-matrix-711` | PASS (bambini/classic/CL Top4–16; `classic-u8-10-1-ko4` = **2**) |
| `test:pdf-u8-fidelity-711` | PASS 2 Seiten |
| `test:pdf-u15-fidelity-711` | PASS 2 Seiten |
| Mobile-Code seit `2ca12ea` | unverändert (nur PDF + Docs + Contracts) |

## Pagination (formatübergreifend)

- Classic groups+KO: `secondaryPageStartsAt=standings` + `packSecondaryPage` + multi-column tables
- CL pack path: `packPrimaryPage` + break at knockout (U15 unverändert)

## Grenzen

Kein Merge · kein Prod · keine Prod-Migration · kein Beginn 7.1.2 · keine vorzeitige GO-Meldung
