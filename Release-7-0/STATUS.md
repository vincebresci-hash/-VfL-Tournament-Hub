# Release 7.0 – Status

Stand: 2026-12-04, 21:25 +01:00

## Ergebnis

- Branch: `feat/release-7-0-smart-live-qr-sponsors`
- Release-7-HEAD: `b4f4744415cdb52972fe9790e6241f8b7b882aed`
- PR [#141](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/141) bleibt
  `OPEN` / `Draft` (MERGEABLE).
- Technischer Release Candidate: **GO**.
- Produktion: Release **6.2.2** `b23828b` / Deploy `8295037167` (Token-Hotfix live).
- Supabase Pro-Backups: **8 COMPLETED**, Dashboard-bestätigt, Punkt
  **2026-12-04 04:01:31 UTC**. **Kein Restore-Test.**
- Dump / Inbox / privilegierte Counts / `schema_migrations`: **blockiert** — lokal
  fehlen `SUPABASE_DB_URL` und `SUPABASE_SERVICE_ROLE_KEY`.
- Produktionsausführung Release 7: **NO-GO** bis ausdrücklicher Freigabe.
- Weg A (Token-Hotfix zuerst): **erledigt**. Nächster Schritt: Release-7-Fenster.
- Kein Merge von #141, kein R7-Deploy, kein Restore, kein neues Projekt.

## Gates (`b4f4744`)

- [CL Tests push 47417355216](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47417355216)
- [CL Tests PR 47417363471](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47417363471)
- [Inbox SQL 47417363575](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47417363575)
- [E2E 47417355173](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47417355173)
- Vercel Preview: success

## Produktion

- App: Release **6.2.2** `b23828b`. Rollback-Kandidat: derselbe Stand /
  Deploy `8295037167`.
- DB-Projekt: `ogopebvpojuvheimzged`. Beide Release-7-Migrationen unangewendet
  (Schema-Probe: `live_published_at` / Sponsor-`role` fehlen).
- Storage manuell: avatars 5, club-logos 195 gesichert (Hashes OK); inbox 9 offen;
  logischer Dump offen.
- Match-Differenz 299 vs. 249 ungeklärt; Vergleichsbasis 249.

Details: `PRODUCTION-PREFLIGHT.md`, `DEPLOYMENT-RUNBOOK.md`, `SECURITY.md`.
