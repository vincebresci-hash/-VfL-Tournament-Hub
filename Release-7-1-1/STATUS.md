# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  
**Feature-Commit (P0 Load):** `7ab0297486779e17d343e8cea37791f1af026557`  
**Docs tip vor diesem Push:** `f78592c`  
**Exact HEAD:** `33947860040bcd10331983745dffc5dc741d74e6`

**TECHNISCHER GO:** **NEIN** — offene Abnahmeblocker (siehe unten).

**Vercel Deployment-ID:** `DFYtqZ552Hdm7K83ajQTUh4W51BS`  
**Immutable Preview:** https://vf-l-tournament-32djy9yc5-briefscan-s-projects.vercel.app  

## Erledigt (technisch)

| Thema | Status |
|---|---|
| Teilnehmer-P0 Load (Schema-Fallback) | **Owner PASS** |
| PDF-Matrix U8=2 / U15=2 / U13 CL18 Top16=3 | **PASS** (Chromium Admin-Print-CSS) |
| Tertiary Bracket Page + cl-multi primary densify | implementiert |
| PG17 Competition (90 Migrationen inkl. 7.1.1) | **PASS** 170/170 |
| CI Exact HEAD (Type/Lint/Build/CL, Inbox, PG17, e2e, Vercel) | **PASS** |
| Unit: pdf-layout + release-7-1-1 | **PASS** |
| Migrationsdokumentation | `MIGRATIONS.md` |
| U13-Zeiten Codeanalyse | `U13-ENDRUNDENZEITEN.md` (Daten-ID BLOCKED) |

## Migrationen

Datei only — **keine** Prod-/Preview-Migration (shared DB).  
Speichern Anzeigenamen / `bambini` weiter **BLOCKED** bis Owner-Freigabe.  
Isoliert (disposable PG17): Migrationen angewendet + Regression PASS.

## Preview-DB

Preview teilt voraussichtlich die Produktions-Supabase — daher keine Testmigration und keine Testdaten dort.

## Offene Blocker (kein TECHNISCHER GO)

1. Owner-Reexport Admin-PDF U8 / U13 / U15 nach PDF-Fix  
2. U13-Turnier-ID + lesender Abgleich der Endrundenzeiten (HF 17:25 / Finale 17:30 / P3 17:35)  
3. Mannschaftsnamen-Speichern + Bambini vollständige Funktionsabnahme erst nach Migration  
4. Mobile-Owner-Abnahme auf echtem Android  
5. Finales CI am Exact HEAD dieses Commits + neues Preview-Deployment  
6. Produktions-Preflight Backup-Zeitpunkt Owner-bestätigt  

## Owner-Links (SSO; Vercel Auth)

Base (älteres Preview bis Redeploy): siehe vorherige Deployment-URL; nach Push neues Immutable Preview bereitstellen.

1. U15-Live: `/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d`
2. U15-PDF: `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan/pdf`
3. U8-PDF: `/admin/turniere/64711cf5-f026-43a5-bd8c-d4b9cbe88e8d/spielplan/pdf`
4. U13-PDF: **BLOCKED** — Turnier-ID Owner nachreichen
5. Teilnehmerfeld: `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d?bereich=teilnehmer`
6. Spielplan Schnellbearbeitung: `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan`
7. Bambini-Auswahl / Live / PDF: **BLOCKED** bis Migration + Testturnier (nicht auf Prod-DB)

## Grenzen

Kein Merge · kein Prod · kein Restore · keine Spielplan-Neugenerierung · keine produktiven Zeitänderungen · kein 7.1.2 · keine vorzeitige GO-Meldung
