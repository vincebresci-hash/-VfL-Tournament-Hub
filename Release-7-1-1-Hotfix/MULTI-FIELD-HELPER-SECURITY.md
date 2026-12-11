# Multi-Field Helper Access – Security Analysis

Stand: 2026-12-10 · Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes` · PR #151  
**Status:** Analyse + Migration **applied** remote tip `20261210150000` (see Migration-Report)

---

## 1. Ist-Modell (Release 7.1 / 7.1.1)

| Asset | Scope |
|---|---|
| `tournament_helper_tokens.field_id` | genau **ein** Feld (NOT NULL FK) |
| `tournament_helper_sessions` | an `token_id`; kein eigenes `field_id` |
| Plaintext | nie in DB; Hash SHA-256; QR/Link + optional 30‑min Admin-Reveal-Cookie |
| Exchange / Resolve | `service_role` only · Session-Bind an `token.expires_at` |
| Mutationen | `resolve_helper_session` → Match muss `field_id` des Tokens matchen |
| RLS | Admin SELECT; keine anon Policies; Writes nur SECURITY DEFINER |

Threat model already covered for single-field: URL `fieldId` ≠ session → redirect; RPC equality → `Field scope violation`.

---

## 2. Multi-Field Anforderungen (Owner)

- Token darf **nur explizit gewährte** Felder steuern
- Keine Privilege-Escalation über URL / manipulierte `field_id` / Request-Body
- Keine Cross-Field Score-Writes ohne Grant
- Kein Turnier-Mixing
- Keine Auto-Rechte für später hinzugefügte Felder
- Revoke gilt für **alle** Felder des Zugangs
- Bestehende Single-Field-Tokens bleiben gültig
- Absolute Expiry + Session-Bind + Reveal-Security bleiben
- Concurrent Helper-Actions safe (bestehende row locks / match updates)

**Frontend-only ist unzulässig.**

---

## 3. Gewähltes Design

**Join-Tabelle** `tournament_helper_token_fields (token_id, field_id)`:

- Echte FKs + CASCADE bei Token-Revoke/Delete und Feld-Delete
- Membership-Query in jedem Helper-RPC
- `tournament_helper_tokens.field_id` bleibt als **Primary/Default** (BC für alte Clients / Redirect)
- Backfill: jede bestehende Zeile → genau ein Join-Row
- Issue validiert: jedes `field_id` ∈ Turnierfelder; `cardinality >= 1`; Snapshot zum Issue-Zeitpunkt (keine späteren Felder)
- Resolve/Exchange liefern `field_id` + `field_ids[]`
- Mutationen: `v_match.field_id IN granted_fields` (nicht nur Primary)
- Unique active label: `(tournament_id, label)` (nicht mehr pro Feld) — ein Label = ein Zugang, ggf. multi-field
- Overlapping grants über mehrere Tokens erlaubt

Abgelehnt: JSON/`uuid[]`-Spalte auf Token (schwache Integrität, schwerer Audit).

---

## 4. Threat → Control

| Threat | Control |
|---|---|
| URL `/helper/feld/<fremd>` | App: redirect unless ∈ `field_ids`; RPC: membership deny |
| Match-ID eines anderen Feldes in Mutation | RPC lädt Match, prüft `field_id` ∈ grants |
| Anderes Turnier | Token trägt `tournament_id`; Match muss gleiches Turnier + grant |
| Neues Feld nach Issue | kein Join-Row → deny |
| Revoke | `revoked_at` auf Token; Sessions invalid; Join-Rows irrelevant |
| Session verlängern durch Feldwechsel | Navigation ohne Re-Exchange; Cookie/`expires_at` unverändert |
| Concurrent writes | bestehende Match-Updates / FOR UPDATE in Token-Pfaden unverändert |
| Anon escalation | keine neuen EXECUTE/TABLE grants für anon |

---

## 5. Backward Compatibility

| Alt | Neu |
|---|---|
| Single-field Token | Join hat 1 Row = `field_id`; Resolve `field_ids = [field_id]` |
| Alte App liest nur `field_id` | Primary weiter gesetzt |
| Alte Issue-Signatur `(…, p_field_id, …)` | Wrapper → `ARRAY[p_field_id]` |
| Helper UI ein Feld | kein Switcher |

---

## 6. Migration Freigabe-Gate

Datei: `supabase/migrations/20261210150000_helper_multi_field_access.sql`  
Prepared mirror: `Release-7-1-1-Hotfix/PREPARED-20261210150000_helper_multi_field_access.sql`

**STOP:** kein `db push --remote` ohne separate Owner-Freigabe + Backup + Dry-Run.  
Shared Preview≡Production — Apply = Prod-Schemaänderung.
