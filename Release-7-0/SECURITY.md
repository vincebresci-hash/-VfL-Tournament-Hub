# Release 7.0 – Security

Stand: 2026-12-04 · Token-Fix `43f62f767b0787cd874b92fdd341a9d915238f14`

## Ergebnis

Token-P0-Fix ist auf dem Branch, CI-grün und migrationsfrei. Produktion läuft
weiterhin Release 6.2.1 (`3ee4074`) und enthält den Fix noch nicht. Kein Merge,
keine produktive Migration, kein Restore.

## Token-P0

- Ursache: direktes `.from("secure_access_tokens").update` im Cookie-Client →
  SQLSTATE `42501`.
- Fix: `rotate_participation_cancellation_token` (bereits produktiv, SECURITY
  DEFINER, EXECUTE nur `authenticated`, RBAC
  `applications.decide`/`cancellations.manage`).
- Keine Tabellen-GRANTs, keine neue Migration.
- RPC-Fehler → keine Annahme-Mail; erfolgreiche Rotation revoked alte Hashes.
- Gast-Recovery unverändert (`revoke_secure_access_token_by_hash` / Service Role).
- CRLF-Normalisierung im Gast-Recovery-Self-Check: nur Testleselogik, keine
  Geschäftsänderung.

## Completed-Lock / RLS

Unverändert gegenüber dem freigegebenen Race-Nachweis: Trigger sperrt Elternzeilen
mit `FOR UPDATE`, blockiert Mutationen an abgeschlossenen Turnieren. Sponsor- und
Live-Publish-Pfade bleiben RBAC-/Publish-gated.

## Backup-Sicherheitslage

- Pro-Tarif: 8 physische Backups COMPLETED; neuester Punkt
  2026-12-04 04:01:31 UTC. **Nicht restore-getestet.**
- Manuelle öffentlichen Storage-Hashes vorhanden; private Inbox fehlt.
- App-Rollback: nur 6.2.1 (`3ee4074`), nicht das Hotfix-lose 6.2.

## Gates

Siehe `STATUS.md` und `PRODUCTION-PREFLIGHT.md` für CI-Links auf dem aktuellen
Branch-HEAD.
