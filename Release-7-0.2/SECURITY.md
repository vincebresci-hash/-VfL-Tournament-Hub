# Release 7.0.2 – Security Notes (`club_public_identity`)

## Threat model

Public tournament pages need canonical `clubs.name` + `logo_url` for same-club numbering. Direct `SELECT` on `public.clubs` is blocked for anon by `clubs_select_own_or_admin` (authenticated only). A blanket public `SELECT` policy on `clubs` would leak private columns (`city`, `website`, `contact_phone`, `created_by`).

## Control

SECURITY DEFINER RPC `public.club_public_identity(uuid[])`:

| Kontrolle | Umsetzung |
| --- | --- |
| Spalten | nur `id`, `name`, `logo_url` |
| Sichtbarkeit | Club muss auf akzeptierter Bewerbung **oder** External-Team eines Turniers liegen, das `can_view_archived_tournament(archived_at)` passiert |
| RLS | bleibt aktiv; keine neue `clubs` Policy für `anon` |
| `search_path` | `SET search_path = public` |
| Grants | `REVOKE ALL … FROM PUBLIC`; `GRANT EXECUTE` nur `anon, authenticated` |
| Input | `NULL` / leeres Array → 0 Zeilen |
| Keys | keine neuen Service-Role-/Env-Keys |

## Tests

- Static: `scripts/tests/normannia-identity-regression.test.mjs` (Migration-Contract)
- Static: `src/lib/tournament-participants-checks.ts`
- PG17 disposable: `supabase/tests/club_public_identity.sql` via `npm run test:competition-postgres`
  - anon RPC sieht nur public-tournament Clubs
  - anon direkter `clubs` SELECT → 0 Zeilen
  - authenticated ohne Mitgliedschaft → gleiche Gate
  - archived-only / orphan Clubs geblockt

## Rollback

```sql
DROP FUNCTION IF EXISTS public.club_public_identity(uuid[]);
```

App-Fallback: `loadClubIdentityMap` fällt auf direkten `clubs`-Select zurück (Admin/RLS). Öffentliche kanonische Namen entfallen dann wieder bis Re-Apply.
