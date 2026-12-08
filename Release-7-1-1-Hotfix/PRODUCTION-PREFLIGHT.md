# Release 7.1.1 Hotfix – Production Preflight

Stand: 2026-12-08 · kein Merge · kein Prod-Deploy

## Verdict

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

Session-Bind (`…190000`) und Extra-Time (`…200000`) sind auf der shared DB `ogopebvpojuvheimzged` angewendet und verifiziert.  
Reset (`…160000`) unverändert erhalten.  
Owner-Korrekturen (QR-Reveal, Kontrast, Weitere Spiele) **ohne** weitere Migration.

## Datenbank-Änderungen

| Migration | Status |
|---|---|
| `20261208160000_release_7_1_1_helper_reset_live_match.sql` | applied (unverändert) |
| `20261208190000_helper_token_session_bind.sql` | applied (unverändert) |
| `20261208200000_helper_extra_time_period.sql` | applied (unverändert) |

**Keine weitere produktive Migration freigegeben oder angewendet.**

## Backups (vor Applies)

- Session-Bind backup SHA: `AFAB57BFB53C6748D8E3945C5FEA71F3007B511EC7FDEDC28543A6E3A4B76DC8`
- Extra-Time backup SHA: `29AD5446FE3C2AD531E4CFDE24A0AB7D90D0BB80D4237FB7D5E96816282F6D21`
- Beide mit `pg_restore -l` verifiziert.

## Sicherheits-/Kompatibilitätsstatus

- SECURITY DEFINER + `search_path=public` verifiziert
- RPC-Signaturen Session-Bind/Reset/Extra-Time unverändert
- Temporäre QR-Anzeige: AES-GCM HttpOnly Cookie `path=/admin`, gebunden an Admin-User; Logout/Widerruf/Erneuerung invalidieren
- Keine Klartext-Tokens in DB / Browser-Storage / Logs
- Keine neuen Tabellen-Grants für anon/authenticated/service_role
- Session-Bind-Logik und Token-Ablaufzeiten unverändert

## Noch ausstehend

- CI/Preview-Pin am Owner-Korrektur-HEAD
- Owner-Browser-Abnahme
