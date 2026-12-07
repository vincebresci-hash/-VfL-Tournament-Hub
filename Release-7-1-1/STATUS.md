# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  
**Exact HEAD (P0 Fix):** `7ab0297486779e17d343e8cea37791f1af026557`  
**Vercel Deployment-ID:** `2DKG6JcXWN7Ss5jvMx65RKeCSTxU`  
**Immutable Preview:** https://vf-l-tournament-rds013c5b-briefscan-s-projects.vercel.app  

**TECHNISCHER GO:** **NEIN** — P0 behoben + CI grün; Owner-Visuell + Migration + Mobile/PDF-Abnahme offen.

## P0 behoben

Ursache: SELECTs auf noch nicht migrierte `display_name`-Spalten → Query-Fehler → leere Teilnehmerliste.  
Fix: Schema-Fallback-Reads; Writes weiterhin migrationsabhängig.  
Details: `Release-7-1-1/P0-PARTICIPANT-LOAD.md`

## CI Exact HEAD `7ab0297`

| Check | Result |
|-------|--------|
| Type check, lint, build and Node CL tests | PASS |
| Disposable PostgreSQL 17 | PASS |
| Inbox SQL | PASS |
| Release 7.0 E2E | PASS |
| Vercel Preview | PASS |

## Owner-Links (SSO; Vercel Auth)

Base: `https://vf-l-tournament-rds013c5b-briefscan-s-projects.vercel.app`

1. U15-Live: `/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d`
2. U15-PDF: `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan/pdf`
3. U8-PDF: `/admin/turniere/64711cf5-f026-43a5-bd8c-d4b9cbe88e8d/spielplan/pdf`
4. Teilnehmerfeld: `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d?bereich=teilnehmer`
5. Spielplan: `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan`
6. Admin-Dashboard U15: `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d`

Soll nach Fix: **11** bestätigte Teilnehmer, echte Mannschaftsnamen, **22** Ligaspiele (nicht 55), keine „inaktive Teams“-Falschwarnung.

## Migrationen

Datei only — **keine** Prod-Migration. Speichern von Anzeigenamen / `bambini` weiter BLOCKED bis Preview-DB-Freigabe.

## Grenzen

Kein Merge · kein Prod · kein Restore · keine Spielplan-Neugenerierung · kein 7.1.2 · keine vorzeitige GO-Meldung
