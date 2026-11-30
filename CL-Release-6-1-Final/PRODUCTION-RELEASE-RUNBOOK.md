# CL Release 6.1 — Produktions-Release-Runbook

Finaler Code-Commit: `5b4b58c` · Doku: `dcfba70` · PR #138 → `main` (MERGEABLE).
Prod-Supabase-Projekt: `ogopebvpojuvheimzged` ("vincebresci-hash's Project").
App-Rollback-Ziel: `main = 420a1e7`. Prod-URL: https://vf-l-tournament-hub.vercel.app

> **Reihenfolge ist zwingend: ERST Migrationen (M2→M3→M4), DANN App-Deploy.**
> Ein Deploy vor den Migrationen bringt den `MISSING_CLUB_IDENTITY`-Fehler zurück.

## 0. Vorbedingung — Datensicherung

- Supabase Dashboard → Project `ogopebvpojuvheimzged` → Database → Backups:
  aktuelles Backup / PITR bestätigen **oder** manuell `pg_dump` ziehen.
- Erst nach bestätigter Sicherung weiter.

## 1. Live-Migrationsstand abfragen (read-only, vor Anwendung)

```sql
select version, name from supabase_migrations.schema_migrations order by version;
```
Erwartet VOR dem Release: der höchste `version`-Eintrag ist `20261126120000`
(R6). `20261128120000` / `20261130120000` / `20261201120000` fehlen noch.
Ebenfalls read-only prüfbar:
```sql
-- M2 noch nicht angewandt, wenn die alte Sperre noch in der RPC steht:
select position('MISSING_CLUB_IDENTITY' in pg_get_functiondef(
  'public.apply_champions_league_league_phase(uuid,timestamptz,integer,integer,boolean,boolean,jsonb)'::regprocedure)) > 0
  as m2_pending;
-- M3 noch nicht angewandt, wenn die Seed-Spalten fehlen:
select count(*) = 0 as m3_pending from information_schema.columns
  where table_name='tournament_matches' and column_name in ('home_seed','away_seed');
-- M4 noch nicht angewandt, wenn die RPC fehlt:
select to_regprocedure('public.apply_champions_league_knockout_plan(uuid,timestamptz,jsonb)') is null as m4_pending;
```

## 2. Migrationen anwenden (in dieser Reihenfolge, einzeln)

Dateien im Repo unter `supabase/migrations/`:
1. `20261128120000_champions_league_name_based_club_identity.sql` (M2)
2. `20261130120000_knockout_seed_placeholders.sql` (M3)
3. `20261201120000_champions_league_knockout_plan_rpc.sql` (M4)

Anwendung z. B. per `supabase db push` (Projekt verlinkt + Access-Token) **oder**
Dashboard → SQL Editor (Dateiinhalt ausführen). **Keine** bereits angewandte
Migration erneut ausführen. Bei Fehler sofort anhalten.

### Verifikation nach jeder Migration (read-only)
- Nach **M2**: `m2_pending` (oben) = false; `to_regprocedure('public.cl_club_name_key(text)')` not null.
- Nach **M3**: `m3_pending` = false; beide Spalten `is_nullable='YES'`, `data_type='smallint'`.
- Nach **M4**: `m4_pending` = false; Grants: nur `authenticated` hat EXECUTE.
- Bestandsdaten (unverändert — Stichprobe): Zeilenzahlen von `tournaments`,
  `applications`, `tournament_matches` (inkl. `where home_score is not null`)
  vor/nach vergleichen; `competition_format` je Turnier unverändert.

## 3. App veröffentlichen (erst nach erfolgreicher Migration)

1. PR #138 → `main` mergen (Squash oder Merge-Commit).
2. Vercel Production-Deployment überwachen → Status **READY**, korrekter Commit.
3. Runtime-Logs auf Fehler prüfen.
4. Read-only-Smoke-Tests:
   - Öffentliche Turnierseite(n) laden (CL/klassisch/Bambini).
   - Admin-Login.
   - PDF-Endpunkt `/admin/turniere/<slug>/spielplan/pdf` lädt.
   - Für ein CL-Turnier mit fehlenden club_ids: Vorschau + „Spielplan übernehmen"
     ergibt **keinen** `MISSING_CLUB_IDENTITY`-Fehler mehr (du prüfst die
     tatsächliche Speicherung persönlich).

## 4. Rollback

- **App:** Vercel-Rollback auf den vorherigen Build (Code `420a1e7`).
- **DB:** nur nach ausdrücklicher Freigabe, da ggf. Datenverlust:
  - M4: `DROP FUNCTION public.apply_champions_league_knockout_plan(uuid,timestamptz,jsonb);`
  - M3: `ALTER TABLE public.tournament_matches DROP COLUMN home_seed, DROP COLUMN away_seed;`
    (⚠ löscht gespeicherte Platzhalter-Seeds; vorher prüfen, ob bereits CL-Endrunden
    geplant wurden)
  - M2: alte RPC-Definition aus `20261125190218_...sql` erneut anwenden +
    `DROP FUNCTION public.cl_club_name_key(text);`
- **Wichtig:** Ein Vercel-App-Rollback macht **weder Migrationen noch
  zwischenzeitliche Datenänderungen** rückgängig. Daher App-Rollback ≠ DB-Rollback.
