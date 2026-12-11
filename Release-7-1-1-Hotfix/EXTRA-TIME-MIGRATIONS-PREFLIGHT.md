# Release 7.1.1 Hotfix – Verlängerung (Extra Time) Migrations-Preflight

**Stand:** 2026-12-08  
**Datei:** `Release-7-1-1-Hotfix/PREPARED-20261208200000_helper_extra_time_period.sql`  
**Status:** **APPLIED** auf shared DB `ogopebvpojuvheimzged` (bedingte Owner-Freigabe)  
**Apply-Log:** `EXTRA-TIME-MIGRATION-APPLY.md`

## Kernaussage

Die Migration war technisch notwendig (keine ehrliche ET-Periodik mit Altspalten), sicher (RPC-only + keine table-grants) und rückwärtskompatibel. Apply erfolgreich, verifiziert.

## Sicherheitscheck (Post-Apply)

- `helper_start_extra_time` EXECUTE: nur `service_role`
- SECURITY DEFINER: true
- `search_path=public`: gesetzt
- Keine neuen Tabellen-Grants auf `tournaments`/`tournament_matches`
- Session-Bind/Reset-RPCs unverändert

## Tests

- Disposable PostgreSQL 17 Contract Suite: **205/205 PASS**
- Darin Extra-Time Subsuite: **25/25 PASS**

## Hinweis

`extra_time_minutes` wurde auf produktiven Turnieren **nicht** pauschal gesetzt. Konfiguration bleibt explizite Turnierentscheidung.
