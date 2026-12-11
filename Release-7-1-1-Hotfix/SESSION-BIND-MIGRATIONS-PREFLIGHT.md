# Release 7.1.1 Hotfix – Session-Bind Migrations-Preflight

**Stand:** 2026-12-08  
**Prepared SQL Commit-Bezug:** Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes` · Acceptance HEAD `470cc471815e52a2ace3de204f40faeb6b90e702` (SQL eingeführt/geprüft ab `3ddb6cf`)  
**Datei:** `Release-7-1-1-Hotfix/PREPARED-20261208190000_helper_token_session_bind.sql`  
**Status:** **APPLIED** auf shared DB `ogopebvpojuvheimzged` (bedingte Owner-Freigabe) – siehe `SESSION-BIND-MIGRATION-APPLY.md`  
**Remote tip (shared DB):** `20261208190000` (Session-Bind) · Reset `…160000` erhalten

---

## 1. Ursachenbestätigung

| Ursache | Nachweis |
|---|---|
| `exchange` setzt `session.expires_at = now()+TTL` (Clamp 300…86400) | `20261206121000_release_7_1_helper_tokens.sql` |
| Unabhängig von `token.expires_at` | dieselbe Function |
| Cookie war künstlich verkürzt | App-Historie; jetzt `secondsUntilHelperExpiry` ≤72h |
| Token ist kein Einmal-Token | Exchange ohne Consume; nur `last_used_at` |
| `?token=` Strip → Cookie-Verlust wirkt einmalig | `HelperTokenExchange` |
| Keine Tabellen-SELECT/UPDATE für `service_role` | Migration GRANTs nur EXECUTE RPCs |

## 2. SQL-Diff (kurz)

- `CREATE OR REPLACE` `exchange_tournament_helper_token` → `v_expires := v_token.expires_at`
- `CREATE OR REPLACE` `resolve_helper_session` → liefert `token_expires_at`, `token_created_at`
- EXECUTE weiterhin nur `service_role`
- **Keine** `GRANT SELECT/UPDATE` auf Helper-Tabellen (Owner-Vorgabe)

## 3. Sicherheitsbewertung

| Check | Ergebnis |
|---|---|
| SECURITY DEFINER + `search_path=public` | erhalten |
| anon/authenticated EXECUTE | weiterhin REVOKE |
| Öffentliche Schreibrechte | keine neu |
| Pauschale service_role Table-Grants | **nein** |
| Absolute Ablaufzeit bei Writes | Token-Check in resolve + helper_* RPCs |
| Re-Exchange verlängert nicht | Session endet am Token-Ende |
| Widerruf/Erneuerung | bestehende RPCs unverändert |

## 4. Auswirkungen

| Bereich | Wirkung nach Apply |
|---|---|
| Bestehende Tokens | unverändert gültig bis `expires_at` |
| Bestehende Sessions | alte short-TTL Sessions bleiben bis deren `expires_at`; neuer Exchange bindet absolut |
| Laufende Spiele / Ergebnisse | keine |
| Produktive App vor Deploy | neue RPC-Signatur kompatibel (gleiche Argumente); Rückgabefelder additiv |
| Preview≡Prod shared DB | **Apply = Prod-Schemaänderung** |

## 5. Isolierte Tests

Disposable PG17 Suite lädt prepared SQL und prüft Bind/Re-Exchange/Expired/keine Table-Grants  
(`supabase/tests/release_7_1_1_helper_session_bind.sql`).  
CI Exact HEAD `470cc47`: **180/180 PASS** (Champions League / Disposable PostgreSQL 17).

## 6. Backup / Rollback (für spätere Freigabe)

- Bestehendes Reset-Backup: `release-7-1-1-hotfix-reset-mig-20261208-183522.dump`  
  SHA-256 `8F114CD3C2EAC8EE8A3F6770492EB2189E315FFA2219DFB91B74304615C5CC97`
- Vor Apply: neues natives Backup empfohlen
- Rollback: vorherige Function-Bodies aus `20261206121000_…helper_tokens.sql` wiederherstellen

## 7. Freigabegrenze / Apply

Bedingte Owner-Freigabe erteilt und Apply ausgeführt (`SESSION-BIND-MIGRATION-APPLY.md`).  
Backup SHA-256 `AFAB57BFB53C6748D8E3945C5FEA71F3007B511EC7FDEDC28543A6E3A4B76DC8`.  
Rollback: `ROLLBACK-20261208190000_helper_token_session_bind.sql` (nur auf ausdrückliche Anweisung).  
Shared DB Preview≡Production bestätigt (`ogopebvpojuvheimzged`).
