# Release 7.0 – Status

Stand: 2026-12-04

## Ergebnis

- Branch: `feat/release-7-0-smart-live-qr-sponsors`
- Finaler Code-HEAD (Token-Fix): `43f62f767b0787cd874b92fdd341a9d915238f14`
- PR-/Dokumentations-Stand: Docs-Commit `94586906780f84ec2ac1d0cc98d05e601056caac`
  plus ggf. nachgezogene STATUS-Korrekturen auf demselben Draft-Branch
- PR [#141](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/141) bleibt `OPEN` und `Draft`.
- Technischer Release Candidate: **GO**.
- Token-Fix (Code): **produktionsbereit**, CI grün, noch nicht in Vercel-Produktion.
- Produktionsausführung Release 7: **NO-GO**, bis Backup-/Restore-Nachweis,
  Sicherung der privaten Inbox-Anhänge, ausdrückliche Freigabe und die
  geordnete Anwendung der beiden ausstehenden Migrationen vorliegen.
- Kein Merge, kein produktives Deployment und keine produktive Mutation wurden
  ausgeführt.

## Token-P0

- Commit `43f62f7` rotiert Teilnahme-Tokens über
  `rotate_participation_cancellation_token`.
- Keine Tabellen-GRANTs, keine neue Migration.
- Node-Vertrag und disposable PostgreSQL-17-Verträge für Grants, RBAC-Deny und
  atomaren Replace: PASS.
- GitHub-CI auf dem Fix-HEAD: Quality/Node/Build, PG17, Inbox-SQL und E2E grün.

## Finale Korrekturen (Release 7 Feature-Stand)

- Match-Mutationen und Turnierabschluss synchronisieren auf derselben
  `tournaments`-Elternzeile.
- Mehrseiten-PDF, A4/A3-QR und mobile Live-Seite wie zuvor abgenommen.

## Gates auf Token-Fix-HEAD `43f62f7`

- [Champions League Tests 47394659846](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47394659846)
- [Champions League Tests 47394669818](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47394669818)
- [Inbox SQL 47394669362](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47394669362)
- [Release 7.0 E2E 47394659715](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47394659715)
- Vercel Preview: [BqfShwXXzxCDTi47Zj1NTsqhEp9T](https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/BqfShwXXzxCDTi47Zj1NTsqhEp9T)

## Produktions-Preflight

- Beide Release-7-Migrationen weiter unangewendet.
- Öffentliche Storage-Backups (`avatars` 5, `club-logos` 195) vorhanden und nicht
  überschrieben.
- `inbox-attachments` (9) und der Datenbank-Dump/Restore fehlen.
- Match-Differenz 299 vs. 249 ungeklärt; Restore-Basis 249.
- Details in `PRODUCTION-PREFLIGHT.md` und `DEPLOYMENT-RUNBOOK.md`.
