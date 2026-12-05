# Release 7.0 – Status

Stand: 2026-12-04, 22:30 +01:00

## Ergebnis

- **Produktion: GO** — Release 7.0 ist ausgerollt.
- Main HEAD: `3843f22c5fb5e76d2f5fe6bf4a12e8e1a52aadf8` (Merge PR #141)
- Vercel Production Deploy: **`8297886925`** (success)
- Feature-Branch HEAD vor Merge: `6416cab6af227d9a580c7c4f3c0b9d0914a3d19b`
- PR [#141](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/141): **MERGED**
- DB-Migrationen angewendet auf `ogopebvpojuvheimzged`:
  1. `20261202095247_release_7_0_smart_live_sponsors`
  2. `20261203120000_lock_completed_tournament_matches`
- Produktiver App-Stand / Rollback-Ziel für Hotfixes auf 7.0: `3843f22` / Deploy `8297886925`
- Historischer Revert-von-7.0-auf-6.2.2: `b23828b` / Deploy `8295037167` (nur falls 7.0 selbst zurückgenommen würde)

## Bestand vorher = nachher

31 Turniere · 249 Matches · 289 Apps · 5 Partner · 14 Zuordnungen · 227 Tokens

## Hinweise

- `live_published_at` ist für alle Turniere noch `NULL` (Publish-Gate bewusst zu).
- Manueller Dump / Restore-Test: Restrisiko, akzeptiert; 8 Pro-Backups vorhanden.
- Details: `PRODUCTION-PREFLIGHT.md`, `DEPLOYMENT-RUNBOOK.md`.
