# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  

**Exact HEAD (Feature):** `d0ca75b0f68e529275ed08f33802a5e5288407db`  
**TECHNISCHER GO:** **NEIN** — Owner-Reexport + Mobile + Migration-Freigabe offen.

**Vercel Deployment:** `3a9iE5rviiZnCND4oBwwxZ6mbAjc`  
**Immutable Preview:** https://vf-l-tournament-nbfbjwqyc-briefscan-s-projects.vercel.app  
**Branch-Alias:** https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app  

## Erledigt (Feature HEAD `d0ca75b`)

| Thema | Status |
|---|---|
| Teilnehmer-P0 Load | **Owner PASS** |
| U13 PDF Root Cause (5 vs 3) | **nachgewiesen** → `PDF-ROOT-CAUSE-U13.md` |
| Admin-Fidelity U13 / U8 / U15 | **PASS** 3 / 2 / 2 |
| PDF-Matrix 9 Referenzfälle | **PASS** |
| Flexible Endrunden-Felder + Konfliktchecks | **PASS** (14 Unit-Tests) |
| U13 Korrekturvorschlag | vorbereitet, **nicht** ausgeführt |
| Type/Lint/Build/CL + PG17 + Inbox | **PASS** |
| Release 7.0 E2E am Exact HEAD | **PASS** (Re-Run nach einmaligem Flake reopen) |
| CI Exact HEAD | **PASS** |

## Offene Blocker (kein TECHNISCHER GO)

1. Owner-Reexport Admin-PDF U8 / U13 / U15 auf Preview `nbfbjwqyc`
2. U13-Turnier-ID + Match-IDs für Korrekturvorschlag
3. Mannschaftsnamen-/Bambini-Speichern erst nach Migrationsfreigabe
4. Mobile-Owner-Abnahme auf echtem Android
5. Produktions-Preflight Backup-Zeitpunkt Owner-bestätigt

## Owner-Links (SSO)

Base: `https://vf-l-tournament-nbfbjwqyc-briefscan-s-projects.vercel.app`

1. U15-Live: `/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d`
2. U15-PDF: `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan/pdf` — Soll **2**
3. U8-PDF: `/admin/turniere/64711cf5-f026-43a5-bd8c-d4b9cbe88e8d/spielplan/pdf` — Soll **2**
4. U13-PDF: **BLOCKED** — Turnier-ID nachreichen — Soll **3**
5. Teilnehmer: `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d?bereich=teilnehmer`
6. Spielplan: `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan`

## Grenzen

Kein Merge · kein Prod · kein Restore · keine Spielplan-Neugenerierung · keine produktiven Feld-/Zeitänderungen · kein 7.1.2 · keine vorzeitige GO-Meldung
