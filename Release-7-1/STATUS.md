# Release 7.1 – Status

Stand: 2026-12-06  
Branch: `feat/release-7-1-smart-tournament-control`  
Basis: Prod 7.0.5 · Draft PR [#149](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149)

## Ergebnis

- **Phasen A–F:** DONE (Control HQ, Helper/Live-Scoring, Zeit, Konflikte, Messages, Runtime-Abnahme)
- **UI-Polish Owner:** DONE (HQ)
- **Phase G:** DONE — Smart Ergebnis-Reset (Einzel/Voll), Admin-Ergebnisse mit Suche/Filter/Logos, Heim-Fix
- **Phase H:** DONE — zentrales Live-Qualifikationsmodul (CL Top4/8/16, Classic Top-N, planned/provisional/official)
- **Phase I:** DONE — Sticky-Nav, Progress, Schedule-Filter, Multi-Feld-Karten (bestehende Live-Cards), Public Messages reuse
- **Phase J:** DONE — Bracket-Toggle auf Live, Liste Platz-3→Finale, Meine Mannschaft erweitert
- **Phase K:** DONE — Feld-Plural, Migration-Hinweis ohne SQL, Firmenturnier-Vorschlag dokumentiert (kein Auto-Prod-Fix)
- **Phase L:** PARTIAL → Unit/CL-Sim Reset-Baseline **PASS**; PG-RPC-Gate erweitert; E2E-Screenshots/CI Final-HEAD nach Push; **PRODUKTIONS-NO-GO**

## Verdikt

| Aktion | Status |
|--------|--------|
| Draft PR bleiben | **JA** (`isDraft=true`) |
| Technisches GO Draft/Owner Preview | **GO** (nach CI-Grün auf Final HEAD) |
| Merge / Prod-Migration / Prod-Deploy | **PRODUKTIONS-NO-GO** bis Owner-Freigabe |

## Neue Migration (nur lokal/CI)

5. `supabase/migrations/20261206123000_release_7_1_result_reset.sql` — `reset_match_result_to_unplayed`, `reset_tournament_results_to_unplayed`

## Pflichtnachweise G–L (Node)

- `npm run test:release7-1-result-reset` PASS  
- `npm run test:release7-1-qualification` PASS  
- `npm run test:release7-1-cl-sim` PASS (52 + Full-Reset-Baseline + Cascade + Re-Sim)  
- `tsc --noEmit` PASS  

## Geänderte Kern-Dateien (G–K)

- `Release-7-1/REQUIREMENTS-MATRIX.md`, Docs, `PROD-DATA-CORRECTION-FIRMENTURNIER.md`
- `src/lib/control/result-reset*.ts`, `src/lib/db/result-reset-actions.ts`
- `src/components/admin/TournamentResultsBoard.tsx`, `ergebnisse/page.tsx`
- `src/lib/live/live-qualification.ts`, `tournament-progress.ts`, `build-live-knockout-views.ts`
- `src/components/live/LivePageView.tsx`, `LiveStickyNav.tsx`, `LiveSchedulePanel.tsx`, `LiveTournamentProgress.tsx`, `FavoriteTeamsPanel.tsx`
- `src/lib/db/live-queries.ts`, `src/lib/schedule/knockout-bracket-view.ts`
- Migration + PG-Test + package.json Scripts

## Nicht gestartet

- Release 7.2 / 7.3  
- Prod-Migration / Merge / Deploy  
