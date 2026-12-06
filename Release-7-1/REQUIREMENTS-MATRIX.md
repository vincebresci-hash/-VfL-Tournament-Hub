# Release 7.1 – Requirements Matrix (Owner Acceptance P1–P9)

Stand: 2026-12-06  
Branch: `feat/release-7-1-smart-tournament-control`  
Draft PR: [#149](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149)  
HEAD Inventar: `f39f8f1` + Owner-Acceptance-Polish (dieses Dokument)  
Prod-Basis: 7.0.5 · Preview ≈ Prod-DB → **keine** mutierenden Preview-Tests · **keine** Prod-Migration

## Legende Status

| Status | Bedeutung |
|--------|-----------|
| DONE | Fachlich/technisch abgedeckt, Regression halten |
| PARTIAL | Vorhanden, Restlücke in dieser Runde schließen |
| MISSING | Neu zu bauen |
| BLOCKED | Wartet auf Freigabe / Prod-Daten / Owner |

Jede Anforderung hat **genau eine** Phase. Gemeinsame Logik nur zentral. **Keine Duplikate** zu A–L.

---

## Phase A–L (Preserve – nicht neu bauen)

| ID | Description | Phase | Status | Notes |
|----|-------------|-------|--------|-------|
| A1–F1 | Control HQ, Helper/Live, Zeit, Konflikte, Messages, Runtime | A–F | DONE | Bestehende Suites halten |
| G1–G5 | Smart Result Reset / Admin-Board | G | DONE | Ungespielt ≠ 0:0; Cascade; Permissions |
| H1–H5 | Live Qualification zentral | H | DONE | `live-qualification.ts` |
| I1–I4 | Live-Center Sticky/Progress/Schedule/Messages | I | DONE | + P5/P6 Polish |
| J1–J3 | KO Bracket / Liste / My Team | J | DONE | + P4 Label-Fix |
| K1–K5 | UI Polish / Migration-Hinweis | K | DONE | + P1 zentrale Hint-Copy |
| L1–L6 | Abnahme / Sim / Docs | L | PARTIAL→DONE in P7–P9 | CI Final HEAD |

---

## Owner Acceptance Polish P1–P9 (Inventar vs Brief)

| ID | Brief | Existing | Status vor Polish | Required changes | Status nach Polish | Tests |
|----|-------|----------|-------------------|------------------|--------------------|-------|
| P1 | Zentraler Hint „Diese Funktion steht nach der nächsten Systemaktualisierung zur Verfügung.“; kein SQL Editor; Actions vor Click disabled; Ergebnis-Edit bleibt; neutral; kein Row-Spam; keine Fehlklassifikation | `migration-unavailable.ts`, `isResultResetReady`, Board-Gate | PARTIAL (feature-spezifische Copy, SQL bereits entfernt) | Eine zentrale Hint-Konstante; Aliase behalten | DONE | `test:release7-1-result-reset`, `control-hq-checks` |
| P2 | Kompakte Ergebniszeile Desktop (Zeit/Feld/Phase/Status; Logos; Scores; Save/Reset; Badges); Ungespielt≠0:0; Filter/Dialoge; aria Heimtore/Gasttore/Ergebnis speichern | `TournamentResultsBoard.tsx` | PARTIAL (kompakt, Meta in einer Zeile) | 3-Spalten Desktop-Layout + Status-Badge | DONE | E2E Result-Reset Selectors |
| P3 | Dynamische Quali CL Top4/8/16; Classic; planned/provisional/official; Interim nie Tabelle; Bambini none | `live-qualification.ts` | DONE | Keine Fachänderung | DONE | `test:release7-1-qualification` |
| P4 | Keine Doppel-Labels (VF VF 1→VF 1); Platzhalter; Platz 3 vor Finale; Mobile Liste; kein neues KO-Generate | `KnockoutBracket.tsx`, `knockout-bracket-view.ts` | PARTIAL (`VF VF 1` Bug) | Label-Fix in BracketCard | DONE | Quali/KO Unit + Screens |
| P5 | Kein redundantes „Nächstes Spiel“+„Nächste Spiele“; dynamische Zustände; kein LIVE aus Uhr allein | `LivePageView`, `match-center.ts` | PARTIAL | „Weitere Spiele“ wenn Primary=next; Pause-Copy | DONE | `match-center-checks` |
| P6 | Sticky Nav; kompakter Plan; My Team Logos; leere Sidebar ausblenden; Sponsoren; keine Technik-Phrasen | Live + Control HQ | PARTIAL (Control HQ / Draft Verspätung / Hub-Live) | Copy + leere Sidebar hide | DONE | live-hub-native + HQ checks |
| P7 | 153 PG Baseline halten; **ADD** Full-Reset vs Helper (5 Fälle × beide Reihenfolgen); 52-Sim ehrlich dokumentieren | concurrency + CL-Sim offline | PARTIAL (nur single-reset concurrency) | 10 neue Cases in `release-7-1-concurrency.mjs` | DONE (nach PG-Lauf) | `test:release7-1-pg` |
| P8 | Screenshots 360/390/768/1024/1440/1920 für Admin/Public/Qual/KO | `capture-screens.mjs` (3 VPs) | PARTIAL | 6 Viewports + Qual/KO Harness | DONE (nach Capture) | Harness lokal |
| P9 | CI auf Exact HEAD; Docs DE; Preview; TECHNISCHER GO / PRODUKTIONS-NO-GO | Docs pinned auf ältere HEADs | PARTIAL | Docs + Push + CI | IN PROGRESS | GHA |

---

## Zuordnung / Zentrale Module (keine Duplikate)

| Thema | Zentrale Quelle | Consumer |
|-------|-----------------|----------|
| Migration-Hinweis | `migration-unavailable.ts` → `MIGRATION_UNAVAILABLE_HINT` | Ergebnisse, Steuerung, Actions |
| Interim ≠ Official | `live-score-display.ts` | Live cards, Helper, HQ |
| Result Reset | `result-reset.ts` + Reset-RPCs | Admin Ergebnisse, CL-Sim, PG |
| Qualifikation | `live-qualification.ts` | Live, Public, Admin Tabelle |
| Progress | `tournament-progress.ts` | HQ + Live-Center |
| Bracket View | `knockout-bracket-view.ts` + `build-live-knockout-views.ts` | Public + Live (kein neues Generate) |
| Live Momente | `match-center.ts` | LivePageView |

## Migrations-Policy

| Migration | Status | Hinweis |
|-----------|--------|---------|
| `…120000`–`…123000` | DONE lokal/CI | **nie** Preview/Prod ohne Owner-Freigabe |

## Produktions-Sicherheitsregeln (unverändert)

- Kein Merge/Deploy/Prod-Migration ohne Owner-Freigabe  
- Keine mutierenden Tests auf Preview  
- Keine Prod-Helper-Tokens/Messages/Resets/Schedule/Data-Fixes  
- Keine neuen Keys/Projekte  
- 7.2/7.3 nicht starten  
- Draft PR #149 bleibt Draft  
