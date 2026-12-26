# Rollback – Release 7.1.2

## App rollback

If 7.1.2 is later deployed, prefer Vercel rollback to last known good Production deploy **`8468525627`** SHA `dcbacfc65300394947559625533e558f5d613aeb`.

## DB rollback

Kandidat B braucht Funktions-Migrationen. Sie sind **nicht** angewendet.

- Tip remote bleibt `20261210150000`, bis Owner die B-Migration freigibt.
- Geplante Funktionen und DROP-Rollback: [MIGRATION-CANDIDATE-B.md](./MIGRATION-CANDIDATE-B.md)
- Preflight dump (schema `public`): `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-1-hotfix-r712-final-preflight-202612261942189.dump`
- SHA-256: `4F7F0145A803DD772DA9AE44DB0B19D7EB559F7C88ED23A07DD760C3C5AF3D2A`
- Restore only with separate Owner freigabe. Do not run destructive down-migrations on shared prod.

## Current gate

**CANDIDATE B – FINAL PRODUCTION GATE – BLOCKED** — do not merge or deploy.
