# Phase 1 – Normannia Datenkorrektur (produktiv)

Projekt: Supabase `ogopebvpojuvheimzged`  
Zeitpunkt: 2026-12-05  
Einzige freigegebene produktive Schreiboperation für Release 7.0.2 Phase 1.

## Vorher (read-only)

| Feld | Wert |
| --- | --- |
| `id` | `7aa3be83-5fd6-4ab8-a2ff-062bfc9c9949` |
| `tournament_id` | `a6344690-3748-434a-9dfd-d2ebc6f235c8` (U12) |
| `club_id` | `2dee3016-af0a-415f-85c3-3b8a942c145d` |
| `club_name` | `VFL Kirchheim` ← falsch denormalisiert |
| `team_name` | `1.FC Normannia Gmünd` |
| `logo_url` | Application-Override PNG (unverändert belassen) |
| `logo_manual_override` | `true` |
| Canonical `clubs.name` | `1.FC Normannia Gmünd` |
| `SELECT count(*)` mit UPDATE-WHERE | **1** |

## SQL (ausgeführt)

```sql
UPDATE public.applications
SET club_name = '1.FC Normannia Gmünd'
WHERE id = '7aa3be83-5fd6-4ab8-a2ff-062bfc9c9949'
  AND tournament_id = 'a6344690-3748-434a-9dfd-d2ebc6f235c8'
  AND club_id = '2dee3016-af0a-415f-85c3-3b8a942c145d'
  AND club_name = 'VFL Kirchheim';
```

## Nachher

| Check | Ergebnis |
| --- | --- |
| Rows updated (RETURNING) | **1** |
| `club_name` | `1.FC Normannia Gmünd` |
| `club_id` | unverändert |
| `team_name` | unverändert |
| `logo_url` / `logo_manual_override` | unverändert |
| Alte WHERE-Bedingungen | count = **0** |
| Match-Refs (5 Spiele) | unverändert (IDs, Scores, Zeiten, Pairings) |

## Display (Prod, Cache-Refresh)

- Ligatabelle: **5. 1.FC Normannia Gmünd**; Kirchheim nur **1** und **2**
- Spielplan-Filter + Matches: **1.FC Normannia Gmünd**
- Live: Team-Picker + Teilnehmerliste korrekt; kein „Kirchheim 3“
- PDF: nur Admin-Route (`/admin/turniere/.../spielplan/pdf`) — öffentlich nicht geprüft
