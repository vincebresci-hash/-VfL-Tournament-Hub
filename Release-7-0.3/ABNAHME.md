# Release 7.0.3 – Abschlussbericht / Abnahme

Stand: 2026-12-05 · Branch `fix/release-7-0-3-knockout-consistency`  
Basis: `origin/main` = `773371e` (enthält 7.0.2 Merge `c808a6b`)  
Draft-PR: _(wird nach Push ergänzt)_

## Verdict (technisch)

**GO** für Feature-Branch / Draft-PR — Code-Hotfix ohne Migration, Prod-FP nachgewiesen (8/4/4/4 → 0).  
**Kein Produktions-GO** — Draft belassen; wartet auf ausdrückliche Produktions-Freigabe. Kein Merge, kein Deploy, keine Datenänderung.

## Fehlerursache

`assessScheduleConsistency` bewertete KO-Spiele nur über Team-/Seed-Felder und ignorierte gültige Winner-/Loser-Feeder (`next_match_id` / `loser_next_match_id` + Slot). Dadurch False Positives auf späteren KO-Runden (SF/Finale/Platz 3 bzw. Top-16-Folgerunden).

## Fix

Siehe `SOFTWARE-FIX.md`. Feeder-Erkennung spiegelt `knockout-bracket-view.ts`; Seiten separat; echte Fehler bleiben.

## Prod FP Proof (READ-ONLY)

| Turnier | Alt | Neu |
| --- | ---: | ---: |
| U12 | 8 | **0** |
| U14 | 4 | **0** |
| U15 | 4 | **0** |
| U16/U17 | 4 | **0** |

Nachweis: `PROD-KO-PROOF.md`, `PROD-KO-CONSISTENCY-COMPARE.json`.

## Test-Matrix (lokal vor Push)

| Gate | Ergebnis |
| --- | --- |
| Typecheck (`tsc --noEmit`) | **PASS** |
| Lint (src + scripts/tests) | **PASS** (0 errors) |
| Production Build | **PASS** |
| Node Regression (29 Suites inkl. schedule-consistency 18/18) | **PASS** |
| Disposable PostgreSQL 17 (`test:competition-postgres`) | **PASS** 103/103 |
| Migration Compat R6→6.1 | **PASS** |
| Prod KO compare READ-ONLY | **PASS** 8/4/4/4 → 0 |
| Inbox SQL Integration | via CI (Workflow-Dispatch / PR) |
| Browser E2E + Screenshots | via CI (`release-7-e2e` Branch-Trigger) |
| Vercel Preview | nach Push/PR |

## Migrationen

`git diff origin/main -- supabase/migrations` → **leer**. Keine DB-Migration in 7.0.3.

## Forbidden (eingehalten)

- Keine produktiven Datenänderungen
- Keine Schedule-Regeneration
- Keine Score-Änderungen
- Keine Normannia-Re-Korrektur
- Kein Merge / Prod-Deploy ohne Freigabe
- Kein Start von Release 7.1

## Nächster Schritt

**Warten auf Produktions-Freigabe.** Bis dahin Draft-PR offen lassen.
