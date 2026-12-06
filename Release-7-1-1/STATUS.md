# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  
**HEAD:** `b46ab46`  
**TECHNISCHER GO:** **NO-GO** (wartet CI + Owner-PDF-Reexport)

## Erledigt
- Owner-U15-PDF (3 Seiten) analysiert und archiviert
- Ursache: isolierte Gesamttabelle bei 11 Teams ohne Primary-Page-Pack
- Fix: `packPrimaryPage` + Partner-Grid 4-spaltig
- Agent: PDF-Matrix PASS, Admin-Fidelity U15 = **2 Seiten**
- Mobile LiveMatchCard side-by-side; Chromium Overflow = 0

## Offen vor TECHNISCHER GO
- [ ] CI auf Exact HEAD `b46ab46` grün
- [ ] Owner Admin-Reexport U15 auf Preview = exakt 2 Seiten
- [ ] WebKit-Viewport (lokal BLOCKED: Browser nicht installiert)
- [ ] Finale Docs nach CI

## Grenzen
Kein Merge · kein Prod · keine produktiven Mutationen
