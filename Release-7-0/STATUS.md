# Release 7.0 – Status

Stand: 2026-12-04, 20:50 +01:00

## Ergebnis

- Branch: `feat/release-7-0-smart-live-qr-sponsors`
- Release-7-HEAD: `58d5087665aeea4cdb1a461bb3db65bdfb8cfbaa`
- PR [#141](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/141) bleibt
  `OPEN` / `Draft` (MERGEABLE, CLEAN).
- Technischer Release Candidate: **GO**.
- Produktion: Release **6.2.2** `b23828b` / Deploy `8295037167` (Token-Hotfix live).
- Supabase Pro-Backups: **8 COMPLETED** (Auftraggeber); dokumentierter Punkt
  **2026-12-04 04:01:31 UTC**. **Kein Restore-Test.** Vor Migration Dashboard
  auf aktuellsten COMPLETED-Punkt prüfen.
- Produktionsausführung Release 7: **NO-GO** bis ausdrücklicher Freigabe,
  bestätigtem Backup-Punkt, idealerweise Inbox-/Dump-Sicherung und kontrolliertem
  Migrationsfenster.
- Weg A (Token-Hotfix zuerst): **erledigt**. Nächster Schritt: Release-7-Fenster.
- Kein Merge von #141, kein R7-Deploy, kein Restore, kein neues Projekt.

## Gates (`58d5087`)

- [CL Tests push 47409870150](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47409870150)
- [CL Tests PR 47409880108](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47409880108)
- [Inbox SQL 47409880211](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47409880211)
- [E2E 47409870442](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47409870442)
- Preview: [BXzVN4FqU8q8sqZU2wzhtETMTxps](https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/BXzVN4FqU8q8sqZU2wzhtETMTxps)
  (Deploy `8295509858`)

## Produktion

- App: Release **6.2.2** `b23828b`. Rollback-Kandidat: derselbe Stand /
  Deploy `8295037167`.
- DB-Projekt: `ogopebvpojuvheimzged`. Beide Release-7-Migrationen unangewendet
  (Schema-Probe: `live_published_at` / Sponsor-`role` fehlen).
- Storage manuell: avatars 5, club-logos 195 gesichert (Hashes OK); inbox 9 offen;
  logischer Dump offen.
- Match-Differenz 299 vs. 249 ungeklärt; Vergleichsbasis 249.

Details: `PRODUCTION-PREFLIGHT.md`, `DEPLOYMENT-RUNBOOK.md`, `SECURITY.md`.
