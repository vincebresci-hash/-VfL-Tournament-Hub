# Release 7.1.1 Hotfix – Production Preflight

Stand: 2026-12-09 · kein Merge · kein Prod-Deploy

## Verdict

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

Exact HEAD: `c78cf308809da3973eee7780f76395137aa394cc`  
Preview: https://vf-l-tournament-jfkn4i05n-briefscan-s-projects.vercel.app  
Deployment: `dpl_8p2hjZadkxLLWntJjSQZ7U4eqnsg` · READY

Session-Bind (`…190000`) und Extra-Time (`…200000`) sind auf der shared DB `ogopebvpojuvheimzged` angewendet und verifiziert.  
Reset (`…160000`) unverändert erhalten.  
Owner-Korrekturen (QR-Reveal, Kontrast, Weitere Spiele) **ohne** weitere Migration und **ohne** neue Production-Secrets.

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

## QR-Sicherheitsbewertung (Owner-Korrektur)

| Punkt | Bewertung |
|---|---|
| Speicherort Klartext | Nur React-State während Anzeige + AES-256-GCM HttpOnly Cookie `path=/admin` |
| DB | weiterhin nur `token_hash` |
| Browser-Storage | kein localStorage/sessionStorage für Tokens |
| Bindung | Cookie-Payload an Admin-`userId`; Reveal-Action prüft RBAC + aktive Token-Zeile |
| Invalidierung | Widerruf / Erneuern / Alle deaktivieren / Logout |
| Absolute Frist | `createdAt + 30 Min`, Reload verlängert nicht |
| Multi-Entry | Upsert behält Geschwister-Zugänge; Cap 8; Soft-Budget-Test |
| Secrets | nutzt vorhandenes `SUPABASE_SERVICE_ROLE_KEY` (oder optional `HELPER_TOKEN_REVEAL_SECRET`); keine neuen Prod-Secrets gesetzt |
| Logs | keine Klartext-Token-Logs in Actions/Reveal |

## Noch ausstehend

- Owner-Browser-Abnahme (inkl. authentifizierte Visuals Light/Dark Device)
