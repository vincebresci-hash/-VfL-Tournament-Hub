# Release 7.1.1 – IMPLEMENTATION

## HEAD
`a99b9e7` on `feat/release-7-1-1-live-mobile-pdf-polish` (Draft PR #150)

## PDF P0 (Owner 3-Seiten-FAIL)

**Owner-Ist:** Seite 1 Liga, Seite 2 nur Gesamttabelle, Seite 3 KO+Partner.  
**Ursache:** Nach Hint-Fix blieb `keepStandingsTogether` ohne ausreichende Pack-Dichte bei 11 Teilnehmern (`pdf-small-tournament` nur ≤10) → Tabelle orphaned. Partner: 185px-Flex → 3+1 Wrap.

**Fix:**
- `planPdfPagination.packPrimaryPage` → Klasse `pdf-pack-primary-page`
- Partner CSS-Grid `repeat(n≤4, 1fr)`
- Regression: Matrix + `test:pdf-u15-fidelity-711` (Admin-Fidelity, echte Chromium-Print)

Keine Spielplan-/Ergebnis-/Sponsor-Datenänderungen.

## Mobile P0
`LiveMatchCard`: eine 3-Spalten-Grid (Heim | Score/Uhr | Gast) auf allen Breiten; Overflow-Report Chromium 0.

## Grenzen
Kein Merge, kein Prod, Owner-Reexport auf Preview noch ausstehend vor finalem TECHNISCHER GO.
