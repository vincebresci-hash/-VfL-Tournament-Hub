# Release 7.1.1 Hotfix – Production Preflight

Stand: 2026-12-08 · kein Merge · kein Prod-Deploy

## Verdict

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

Session-Bind (`…190000`) und Extra-Time (`…200000`) sind auf der shared DB `ogopebvpojuvheimzged` angewendet und verifiziert.  
Reset (`…160000`) unverändert erhalten.  
Keine zusätzlichen öffentlichen Schreibrechte / keine pauschalen Tabellen-Grants.

## Datenbank-Änderungen

| Migration | Status |
|---|---|
| `20261208160000_release_7_1_1_helper_reset_live_match.sql` | applied |
| `20261208190000_helper_token_session_bind.sql` | applied |
| `20261208200000_helper_extra_time_period.sql` | applied |

## Backups (vor Applies)

- Session-Bind backup SHA: `AFAB57BFB53C6748D8E3945C5FEA71F3007B511EC7FDEDC28543A6E3A4B76DC8`
- Extra-Time backup SHA: `29AD5446FE3C2AD531E4CFDE24A0AB7D90D0BB80D4237FB7D5E96816282F6D21`
- Beide mit `pg_restore -l` verifiziert.

## Sicherheits-/Kompatibilitätsstatus

- SECURITY DEFINER + `search_path=public` verifiziert
- RPC-Signaturen Session-Bind/Reset unverändert
- `helper_start_extra_time` nur `service_role` EXECUTE
- Keine neuen Tabellen-Grants für anon/authenticated/service_role
- Laufende Spiele/U7/U15 lesend unverändert bestätigt

## Noch ausstehend

- Finale CI/Preview-Pin am letzten Commit: PASS (80010f2, dpl_BGGAAaAJosasrTCnP1HZsshEd2Fc)
- Owner-Browser-Abnahme

