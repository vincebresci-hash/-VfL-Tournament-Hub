# Release 7.1.1 – ABNAHME

## Verdict

**RELEASE 7.1.1 – TECHNISCHER GO – BEREIT ZUR VISUELLEN OWNER-ABNAHME**

Kein Merge · keine Prod-Freigabe · Draft PR bleibt Draft.

## Phase matrix

| Phase | Status | Notes |
|---|---|---|
| A Inventory | **PASS** | `INVENTORY.md` |
| B Public match clock | **PASS** | Reuses `computeMatchCountdown`; public overtime copy |
| C Live display polish | **PASS** | Score flash + predicted kickoff display |
| D Tournament progress | **PASS** | Segmented + categories |
| E Live sponsors | **PASS** | Hierarchy polish |
| F PDF polish | **PASS** (code) / visual **NOT RUN** | Sizes bumped; matrix Owner |
| G Mobile-first | **PASS** (code) / visual **NOT RUN** | Touch/safe-area/scroll-mt |
| H Realtime/perf/security | **PASS** | Isolated clock; no new subs/migration |
| I Visual screenshots | **NOT RUN** | Owner Preview |
| J Tests | **PASS** unit + CI e2e on Exact HEAD |
| K Docs + Draft PR | **PASS** | This pack · Draft kept |

## Migrations
None.

## Known limits
- Visuelle Viewport-/Zustandsmatrix und PDF-Formatmatrix brauchen Owner-Augen auf Preview
- E2E läuft über CI (isolierte DB), nicht lokal in diesem Agent-Lauf
- Goal-Highlight kann Korrektur vs. Tor nicht serverseitig unterscheiden → Highlight bei jedem Score-Textwechsel derselben Match-ID (Neutral ok per Spec)

## Constraints kept
No merge, no prod deploy/migration/test data, no schedule regen, no sponsor assignment changes, Normannia OOS, no 7.2/7.3.
