# Release 7.0.2 – Migration & Rollback

## Migrationen (Feature-Branch; **nicht** auf Prod in diesem Lauf)

| Datei | Zweck |
| --- | --- |
| `supabase/migrations/20261205120000_club_public_identity.sql` | RPC `club_public_identity` |
| `supabase/migrations/20261205123000_club_application_canonical_name.sql` | `create_club_applications` schreibt `clubs.name` |

## Apply (nur lokal / isolierte CI-DB)

```bash
# Disposable PG17 (CI / lokal):
npm run test:competition-postgres

# Lokales Supabase (falls Stack läuft):
npx supabase db reset   # oder gezieltes migrate up — niemals gegen Prod-Link
```

## Produktions-Apply (nur nach Freigabe)

1. Feature-Branch mergen / deployen **nach** ausdrücklicher Freigabe
2. Migrationen in Reihenfolge auf Prod anwenden (Supabase linked CLI / Pipeline)
3. Smoke: öffentliches U12 Roster zeigt Normannia; RPC `club_public_identity` liefert kanonische Namen

## Rollback

```sql
-- 1) Identity RPC entfernen (App fällt auf clubs-Select/Fallback zurück)
DROP FUNCTION IF EXISTS public.club_public_identity(uuid[]);

-- 2) create_club_applications auf Vorversion zurücksetzen
--    (letzte bekannte Definition vor 20261205123000 aus Migrationshistorie
--     20260917140000_multi_team_application_rpcs.sql erneut applyen)
```

App-Code-Rollback: vorheriges Release-Tag / vorheriges Vercel Deployment. Phase-1-Datenkorrektur Normannia bleibt korrekt und muss nicht rückgängig gemacht werden.
