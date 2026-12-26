# Release 7.1.2 – Phase 3 (Module C)

Stand: 2026-12-26  
Preview only. No apply. No productive schedule writes. Phase 4 not started.  
Feature commit: `008dc5a30fafa6610f33f1c427280b2026725bb7`  
Immutable Preview: https://vf-l-tournament-f2mw5fxxh-briefscan-s-projects.vercel.app · deploy `8867800478`  
CI: Vercel **success**; Preview Comments **success**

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
