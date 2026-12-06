# Release 7.1 – Requirements Matrix (Final Masterplan G–L)

Stand: 2026-12-06  
Branch: `feat/release-7-1-smart-tournament-control`  
Draft PR: [#149](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149)  
HEAD Inventar: `a341cf3` (A–F + UI-Polish)  
Prod-Basis: 7.0.5 · Preview ≈ Prod-DB → **keine** mutierenden Preview-Tests

## Legende Status

| Status | Bedeutung |
|--------|-----------|
| DONE | Fachlich/technisch abgedeckt, Regression halten |
| PARTIAL | Vorhanden, Lücken schließen / zentralisieren |
| MISSING | Neu zu bauen |
| BLOCKED | Wartet auf Freigabe / Prod-Daten / Owner |

Jede Anforderung hat **genau eine** Phase. Gemeinsame Logik nur zentral.

---

## Phase A–F (Preserve – nicht neu bauen)

| ID | Description | Phase | Existing impl | Status | Files | Required changes | Tests |
|----|-------------|-------|---------------|--------|-------|------------------|-------|
| A1 | Control HQ Felder/Metriken/Realtime | A | TournamentControlHq, control-hq-model | DONE | `src/components/admin/control/*`, `src/lib/control/control-hq-*` | Keine Fachänderung | `test:release7-1-hq`, E2E |
| B1 | Helper QR/Tokens Hash-only | B | helper-tokens, HelperTokenPanel | DONE | `src/lib/control/helper-*`, Migration `…121000` | Keine | `test:release7-1-helper` |
| B2 | Live Interim ≠ Official | B | live-score-display, finish RPC | DONE | `live-score-display.ts`, Migration `…120000` | Keine | `test:release7-1-live` |
| B3 | Start/Pause/Resume/Finish | B | helper-live-actions + RPCs | DONE | `helper-live-actions.ts` | Keine | live/helper |
| C1 | actual/planned/predicted Zeiten | C | time-predictions, ControlTimePanel | DONE | `time-predictions.ts`, `control-time-actions.ts` | Keine | `test:release7-1-time` |
| D1 | Konflikte + Assistant Confirm | D | conflicts/*, ControlAssistantPanel | DONE | `src/lib/control/conflicts/*` | Keine | `test:release7-1-conflicts` |
| E1 | Public/Internal Messages | E | live-messages, LiveMessagesBanner | DONE | Migration `…122000`, `live-message-*` | Public reuse in I | `test:release7-1-messages` |
| F1 | Security/Realtime/PG+E2E A–F | F | PG17, CL-Sim 52, E2E | DONE | `release_7_1_helper_control.sql`, `e2e/release-7-1-control.spec.ts` | Erweitern in L | CI grün @ Inventar-HEAD |

---

## Phase G – Smart Result Management & Reset

| ID | Description | Phase | Existing impl | Status | Files | Required changes | Tests |
|----|-------------|-------|---------------|--------|-------|------------------|-------|
| G1 | Admin Ergebnisverwaltung: edit/reset, kompakt, Logos/Namen, Suche/Filter, Status; kein falsches „Heim“ | G | TournamentResultsBoard | DONE | `TournamentResultsBoard.tsx`, `ergebnisse/page.tsx` | — | `test:release7-1-result-reset` |
| G2 | Einzel-Reset → ungespielt (nicht 0:0); Paarung/Zeit/Feld bleiben; Tabellen/KO-Deps neu | G | result-reset + RPC | DONE | `result-reset.ts`, `result-reset-actions.ts`, Migration `…123000` | — | Unit + PG RPC |
| G3 | Full-Result-Reset Re-Sim; IDs/Plan/Seeds/Struktur bleiben; **kein** Schedule-Regen | G | reset_tournament_results_to_unplayed | DONE | Migration + Actions + CL-Sim | — | CL-Sim Baseline |
| G4 | Abhängige KO: Cascade-Confirm | G | planSingleMatchResultReset | DONE | `result-reset.ts` | — | Unit + CL-Sim |
| G5 | Permissions Admin-only, Confirm, Locks, Audit, Version | G | results.manage + RPC | DONE | Migration + Actions | — | PG Authz |

---

## Phase H – Smart Live Qualification

| ID | Description | Phase | Existing impl | Status | Files | Required changes | Tests |
|----|-------------|-------|---------------|--------|-------|------------------|-------|
| H1 | CL: dynamisch Top4/8/16; grün + Divider; Label Gesamttabelle – Ligaphase | H | live-qualification + LivePageView | DONE | `live-qualification.ts`, LivePageView | — | `test:release7-1-qualification` |
| H2 | Classic Gruppen: dynamisch Top-N (bestehende Top2-Logik) | H | live-qualification classic | DONE | `live-qualification.ts` | Beste-Dritte: nicht vorhanden → nicht erfunden | Unit |
| H3 | planned / provisional / official; Interim nie Tabelle | H | live-qualification phases | DONE | `live-qualification.ts` + B2 | — | Unit |
| H4 | Bambini: keine Ergebnisse/Tabellen/KO/Quali | H | isBambiniWithoutScoring | DONE | Navigation/Live/HQ | — | Bambini Sim |
| H5 | U9 Owner-Testdaten: nur read-only; kein Auto-Prod-Fix | H | Policy | DONE | Docs | — | — |

---

## Phase I – Smart Live-Center

| ID | Description | Phase | Existing impl | Status | Files | Required changes | Tests |
|----|-------------|-------|---------------|--------|-------|------------------|-------|
| I1 | Sticky Nav Overview/Live/Schedule/Table/KO/Teams | I | LiveStickyNav | DONE | `LiveStickyNav.tsx`, LivePageView | — | Code |
| I2 | Live-Cards multi-field + shared Progress-Bar | I | LiveTournamentProgress | DONE | `tournament-progress.ts`, LiveTournamentProgress | — | Code |
| I3 | Public Schedule Filter | I | LiveSchedulePanel | DONE | `LiveSchedulePanel.tsx` | — | Code |
| I4 | Public Messages only (reuse E) | I | LiveMessagesBanner | DONE | live-message-visibility | — | messages |

---

## Phase J – Smart KO Bracket & My Team

| ID | Description | Phase | Existing impl | Status | Files | Required changes | Tests |
|----|-------------|-------|---------------|--------|-------|------------------|-------|
| J1 | Grafischer Bracket aus realen Refs | J | KnockoutBracketToggle on Live | DONE | build-live-knockout-views, LivePageView | — | Code |
| J2 | Mobile Liste; Platz 3 vor Finale | J | chronologicalBracketRounds | DONE | knockout-bracket-view.ts | — | Quali-Test Order |
| J3 | My Team Favoriten (Bambini-safe) | J | FavoriteTeamsPanel | DONE | FavoriteTeamsPanel.tsx | — | Code |

---

## Phase K – UI Polish & Responsive

| ID | Description | Phase | Existing impl | Status | Files | Required changes | Tests |
|----|-------------|-------|---------------|--------|-------|------------------|-------|
| K1 | HQ Polish + Migration-Hinweis ohne SQL | K | polish + ergebnisse Hint | DONE | control/*, ergebnisse/page | — | UI |
| K2 | Public Live Polish | K | LivePageView | DONE | live/* | Homepage unverändert (bestehend) | Code |
| K3 | Responsive Breakpoints | K | Sticky/Filter/Cards | PARTIAL | Live + HQ | CI Screens nach Push | Viewports |
| K4 | Ergebnisverwaltung nur Phase G | K | Policy | DONE | — | — | — |
| K5 | Firmenturnier U16/U17 | K | UI-Mapping korrekt | DONE | tournaments.ts + PROD-DATA doc | Prod nur Vorschlag | Doc |

---

## Phase L – Full Abnahme

| ID | Description | Phase | Existing impl | Status | Files | Required changes | Tests |
|----|-------------|-------|---------------|--------|-------|------------------|-------|
| L1 | Real PG + Playwright G–K | L | A–F + Reset-RPC in PG-Test | PARTIAL | release_7_1_helper_control.sql | CI nach Push | CI |
| L2 | CL Top4/8/16 + Classic Quali | L | qualification tests | DONE | release-7-1-live-qualification | — | Node PASS |
| L3 | Live-Center Abnahme | L | Sticky/Filter/Progress | PARTIAL | Live components | E2E Screens CI | E2E |
| L4 | **52-Sim → full reset → Baseline → erneut spielen** | L | cl-sim extended | DONE | release-7-1-cl-sim-checks | reopen bleibt bestehende Action | Node PASS |
| L5 | Classic + Bambini + Regression; CI grün | L | vorhanden | PARTIAL | Docs | PRODUKTIONS-NO-GO | CI |
| L6 | Docs DE aktualisiert | L | Release-7-1/* | DONE | Matrix/STATUS/ABNAHME/… | — | — |
| — | `…123000` result reset | G | Migration | DONE | migrations | lokal/CI only | — |

---

## Zuordnung / Zentrale Module (keine Duplikate)

| Thema | Zentrale Quelle | Consumer |
|-------|-----------------|----------|
| Interim ≠ Official | `live-score-display.ts` | Live cards, Helper, HQ |
| Result Reset | `result-reset.ts` + Reset-RPCs | Admin Ergebnisse, CL-Sim L4 |
| Qualifikation | `live-qualification.ts` (neu, wrappt CL + Classic) | Live, Public, Admin Tabelle, PDF, My Team |
| Progress | control-hq progress helper (teilen) | HQ + Live-Center |
| Messages Public | `live-message-visibility` | Live-Center only public |
| Bracket View | `knockout-bracket-view.ts` | Public + Live (kein neues Generate) |

## Migrations-Policy

| Migration | Status | Hinweis |
|-----------|--------|---------|
| `…120000` live control | DONE | lokal/CI |
| `…120500` audit | DONE | lokal/CI |
| `…121000` helper tokens | DONE | lokal/CI |
| `…122000` live messages | DONE | lokal/CI |
| `…123000` result reset (geplant) | MISSING → G | **nur** isolierte Test-DBs; **nie** Preview/Prod ohne Freigabe |

## Produktions-Sicherheitsregeln (unverändert)

- Kein Merge/Deploy/Prod-Migration ohne Owner-Freigabe  
- Keine mutierenden Tests auf Preview  
- Keine Prod-Helper-Tokens/Messages/Resets/Schedule/Data-Fixes  
- Keine neuen Keys/Projekte  
- 7.2/7.3 nicht starten  
