# Release 7.0.1 – Final Acceptance & Quality Gate

Stand: 2026-12-05 · Branch `fix/release-7-0-1-production-feedback` · PR [#143](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/143) (Draft)  
Finaler Commit: `3b2cbeab5c9e9e5ee66c7838571febbd429a4f0f`

## Verdict

**Technischer GO für den Feature-Branch / Draft-PR** bei bestandenen Pflichtgates (Node CL inkl. 7.0.1-Regressionen, PG17, Inbox SQL, Production Build, Vercel Preview, isolierte Browser-E2E inkl. KSK/Normannia/QR).  
**Kein Produktions-GO** — Draft belassen, auf ausdrückliche Freigabe warten. Kein Merge, kein Prod-Deploy, keine Datenkorrektur.

## Fehlerursachen

1. **Mannschaftsidentität (Normannia):** Bei gesetzter `club_id` wurden denormalisierte `applications.club_name` / `team_name` (z. B. „VfL Kirchheim 3“) für Display und Same-Club-Nummerierung verwendet. Korrektes Logo/`club_id` reichten nicht.
2. **Schedule-Consistency:** Admin-Diagnose verglich `application:…`-IDs mit nackten Match-UUIDs → falsche Orphan/Missing-Warnungen. U14-Ist: 11 Teams / 20 Ligaspielen (10 Teams), FSV Waiblingen fehlend.
3. **KSK:** Quadratische WebPs mit `object-cover` beschnitten.
4. **Sponsoren / Live / QR / PDF:** Darstellung und Labeling laut Production-Feedback unscharf/irreführend.

## Implementierte Korrekturen

- Canonical `clubs.name` (+ Logo) in `tournament-participants-queries.ts` bei `club_id`
- `assessScheduleConsistency` mappt Match-UUIDs auf Participant-IDs
- KSK `object-contain` + Square-/4:3-Frames; Sponsoren/Live/QR/PDF-Feinschliff
- Isolierter U14-Korrekturvorschlag (Minimal-Edge-Swap vs. Voll-Regen) — keine Prod-Mutation
- CI/E2E-Erweiterungen für 7.0.1

## Testergebnisse

| Gate | Ergebnis | Link |
| --- | --- | --- |
| Champions League Tests (TS/Lint/Build/Node/R7) | **PASS** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47448810548 |
| PostgreSQL 17 contracts | **PASS** | (same run) |
| Inbox SQL Integration | **PASS** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47448810534 |
| Inbox SQL (dispatch) | **PASS** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47447081204 |
| Release 7.0 E2E (isoliert, inkl. 7.0.1 Spec) | **PASS** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47449775521 |
| Vercel Preview | **PASS** | https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/3XSDFWz617jp5ieS3FykPuXU4Kf1 |
| npm audit (im CL/Security-Pfad) | über CI/Build-Gate abgedeckt | — |

### Zählung (finale Pflichtgates am HEAD)

- Bestanden: Champions League Node-Job (inkl. Normannia/Consistency/U14/Live-display/R7/Design/PDF/Token), PG17, Inbox SQL, Vercel Preview, Release-7-E2E-Dispatch
- Fehlgeschlagen: 0 am finalen erfolgreichen E2E-Lauf
- Blockiert für Produktion: Merge/Deploy/Datenkorrektur (bewusst, wartet auf Freigabe)
- Hinweis: Push-getriggerte E2E-Runs wurden durch Concurrency zugunsten des erfolgreichen Dispatch-Laufs cancelled — Nachweis ist der grüne Dispatch-Run `47449775521` inkl. Artifact-Upload

### Lokale 7.0.1-Regressionen

- Normannia identity 4/4
- Schedule consistency 3/3
- Live displayName 1/1
- U14 correction proposal 2/2
- Team display-name 6/6
- `tsc --noEmit` pass

## Migrationen

`git diff 3843f22..HEAD -- supabase/migrations` → **leer / keine neuen 7.0.1-Migrationen**.

## Vorgeschlagene manuelle Datenkorrekturen

### Normannia / Identity — **DONE in Release 7.0.2 Phase 1**

- Produktive Korrektur ausgeführt (2026-12-05): `applications.club_name` für App `7aa3be83-…` von `VFL Kirchheim` → `1.FC Normannia Gmünd` (1 Zeile; `club_id`/Logo/Matches unverändert).
- Details: `Release-7-0.2/DATA-CORRECTION-NORMANNIA.md`.
- Systematischer RLS-Fix (öffentliche kanonische Namen): `Release-7-0.2/` (Feature-Branch; noch nicht deployed).

### U14 Spielplan

Siehe `U14-CORRECTION-PROPOSAL.json`.

- Blind +2 Spiele mit FSV Waiblingen: **unzureichend** (Grad 5 bei Gegnern).
- **Minimal-Patch:** 2 Kanten entfernen + 4 Waiblingen-Paarungen → 22 Ligaspielen / Grad 4; Ergebnisse nur auf entfernten Kanten gefährdet.
- **Voll-Regen:** wenn viele Ergebnisse auf zu löschenden Kanten liegen oder Zeitplan-Reparatur scheitert.
- Danach Top-8 (8 KO) konsistent halten → 30 Spiele gesamt.

## Rollback (verifiziert)

| Rolle | Referenz |
| --- | --- |
| Aktueller produktiver App-Stand | Release **7.0** `3843f22c5fb5e76d2f5fe6bf4a12e8e1a52aadf8` |
| Production Deployment | **`8297886925`** |
| App-Rollback-Kandidat für 7.0.1 | **`3843f22` / `8297886925`** |
| Veraltet für 7.0.1 | `b23828b` (6.2.2) |

## Artefakte

- CI Artifact `release70-e2e-artifacts` aus Run `47449775521`
- Screenshots: `e2e/screenshots/r701-*` (KSK Gallery/Cards/Detail, Normannia, QR/Poster)
- QR: `e2e/qr-artifacts/r701-qr.png`, `r701-qr.svg` (decoded → `http://localhost:3000/live/…`)
- PDF: `e2e/pdfs/r701-poster-a4.pdf`, `r701-poster-a3.pdf` + bestehende R7 Schedule/Poster-PDFs
- KSK SHA-256: `KSK-CHECKSUMS.md` (Assets unverändert; nur Layout)

## Grenzen

Keine produktiven Datenänderungen, keine Migrationen, kein Restore, keine neuen Keys/Projekte, kein Main-Push, kein PR-Merge, kein Produktionsdeployment. Release 7.1 nicht begonnen.
