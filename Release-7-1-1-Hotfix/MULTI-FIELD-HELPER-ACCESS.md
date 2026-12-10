# Multi-Field Helper Access – Feature Spec & Status

Stand: 2026-12-10 · Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes` · PR #151  
Security: `MULTI-FIELD-HELPER-SECURITY.md`  
Migration report: `MULTI-FIELD-HELPER-MIGRATION-REPORT.md`  
UI: `MULTI-FIELD-HELPER-UI-REGRESSION.md`

**Code:** implemented · **Remote migration:** **APPLIED** (`20261210150000` tip)

---

## Admin UI

- Multi-Select · Alle / Löschen · ≥1 Pflicht · Label · 1h/6h/12h/24h
- Ein Link + ein QR · Overlaps erlaubt · bestehende Zugänge nicht deaktiviert

## Helper UI

| Grants | Default |
|---|---|
| 1 | Legacy Feld-Board |
| ≥2 | `/helper/uebersicht` grid of full field boards + switcher |

## Server

Join table · `issue_tournament_helper_token_multi` · resolve `field_ids` · mutation membership · single-field BC.
