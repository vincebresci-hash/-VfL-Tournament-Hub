# Production-Migrationsplan – Kandidat B

Stand: 2026-12-26 23:10  
**Nicht ausführen ohne separate Owner-Freigabe.** Shared Preview/Production DB `ogopebvpojuvheimzged`.

## Reihenfolge nach Freigabe

1. Frischen logischen Dump + SHA-256 erzeugen.
2. Nur Funktions-Migrationen anwenden, keine Tabellenänderung, keine Datenkorrektur, keine Spielzeit-/Pausenänderung:
   - `20261226190000_release_7_1_2_atomic_ops.sql`
   - `20261226220000_helper_knockout_assign.sql`
3. Read-only prüfen: neue RPCs vorhanden; `helper_finish_match` unverändert; bestehende Helfer-Tokens gültig; U9-vormittags-Zeiten unverändert, sofern keine separate Owner-Korrektur.
4. App deploy erst nach erfolgreicher Migration **und** `VFL_MODULE_F_WRITES=1`. `VFL_EMERGENCY_SCHEDULE_WRITES` bleibt unset.
5. Smoke: bestehender Helfer-Link, ein KO-Finish auf isoliertem Testturnier nur mit Owner-Freigabe.

## Abwärtskompatibilität

- 7.1.1 Production ruft die neuen RPCs nicht auf.
- Alte Helper-RPCs und Multi-Field-Migration `20261210150000` bleiben.
- Fehlt die Migration nach App-Deploy, bleiben F-Writes fail-closed.
- Beide Migrationen sind `CREATE OR REPLACE FUNCTION` plus Grants; keine Tabellen- oder Matchdatenänderung.

## Backup

- Dump: `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-1-hotfix-r712-final-preflight-202612261942189.dump`
- SHA-256: `4F7F0145A803DD772DA9AE44DB0B19D7EB559F7C88ED23A07DD760C3C5AF3D2A`
- Größe: 1310654 bytes, re-verified 2026-12-26 22:55
- Vor produktiver Migration trotzdem frischen Dump erzeugen.

## Rollback

- App: Vercel auf Production-Deploy `8468525627` / SHA `dcbacfc`.
- DB: neue Funktionen `DROP FUNCTION` nur mit Owner-Freigabe:
  - `apply_knockout_control_writes(uuid, jsonb)`
  - `apply_emergency_schedule_patches(uuid, jsonb, jsonb)`
  - `assert_release_7_1_2_ops_write_auth(text)`
  - `helper_assign_knockout_participants(text, uuid, integer, uuid, uuid, uuid, uuid)`
- Daten-Restore nur aus checksummiertem Dump, ebenfalls nur mit Freigabe.

## Nachweis

GitHub Disposable PostgreSQL 17 auf `57e49ef`: `COMPETITION_POSTGRES_RESULT PASS` 279/279. Enthalten: atomarer KO-Fill, Idempotenz, stale-`row_version`-Rollback, Helfer-KO-Zuordnung, Grants, Feld-Scope, unveränderte Zeit/Feld/Dauer 9. Isolated E2E `52014442132` hat beide Migrationen angewendet.
