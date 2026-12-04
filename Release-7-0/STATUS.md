# Release 7.0 – Status

Stand: 2026-12-04, 21:40 +01:00

## Ergebnis

- Branch: `feat/release-7-0-smart-live-qr-sponsors`
- Release-7-HEAD: `eda5985e2bb21ccaef62fd9ed1d9a29ee980865c`
- PR [#141](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/141) bleibt
  `OPEN` / `Draft` (MERGEABLE / CLEAN).
- Technischer Release Candidate: **GO**.
- Produktion: Release **6.2.2** `b23828b` / Deploy `8295037167`.
- Pro-Backups: **8 COMPLETED**, Punkt **2026-12-04 04:01:31 UTC** (Dashboard).
- Privilegierte Counts + Migrationshistorie: erledigt (CLI linked).
- Inbox 9: lokal gesichert. Manueller Dump: Restrisiko (kein Docker).
- Produktionsausführung Release 7: **NO-GO** bis ausdrücklicher Freigabe.
- Weg A erledigt. Kein Merge, kein R7-Deploy, kein Restore, kein neues Projekt.

## Gates (`eda5985`)

- [CL Tests push 47418359563](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47418359563)
- [CL Tests PR 47418370842](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47418370842)
- [Inbox SQL 47418370811](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47418370811)
- [E2E 47418359316](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47418359316)

## Produktion / DB

- Rollback App: `b23828b` / `8295037167`
- Remote letzte Migration: `20261201120000`
- Offen remote: `20261202095247`, `20261203120000`
- Bestand: 31 / **249** / 289 Apps / 5 Partner / 14 Zuordnungen / 227 Tokens

Details: `PRODUCTION-PREFLIGHT.md`, `DEPLOYMENT-RUNBOOK.md`, `SECURITY.md`.
