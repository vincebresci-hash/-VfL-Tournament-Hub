# Release 7.1.1 Hotfix – Turnierinventar (lesend)

Stand: öffentliche Surfaces `vf-l-tournament-hub.vercel.app` + Public Supabase REST (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).  
Service-Role / `applications` / Sponsoren-Details: **BLOCKED** (401 / fehlende Keys).  
Artefakt: `artifacts/u9-u10-inventory-readonly.json` · Script: `npm run test:inventory-u9-u10-711`

## Öffentliche Liste (`/turniere`) — Auszug Owner-relevant

| Slug | Tournament ID | Gespeicherter Modus | Topology (gelesen) |
|---|---|---|---|
| `u15-kreissparkassen-next-generation-cup` | `0ef66a53-46e4-4bdc-a142-c50f81103f9d` | `champions-league` (cutoff 8, lpt 4) | 1 Feld · 22 Liga + 8 KO |
| `u13-kreissparkassen-next-generation-cup` | `23050efa-5b9a-442b-bd73-5210c696beb4` | `champions-league` (cutoff 16, lpt 5) | 3 Felder · 45 Liga + 16 KO · 18 Teams |
| `u10-kreissparkassen-next-generation-cup` | `308f82ec-7443-4979-9736-162ce2bf2007` | `champions-league` (cutoff 16, lpt 5) | 3 Felder · 45 Liga + 16 KO · 18 Teams |
| `u9-attinger-cup-vormittags` | `5ab1c30f-b7e8-4087-bd64-0b1ba6917960` | **`null`** (nicht `groups-knockout`) | 2 Gruppen · 1 Feld · 20 Gruppe + 4 KO · 10 Teams |
| `u9-attinger-cup-nachmittags` | `d56fa99c-6032-4af2-87e5-e1d24a206b56` | **`null`** | identische Topology wie vormittags |
| `u8-elektro-service-schulz-cup-vormittags` | `64711cf5-f026-43a5-bd8c-d4b9cbe88e8d` | **`null`** | 2 Gruppen · 20+4 · 1 Feld (Fidelity-Referenz) |
| `u8-elektro-service-schulz-cup-nachmittags` | `6d4914a0-4b09-480d-8932-81f41a5ef9a1` | **`null`** | gleiche Counts wie vormittags |
| `u7-kuechen-schuler-cup-vormittags` | `a64baf91-d826-4891-a555-fbd26887c29c` | (nicht für PDF-Fidelity) | Display-Bild Override `/kuechen-schuler-cup-u7.webp` (DB `image_url`=/ksk-u7.webp) |
| `u7-kuechen-schuler-cup-nachmittags` | `97e4202b-3235-41c9-b2e4-57d87182ee68` | (nicht für PDF-Fidelity) | Display-Bild Override `/kuechen-schuler-cup-u7.webp` (DB `image_url`=/ksk-u7.webp) |

## U9 – Verifikation (nicht angenommen)

- Gespeicherter `competition_format` = **null** (REST bestätigt).
- PDF-Layout = `groups` ausschließlich wegen `groupCount > 0` (`resolvePdfLayout` Legacy-Pfad), **nicht** wegen Altersklasse und **nicht** wegen gespeichertem `groups-knockout`.
- Gruppen: „Gruppe A“, „Gruppe B“; Feld: „Feld 1“.
- Öffentliche Teilnehmer vormittags (10): FV Faurndau, SSV Zuffenhausen F1, Sv Böblingen U8b 1/2, TSG Balingen, TSV Jesingen, TSV Plattenhardt, TV Tischardt, VfL Kirchheim, VFL Pfullingen U9/2.
- Öffentliche Teilnehmer nachmittags (10): 1. FC Normannia Gmünd, ATB Fussballschule, DJK Villingen, SGM Reutlinger Juniors, SKV Rutesheim, TSG Esslingen, TSV Eningen F1, TSV Schmiden, TSV Weilheim, VfL Kirchheim.
- Bewerbungen / Sponsorzuordnungen: **BLOCKED** (RLS).

## U10 – Verifikation

- Gespeicherter Modus: **`champions-league`**, knockout_cutoff **16**, league_matches_per_team **5**.
- Felder: Kreissparkasse Esslingen-Nürtingen Court · LMN Stuckateure Court · Martin Zimmermann Fenster Court.
- Eine Liga-Gruppe „Liga“; 45 group + 16 knockout (Achtelfinale → Finale).
- 18 Teilnehmer (17 application-IDs + 1 external in Matches; öffentliche Ligatabelle listet 18 Namen).
- Layout: `cl-multi` · Pagination: tertiary bracket · Soll **3 Seiten** (wie U13).
- Bewerbungen / Sponsorzuordnungen: **BLOCKED** (RLS).

## Ableitung Owner-Probleme

- **U10**: gleiche CL-Top16-Mehrfeld-Struktur wie U13 → gleiche Pagination-Strategie (tertiary bracket).
- **U9**: Legacy-null + 2 Gruppen → classic groups-PDF (2 Seiten), analog U8-Fidelity.
- **U15**: CL-single secondary@standings → 2 Seiten (bereits behoben).
- **U13**: Referenz PASS 3 Seiten — keine Regression.
