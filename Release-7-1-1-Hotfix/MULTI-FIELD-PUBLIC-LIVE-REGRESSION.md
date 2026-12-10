# Multi-Field Public Live Regression

Stand: 2026-12-10 · PR #151 · Equal multi-live + teams-above-score polish

## Implemented / preserved

- Public live shows **all** tournament fields (independent of helper grants)
- `LiveSchedulePanel`: default filter **Alle Felder**; optional real field names when >1
- **Multi-live (≥2):** shared heading **„Läuft gerade“** + equal featured cards (`data-live-equal-grid`)
- **Card body (2026-12-10 Owner polish):** logos + team names **above** centered score; rest time under score; progress bar under that (`data-live-match-grid="teams-above-score"`)
  - Narrow cards: `@container` stacks home/away vertically when needed
  - No mid-word hyphenation (`hyphens-none break-normal`); no truncation
- **Single live / next:** previous featured presentation kept (same card stack)
- No secondary „Läuft jetzt“ split when multiple live
- Next matches listed below live overview (no duplicate live cards)
- Bambini / no-scoring: score shows `VS`; no scoring controls
- Cards remain read-only
- Phase labels: `competition-phase-label.ts` — CL → **Ligaphase**, classic/other → **Gruppenphase** (helper + public aligned; display-only)

## Automated

- Fixture: `scripts/release-7-1-1/multi-field-layout-regression.mjs` (live-2 / live-3)
- Source contracts: `helper-multi-field-checks.ts`, `release-7-1-1-checks.ts`, `match-center-checks.ts`
- Artifacts: `Release-7-1-1-Hotfix/artifacts/multi-field-layout/`

## Owner browser still needed

Final visual acceptance on Preview (long names on 2/3 equal live cards; Light/Dark). No productive match starts for this freigabe.
