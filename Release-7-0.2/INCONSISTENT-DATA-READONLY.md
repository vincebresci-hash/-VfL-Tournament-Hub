# Release 7.0.2 – Inkonsistente Club-Identität (READ-ONLY)

**Keine produktive Schreiboperation.** Nur Befund und Diagnose-SQL für spätere, explizit freigegebene Korrekturen.

## Bekannter Fall (Phase 1 – bereits korrigiert)

| Feld | Vorher | Nachher |
| --- | --- | --- |
| Application `7aa3be83-5fd6-4ab8-a2ff-062bfc9c9949` | `club_name = VFL Kirchheim` | `1.FC Normannia Gmünd` |
| `club_id` | `2dee3016-…` (Normannia) | unverändert |
| Wirkung | Display/Nummerierung „Kirchheim 3“ | Normannia eigenständig |

Details: `DATA-CORRECTION-NORMANNIA.md`.

## Diagnose-Query (nur SELECT)

Findet akzeptierte Bewerbungen, deren denormalisierter `club_name` vom kanonischen `clubs.name` abweicht (bei gesetzter `club_id`):

```sql
SELECT
  a.id,
  a.tournament_id,
  t.slug,
  a.club_id,
  a.club_name AS denormalized_club_name,
  c.name AS canonical_club_name,
  a.team_name,
  a.status
FROM public.applications a
JOIN public.clubs c ON c.id = a.club_id
JOIN public.tournaments t ON t.id = a.tournament_id
WHERE a.club_id IS NOT NULL
  AND a.status = 'accepted'
  AND lower(btrim(a.club_name)) IS DISTINCT FROM lower(btrim(c.name))
ORDER BY t.date DESC, a.club_name;
```

External-/Manual-Teams:

```sql
SELECT
  e.id,
  e.tournament_id,
  t.slug,
  e.club_id,
  e.club_name AS denormalized_club_name,
  c.name AS canonical_club_name,
  e.team_name,
  e.name
FROM public.tournament_external_teams e
JOIN public.clubs c ON c.id = e.club_id
JOIN public.tournaments t ON t.id = e.tournament_id
WHERE e.club_id IS NOT NULL
  AND e.external_active IS TRUE
  AND lower(btrim(coalesce(e.club_name, ''))) IS DISTINCT FROM lower(btrim(c.name))
ORDER BY t.date DESC, e.club_name;
```

## Software-Schutz (kein Mass-Cleanup nötig für neue Schreibwege)

| Pfad | Verhalten ab 7.0.2 |
| --- | --- |
| `submitClubApplication` | `applications.club_name` ← `clubs.name` |
| `create_club_applications` RPC | `applications.club_name` ← `clubs.name` |
| Manual external create/update mit `club_id` | `club_name` ← `clubs.name` |
| Public display (`loadClubIdentityMap`) | RPC `club_public_identity` → kanonischer Name |
| Same-Club-Nummerierung | unterschiedliche `club_id`s werden nicht über Namens-Strings gemerged |

## Hinweis

Weitere Treffer der SELECT-Queries dürfen **nur** nach expliziter Produktions-Freigabe zeilenweise korrigiert werden — kein automatisches Mass-UPDATE in diesem Release.
