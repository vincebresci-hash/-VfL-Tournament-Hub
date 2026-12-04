# Release 7.0 – Security

Stand: 2026-12-04, 21:40 +01:00 · Release-7-HEAD `eda5985e2bb21ccaef62fd9ed1d9a29ee980865c`

## Ergebnis

Token-P0-Fix ist in Produktion (Release **6.2.2**, `b23828b` / Deploy
`8295037167`). Der Release-7-Branch enthält denselben Fix über den Main-Sync
sowie die additiven Schemaänderungen für Live/Sponsors/Completed-Lock. Kein Merge
von PR #141, keine produktive Migration, kein Restore in diesem Preflight.

`npm audit --omit=dev` auf `58d5087`: **0** vulnerabilities.

## Token-P0 (Produktion behoben)

- Ursache: direktes `.from("secure_access_tokens").update` im Cookie-Client →
  SQLSTATE `42501`.
- Fix: `rotate_participation_cancellation_token` (bereits produktiv, SECURITY
  DEFINER, EXECUTE nur `authenticated`, RBAC
  `applications.decide`/`cancellations.manage`).
- Hotfix-PR [#142](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/142)
  gemergt; Hotfix-Commit `95ba669`.
- Keine Tabellen-GRANTs, keine neue Migration für den Token-Fix.
- RPC-Fehler → keine Annahme-Mail; erfolgreiche Rotation revoked alte Hashes.
- Gast-Recovery unverändert (`revoke_secure_access_token_by_hash` / Service Role).

## Completed-Lock / RLS (Release 7, noch unangewendet)

Trigger sperrt Elternzeilen mit `FOR UPDATE`, blockiert Mutationen an
abgeschlossenen Turnieren. Sponsor- und Live-Publish-Pfade bleiben
RBAC-/Publish-gated. Migrationen sind additiv und lassen die laufende 6.2.2-App
zwischen DB- und App-Rollout lauffähig.

## Backup-Sicherheitslage

- Pro-Tarif: 8 physische Backups COMPLETED; Punkt 2026-12-04 04:01:31 UTC
  (Dashboard bestätigt). **Nicht restore-getestet.**
- Storage: avatars/club-logos/inbox (9) lokal mit Manifest-Hashes gesichert.
- Logischer Dump fehlt (Docker für CLI-Dump nicht verfügbar) — Restrisiko,
  abgefedert durch Pro-Backups.
- App-Rollback: Release **6.2.2** (`b23828b` / `8295037167`).

## Gates

Siehe `STATUS.md` und `PRODUCTION-PREFLIGHT.md` für CI-Links auf `58d5087`.
