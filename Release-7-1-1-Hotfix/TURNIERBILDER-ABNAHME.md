# Release 7.1.1 Hotfix – Turnierbilder-Abnahme

Legende: **PASS** · **FAIL** · **BLOCKED** · **NOT RUN** · **OWNER-PENDING**

## Verdict

Technische Integration der drei Sponsorenturnierbilder: **PASS**  
Visuelle Owner-Abnahme: **OWNER-PENDING**

## Originalvorlagen → Public-Assets

Bereitgestellte Chat-Vorlagen waren JPEG 1024×768 (Dateiname im Brief `.webp`). Übernahme als **verlustfreies WebP** 1024×768 (4:3), ohne Neuzeichnung, ohne KI, ohne Crop/Stretch.

| Turnier | Public-Datei | Original SHA-256 | Public SHA-256 | Format / Maße |
|---|---|---|---|---|
| U7 Küchen Schuler Cup | `/kuechen-schuler-cup-u7.webp` | `312946c6…945e74afc2` | `30b1cd64…121915ba` | WebP 1024×768 |
| U8 Elektro-Service Schulz Cup | `/elektro-service-schulz-cup-u8.webp` | `75e9b2f6…dafa8e03` | `c1b69f88…854c5954` | WebP 1024×768 |
| U9 Attinger Cup | `/attinger-cup-u9.webp` | `8f07a890…1c69ce36` | `609cc3bd…898cd225` | WebP 1024×768 |

Vollständige Checksums: `artifacts/tournament-images/checksums.json`  
Originale (Referenzkopie): `artifacts/tournament-images/originals/*-original.jpg`

## Architektur (unverändert zentral)

- Registry: `src/data/tournament-images.ts` Kategorie `sponsor-cup` (3 Einträge)
- Display-Override: `SPONSOR_CUP_IMAGE_BY_SLUG` → `resolveTournamentDisplayImage` in `src/lib/tournaments.ts`
- **Keine** DB-Migration, **keine** produktiven `image_url`-Writes, **kein** Storage-Overwrite
- Prod speichert weiterhin `/ksk-u7|u8|u9.webp` — Anzeige überschreibt **nur** per exaktem Slug

## Verbindliche Slug-Zuordnung (6 Turniere)

| Slug | Tournament ID | Display-Bild |
|---|---|---|
| `u7-kuechen-schuler-cup-vormittags` | `a64baf91-d826-4891-a555-fbd26887c29c` | `/kuechen-schuler-cup-u7.webp` |
| `u7-kuechen-schuler-cup-nachmittags` | `97e4202b-3235-41c9-b2e4-57d87182ee68` | `/kuechen-schuler-cup-u7.webp` |
| `u8-elektro-service-schulz-cup-vormittags` | `64711cf5-f026-43a5-bd8c-d4b9cbe88e8d` | `/elektro-service-schulz-cup-u8.webp` |
| `u8-elektro-service-schulz-cup-nachmittags` | `6d4914a0-4b09-480d-8932-81f41a5ef9a1` | `/elektro-service-schulz-cup-u8.webp` |
| `u9-attinger-cup-vormittags` | `5ab1c30f-b7e8-4087-bd64-0b1ba6917960` | `/attinger-cup-u9.webp` |
| `u9-attinger-cup-nachmittags` | `d56fa99c-6032-4af2-87e5-e1d24a206b56` | `/attinger-cup-u9.webp` |

Altersklasse allein wählt **kein** Sponsor-Bild (Regressionstest: U9 Sommerspieltag, U10 KSK).

## Geschützte Serien (unverändert)

Kreissparkassen NGC · Sommercups / Sommerspieltage 2027 · Juniorinnen-Sommercups · NLZ · Standard-/Fallback-Bilder — **PASS** (Unit + lokale Visual-Regression).

## Technische Visual-Checks

| Ansicht | Status | Hinweis |
|---|---|---|
| Öffentliche Übersicht Desktop | PASS (lokal) | Screenshots `artifacts/tournament-images/screens/` |
| Öffentliche Übersicht Mobile | PASS (lokal) | |
| Detail U7 / U8 / U9 | PASS (lokal) | Hero `object-fit: cover`, 4:3, Sponsor-Logos uncropped (Heuristik) |
| KSK U15 Regression | PASS (lokal) | `ksk-u15-card.webp` |
| Sommercup Regression | PASS (lokal) | `sommercup-u9.webp` |
| Preview-Deploy | PASS | Deploy `dpl_7EnCFRWoigrLjgFY1Fc5rwobd5qE` enthält Commit `51a6ebc` |
| Unauthenticated `.webp` Fetch | BLOCKED | Vercel SSO liefert HTML 200 (Auth nicht deaktiviert) |
| Owner visuelle Abnahme | **OWNER-PENDING** | Immutable Preview-Links in `ABNAHME.md` |

## Unit / CI

`npm run test:sponsor-cup-images-711` — **PASS** (4 Tests) · in Champions-League-Workflow eingebunden.
