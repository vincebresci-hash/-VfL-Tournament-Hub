# Release 7.1 – Datenbankdesign

Stand: 2026-03-05  
Regel: **nur additive** Migrationen. Apply: lokal/CI. Prod: erst nach Freigabe.

## Bestehende Tabellen (Reuse)

| Tabelle | Nutzung 7.1 |
|---------|-------------|
| `tournament_matches` | + Interim/Zeit/`row_version`-Spalten |
| `tournament_fields` | Feld-Scope Helper / HQ-Raster |
| `tournaments` | Lifecycle-Locks, Live-Publish |
| `secure_access_tokens` | **nicht** für Helper (application_id Pflicht) |

## Migration 1 – Match Live-Control Spalten

Datei (geplant): `supabase/migrations/20261206120000_release_7_1_match_live_control.sql`

```sql
ALTER TABLE public.tournament_matches
  ADD COLUMN IF NOT EXISTS live_home_score integer,
  ADD COLUMN IF NOT EXISTS live_away_score integer,
  ADD COLUMN IF NOT EXISTS live_home_penalties integer,
  ADD COLUMN IF NOT EXISTS live_away_penalties integer,
  ADD COLUMN IF NOT EXISTS actual_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS actual_ended_at timestamptz,
  ADD COLUMN IF NOT EXISTS paused_at timestamptz,
  ADD COLUMN IF NOT EXISTS pause_total_seconds integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS predicted_kickoff_at timestamptz,
  ADD COLUMN IF NOT EXISTS row_version integer NOT NULL DEFAULT 1;

-- CHECKs analog home_score (>=0 or null); pause_total_seconds >= 0
```

Semantik:

- Interim-Spalten dürfen bei `status=live` gesetzt sein; bei Finish → Official + Interim clear optional
- Standings/KO-Queries **unverändert** auf `home_score`/`away_score`
- `predicted_kickoff_at` NULL = „keine Abweichung / nicht berechnet“

## Migration 2 – Helper Tokens

Datei (geplant): `supabase/migrations/20261206121000_release_7_1_helper_tokens.sql`

```text
tournament_helper_tokens
  id uuid PK
  tournament_id uuid NOT NULL → tournaments
  field_id uuid NOT NULL → tournament_fields
  label text NOT NULL          -- Anzeige „Feld 1 Helfer“
  token_hash text NOT NULL     -- sha256 hex len 64 UNIQUE
  expires_at timestamptz NOT NULL
  last_used_at timestamptz
  revoked_at timestamptz
  created_by uuid → auth.users
  created_at / updated_at
  UNIQUE partial: active (tournament_id, field_id, label) WHERE revoked_at IS NULL
```

Session (server-side, optional DB oder signed cookie):

```text
tournament_helper_sessions
  id uuid PK
  token_id uuid → tournament_helper_tokens
  session_hash text NOT NULL UNIQUE  -- hash of cookie secret
  expires_at timestamptz NOT NULL
  revoked_at timestamptz
  created_at
```

RPCs (SECURITY DEFINER, `search_path=public`, minimale GRANTs):

- `issue_tournament_helper_token(...)` → returns metadata only; plaintext nur App-seitig einmal
- `revoke_tournament_helper_token(id)`
- `revoke_all_tournament_helper_tokens(tournament_id)`
- `renew_tournament_helper_token(id, expires_at)` — alte Hash revoked, neuer Hash; oder TTL extend ohne neues Secret (Policy: renew = rotate)
- `exchange_tournament_helper_token(p_token_hash)` → session
- `helper_match_live_*` Mutations mit Session+Field-Scope + completed-lock

## Migration 3 – Live Messages

Datei (umgesetzt in 7.1E): `supabase/migrations/20261206122000_release_7_1_live_messages.sql`

```text
tournament_live_messages
  id uuid PK
  tournament_id uuid NOT NULL
  category text NOT NULL CHECK (delay|info|emergency|helper|system)
  audience text NOT NULL CHECK (public|helpers|fields)
  field_id uuid NULL  -- required when audience=fields
  title text NOT NULL
  body text NOT NULL
  status text NOT NULL CHECK (draft|published|withdrawn)
  pinned boolean NOT NULL DEFAULT false
  publish_at timestamptz
  expires_at timestamptz
  withdrawn_at timestamptz
  surface_live boolean NOT NULL DEFAULT true    -- Live-Seite
  surface_arena boolean NOT NULL DEFAULT false  -- nur Vorbereitung Arena 7.2 (keine TV-UI in 7.1)
  created_by uuid
  updated_by uuid
  created_at / updated_at
```

Realtime: ADD TABLE zu `supabase_realtime` wenn Publication existiert.  
RLS: Anon SELECT nur `audience=public AND status=published AND withdrawn_at IS NULL AND (publish_at IS NULL OR publish_at <= now()) AND (expires_at IS NULL OR expires_at > now())`. Admin `FOR ALL` mit `schedule.manage` ODER `tournaments.manage`. Constraints: `(audience = 'fields') = (field_id IS NOT NULL)`, `(status = 'withdrawn') = (withdrawn_at IS NOT NULL)`, Titel 1–120, Text 1–1000, `expires_at > publish_at`; Trigger prüft, dass `field_id` zum selben Turnier gehört. Anon hat nur `SELECT`.

## Migration 4 – Audit

Datei (geplant): `supabase/migrations/20261206123000_release_7_1_control_audit.sql`

```text
tournament_control_audit
  id uuid PK
  tournament_id uuid NOT NULL
  actor_type text CHECK (admin|helper|system)
  actor_user_id uuid NULL
  helper_token_id uuid NULL
  action text NOT NULL
  entity_type text NOT NULL
  entity_id uuid NULL
  payload jsonb NOT NULL DEFAULT '{}'  -- keine Tokens, keine PII, keine plaintext secrets
  created_at timestamptz NOT NULL DEFAULT now()
```

## RPCs – Sicherheitsvertrag

Für jede neue Mutation-RPC:

1. AuthZ: `has_rbac_permission(...)` **oder** gültige Helper-Session mit Field-Match
2. `SET search_path = public` (bzw. fixed)
3. Completed-Tournament: gleiche Lock-Semantik wie Trigger
4. Transaction + `row_version` Check (WHERE row_version = expected; increment)
5. REVOKE ALL FROM PUBLIC/anon; GRANT EXECUTE nur authenticated **oder** gezielt service_role für Exchange über Server
6. Helper-Exchange: nur über Next.js Route Handler mit Rate-Limit; nie direkte Anon-Table-Grants für Writes

## Indexes

- `tournament_matches (tournament_id, field_id, status)`
- `tournament_helper_tokens (tournament_id) WHERE revoked_at IS NULL`
- `tournament_helper_tokens (token_hash)`
- `tournament_live_messages (tournament_id, status, audience, pinned DESC, publish_at DESC)`
- `tournament_control_audit (tournament_id, created_at DESC)`

## Rollback-Skizze

Siehe `MIGRATION-ROLLBACK.md`. Additive Spalten/Tabellen: Drop nur wenn keine Prod-Datenabhängigkeit; App-Feature-Flag / Route-Hide als Soft-Rollback bevorzugt.
