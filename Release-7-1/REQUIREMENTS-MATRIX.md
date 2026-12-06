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
| G1 | Admin Ergebnisverwaltung: edit/reset, kompakt, Logos/Namen, Suche/Filter, Status; kein falsches „Heim“ | G | TournamentResultsBoard + saveMatchResultAction | PARTIAL | `TournamentResultsBoard.tsx`, `ergebnisse/page.tsx`, `admin.ts` | UI erweitern: Filter/Suche/Status; `matchSideParticipantId` statt Heim/Gast-Fallback; Logos wenn vorhanden; Reset-Aktionen; KO-Zeilen optional in derselben Board-Logik | Node + E2E Ergebnis-UI |
| G2 | Einzel-Reset → ungespielt (nicht 0:0); Paarung/Zeit/Feld bleiben; Tabellen/KO-Deps neu | G | `resetKnockoutResult` nur in Propagation | MISSING | neu: `result-reset.ts`, `result-reset-actions.ts`, Migration Reset-RPC | Atomarer Reset: Scores/Live/Penalties/actual_*/Pause null, status=scheduled; row_version++; Tabellen via Refresh; KO-Deps via G4 | PG + Unit + E2E |
| G3 | Full-Result-Reset Re-Sim; IDs/Plan/Seeds/Struktur/Sponsoren/Bilder/Live-URL bleiben; **kein** Schedule-Regen | G | — | MISSING | dieselbe Reset-Schicht | Bulk-Clear aller Match-Ergebnisse + Live-Felder; KO-Slots auf Seeds/Platzhalter zurück; keine Match-Deletes/Inserts | 52er Re-Sim Baseline-Vergleich (L) |
| G4 | Abhängige KO: unstarted updaten; started/finished blocken + optional bestätigter Cascade-Reset | G | `propagateKnockoutTeams` | PARTIAL | `knockout.ts` + Reset-Actions | Conflict-Report + `cascadeConfirmed`; gestartete Deps nur mit Confirm | Unit Cascade |
| G5 | Permissions: nur Admin (`results.manage`); Helper nie; Confirm; completed/archive Lock; atomic/versioned/audited; stale Client nach Reset kein Rewrite | G | requireResultsManage, completed-trigger, audit-Tabelle, row_version | PARTIAL | Migration + Actions | RPCs SECURITY DEFINER mit results.manage; Confirm-Flags; Audit `result.reset*`; version guard | PG RLS/Authz |

---

## Phase H – Smart Live Qualification

| ID | Description | Phase | Existing impl | Status | Files | Required changes | Tests |
|----|-------------|-------|---------------|--------|-------|------------------|-------|
| H1 | CL: dynamisch aus KO-Config Top4/8/16; grün + Divider; kein Top3-Hardcode; kein „Gruppe A“; Label „Gesamttabelle – Ligaphase“ | H | champions-league-public.ts | PARTIAL | `champions-league-public.ts`, LivePageView, Standings | Zentral nutzen; Live `rank<=3` entfernen; Label vereinheitlichen | CL Top4/8/16 |
| H2 | Classic Gruppen: dynamisch Top1–4 + beste Dritte falls Logik existiert; gleiche Visuals | H | qualifyTopTwo (Top2) | PARTIAL | `knockout.ts`, neu zentrales Quali-Modul | Quali-Marken aus bestehender Preview/Config; keine parallele Quali-UI | Classic Quali |
| H3 | States: planned vor Start; provisional während Phase; official nach KO-fix; Interim nie offizielle Tabelle | H | CL none/provisional/final | PARTIAL | zentrales Modul + Live/Standings | „planned“-Labeling; Interim-Scores nie in Standings (bereits B2) | Unit States |
| H4 | Bambini: keine Ergebnisse/Tabellen/KO/Quali | H | isBambiniWithoutScoring | DONE | Navigation/Live/HQ | Regression | Bambini E2E |
| H5 | U9 Owner-Testdaten: nur read-only Check; **kein** Auto-Prod-Fix | H | — | DONE (Policy) | Docs | Nur dokumentieren falls Abweichung | — |

---

## Phase I – Smart Live-Center

| ID | Description | Phase | Existing impl | Status | Files | Required changes | Tests |
|----|-------------|-------|---------------|--------|-------|------------------|-------|
| I1 | Sticky Nav Overview/Live/Schedule/Table/KO/Teams (irrelevante ausblenden) | I | LivePageView Abschnitte | MISSING | `LivePageView.tsx` | Sticky Section-Nav, formatabhängig | E2E Nav |
| I2 | Live-Cards multi-field + shared Progress-Bar | I | LiveMatchCard; HQ Progress | PARTIAL | LivePageView, control-hq-model Progress | Öffentliche Multi-Feld-Karten + geteilte Progress-Berechnung | Unit + Screenshot |
| I3 | Public Schedule Filter | I | — | MISSING | LivePageView | Filter Team/Feld/Phase | E2E |
| I4 | Public Messages only (reuse E) | I | LiveMessagesBanner | DONE | live-message-visibility | Keine Änderung außer Einbindung | messages |

---

## Phase J – Smart KO Bracket & My Team

| ID | Description | Phase | Existing impl | Status | Files | Required changes | Tests |
|----|-------------|-------|---------------|--------|-------|------------------|-------|
| J1 | Grafischer Bracket aus realen Refs (kein neues KO-Generate) | J | KnockoutBracket*, Public Stage | PARTIAL | Live: nur Liste | Live: Bracket-Toggle wie Public | Bracket View |
| J2 | Mobile Liste; Platz 3 vor Finale in Liste | J | Schedule-Wave ok; Display final vor third | PARTIAL | `knockout-bracket-view.ts`, Live rounds | Listenreihenfolge third→final | Unit Order |
| J3 | My Team Favoriten-Übersicht (Bambini-safe) | J | FavoriteTeamsPanel | PARTIAL | FavoriteTeamsPanel.tsx | Quali/Pkt/Tore/Deep-Links; ohne Scores bei Bambini | Unit/E2E |

---

## Phase K – UI Polish & Responsive

| ID | Description | Phase | Existing impl | Status | Files | Required changes | Tests |
|----|-------------|-------|---------------|--------|-------|------------------|-------|
| K1 | HQ Field-Grid/Overflow/Progress/Colors/Collapsible; keine „Release 7.1“-Labels; Migration-Hinweis ohne SQL | K | polish `722ddfd` | DONE (HQ) | control/* | Live/Startseite Rest; ergebnisse SQL-Hinweis entfernen | UI checks |
| K2 | Public Live Polish + Homepage | K | LivePageView, Homepage | PARTIAL | live/*, home | Responsive + Copy | Screens 360–1920 |
| K3 | Responsive 360/390/768/1024/1440/1920 | K | HQ Screens vorhanden | PARTIAL | Screens | Live-Center + Results Screens | Playwright Viewports |
| K4 | Ergebnisverwaltung **nur** über Phase G | K | — | DONE (Policy) | — | Keine parallele Results-UI | — |
| K5 | Firmenturnier auf U16/U17 – UI-Mapping prüfen; Prod-Daten nur Vorschlag | K | tournaments.ts mapping | PARTIAL | `tournaments.ts`, Docs | UI-Fix falls falsch; Prod-Korrekturvorschlag ohne Auto-Fix | Design polish |

---

## Phase L – Full Abnahme

| ID | Description | Phase | Existing impl | Status | Files | Required changes | Tests |
|----|-------------|-------|---------------|--------|-------|------------------|-------|
| L1 | Real PG + Playwright G–K | L | A–F PG/E2E | MISSING | tests + docs | Neue Suites | CI |
| L2 | CL Top4/8/16 + Classic Quali | L | CL public tests | PARTIAL | — | Erweitern | Node |
| L3 | Live-Center Abnahme | L | — | MISSING | E2E/Screens | Sticky/Filter/Progress | E2E |
| L4 | **52-Sim → complete → reopen → full reset → Baseline → erneut spielen** | L | CL-Sim 52 ohne Reset | MISSING | cl-sim + reset | Full Reset Gate | PG/Node |
| L5 | Classic + Bambini + Screens + 7.1/7.0.5 Regression; CI grün | L | vorhanden | PARTIAL | Docs STATUS/ABNAHME/… | Aktualisieren; GO nur wenn Pflichttests PASS; PRODUKTIONS-NO-GO | CI |
| L6 | Docs DE: Matrix, ABNAHME, SECURITY, TEST-MATRIX, TECHNICAL-GO-NO-GO, MIGRATION-ROLLBACK, STATUS | L | A–F Docs | PARTIAL | `Release-7-1/*` | G–L ergänzen | — |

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
