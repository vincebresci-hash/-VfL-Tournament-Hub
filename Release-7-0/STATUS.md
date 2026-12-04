# Release 7.0 – Status

Stand: 2026-12-04

## Ergebnis

- Branch: `feat/release-7-0-smart-live-qr-sponsors`
- Token-Fix-Commit: `43f62f767b0787cd874b92fdd341a9d915238f14`
- PR [#141](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/141) bleibt
  `OPEN` / `Draft` (HEAD folgt dem letzten Docs-/Check-Commit auf dem Branch).
- Technischer Release Candidate: **GO**.
- Token-Fix (Code): **produktionsbereit**, CI grün, Produktion noch auf 6.2.1.
- Supabase Pro-Backups: **8 COMPLETED**, neuester Punkt
  **2026-12-04 04:01:31 UTC**. **Kein Restore-Test.**
- Produktionsausführung Release 7: **NO-GO** bis ausdrücklicher Freigabe,
  Inbox-Sicherung und kontrolliertem Migrationsfenster.
- Empfohlener Weg: **A** – Token-Hotfix zuerst, Release 7 danach.
- Kein Merge, kein produktives Deployment, kein Restore, kein neues Projekt.

## Gates (Token-Fix / Branch)

- [CL Tests 47396160717](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47396160717)
- [CL Tests 47396171153](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47396171153)
- [Inbox SQL 47396171054](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47396171054)
- [E2E 47396160807](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47396160807)
- Preview: [CwXgt84jYV7BXBjunPnh2xJG6UFH](https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/CwXgt84jYV7BXBjunPnh2xJG6UFH)

## Produktion

- App: Release **6.2.1** `3ee4074` (Security-Hotfix). Rollback-Kandidat: derselbe
  Stand — **nicht** `0b1cc2c`.
- DB-Projekt: `ogopebvpojuvheimzged`. Migrationen Release 7 unangewendet.
- Storage manuell: avatars 5, club-logos 195 gesichert; inbox 9 offen.
- Match-Differenz 299 vs. 249 ungeklärt; Vergleichsbasis 249.

Details: `PRODUCTION-PREFLIGHT.md`, `DEPLOYMENT-RUNBOOK.md`, `SECURITY.md`.
