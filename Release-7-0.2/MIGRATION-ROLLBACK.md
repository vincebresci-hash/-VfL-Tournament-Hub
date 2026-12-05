# Release 7.0.2 – Migration & Rollback

## Migrationen (Feature-Branch; **nicht** auf Prod in diesem Lauf)

| Datei | Zweck |
| --- | --- |
| `supabase/migrations/20261205120000_club_public_identity.sql` | RPC `club_public_identity` |
| `supabase/migrations/20261205123000_club_application_canonical_name.sql` | `create_club_applications` schreibt `clubs.name` |

## Backward-Compat mit Release 7.0.1 (`24123a9`)

Beide Migrationen sind **rückwärtskompatibel** mit der laufenden Production-App:

| Migration | Warum 7.0.1 weiterlaufen kann |
| --- | --- |
| `20261205120000` | Nur additive RPC. 7.0.1 ruft `club_public_identity` nicht auf. |
| `20261205123000` | `CREATE OR REPLACE` gleiche Signatur `(uuid, uuid[], jsonb)`. 7.0.1 ruft weiter `create_club_applications`; nur Write-Pfad `club_name` kommt aus `clubs.name` statt Payload. Grants bleiben authenticated-only. |

Daher bevorzugte Reihenfolge nach Freigabe: **DB-Migrate zuerst**, dann Merge/App-Deploy.

## Apply (nur lokal / isolierte CI-DB)

```bash
# Disposable PG17 (CI / lokal):
npm run test:competition-postgres

# Lokales Supabase (falls Stack läuft):
npx supabase db reset   # oder gezieltes migrate up — niemals gegen Prod-Link
```

## Produktions-Apply (nur nach Freigabe)

1. Production-Preflight bestätigt
2. `20261205120000_club_public_identity.sql`
3. `20261205123000_club_application_canonical_name.sql`
4. DB-Smoke
5. PR #144 mergen → Vercel Production Deploy abwarten
6. Vollständige produktive Endabnahme

## Rollback (nicht ausführen ohne Freigabe)

```sql
-- 1) Identity RPC entfernen (App fällt auf clubs-Select/Fallback zurück)
DROP FUNCTION IF EXISTS public.club_public_identity(uuid[]);

-- 2) create_club_applications auf EXAKTE Prod-Vordefinition zurücksetzen
--    Live-Dump inkl. Privileges:
--    Release-7-0.2/ROLLBACK-create_club_applications.sql
--    (Dump 2026-12-05 02:29:17 UTC von ogopebvpojuvheimzged)
```

App-Code-Rollback: siehe `APP-ROLLBACK-7-0-1.md` (Ziel `24123a9`).  
Phase-1-Datenkorrektur Normannia bleibt korrekt und muss nicht rückgängig gemacht werden.
