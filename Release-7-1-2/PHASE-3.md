# Release 7.1.2 – Phase 3 (Module C)

Stand: 2026-12-26  
Preview only. No apply. No productive schedule writes. Phase 4 not started.

## Scope

Intelligent schedule optimizer in the existing Spielplan area:

- Quick action **Spielplan optimieren**
- Preview original vs optimized
- Variants A fairness · B compact flow · C minimal changes
- Formats: Bambini 3v3, round-robin, groups+KO, Champions League

## Hard limits kept

- No persist / apply
- Live, paused, finished, cancelled, manually fixed matches frozen
- Unsolvable hard constraints reported, never relaxed
- Admin theme tokens, not OS `prefers-color-scheme`

## Code

- `src/lib/schedule/optimize/`
- `src/lib/db/schedule-optimize-actions.ts` (read-only)
- `src/components/admin/ScheduleOptimizePanel.tsx`

See [SCHEDULE-OPTIMIZER.md](./SCHEDULE-OPTIMIZER.md).
