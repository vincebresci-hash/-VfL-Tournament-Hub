# Release 7.1.1 – IMPLEMENTATION

## HEAD
Draft PR #150 · `feat/release-7-1-1-live-mobile-pdf-polish` (Exact HEAD nach Docs-Commit)

## PDF
- Owner-Gate **PASS** (U15 Admin-Export exakt 2 A4-Seiten).
- Paginierung **beibehalten**: `planPdfPagination.packPrimaryPage` + Partner-Grid.
- Keine Spielplan-/Ergebnis-/Sponsor-Datenänderungen.

## Mobile / Clock
- `LiveMatchCard` side-by-side grid; Chromium overflow 0.
- Public Restspielzeit via shared countdown; tick + pause freeze nachgewiesen.

## Grenzen
Kein Merge, kein Prod ohne ausdrückliche Freigabe.
