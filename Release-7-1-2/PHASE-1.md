# Release 7.1.2 – Phase 1 (Module A)

Stand: 2026-12-11  
Branch: `feature/release-7-1-2-smart-tournament-management`  
Base (Phase 0 tip): `0738f2f`  
Phase-1 commit: `ef7a3b7f39760968fcec1ef65bd53df24b1dde26`  
Immutable Vercel Preview: https://vf-l-tournament-mdrxyyytj-briefscan-s-projects.vercel.app  
Vercel deploy: `8469185432`

## Implemented

| ID | Function |
|---|---|
| A1 | Dashboard „Aktive Turniere“ extended with full quick-action set (primary + Mehr); live-first sort; readiness stub chip |
| A2 | `/admin/turniere` same shared `TournamentQuickActionsBar` |
| A3 | Sidebar „Turniersteuerung“ → `/admin/steuerung` (desktop + mobile drawer); RBAC `tournaments.view` |
| A4 | Central control page: search, age/status filters, Alle/Heute/Live/Anstehend/Abgeschlossen, stable `?tournament=`, reuse Control HQ + QuickControl + HelperTokenPanel |
| A5 | Public QR vs protected Helfer-QR labeled; helper deep-link `#helfer-zugaenge`; no helper secrets in quick actions |
| A6 | `readiness-stub` interfaces + provisional chip only (`unknown`, no fake %) |

## Key files

- `src/lib/admin/tournament-quick-actions.ts`
- `src/lib/admin/tournament-control-filters.ts`
- `src/lib/admin/readiness-stub.ts`
- `src/lib/admin/tournament-quick-actions-checks.ts`
- `src/components/admin/TournamentQuickActionsBar.tsx`
- `src/components/admin/ReadinessStubChip.tsx`
- `src/components/admin/TournamentControlCenter.tsx`
- `src/components/admin/TournamentControlCenterPanels.tsx`
- `src/app/admin/steuerung/page.tsx`
- `src/lib/admin-navigation.ts`, `src/lib/rbac/admin-access.ts`
- Dashboard / `TournamentAdminCard` / `TournamentsAdminBoard` / `HelperTokenPanel` wiring

## Tests run (local)

- `tsc --noEmit` PASS
- `npm run lint` PASS
- `npm run build` PASS (`/admin/steuerung` present)
- `npm run test:release7-1-2-module-a` PASS
- `npm run test:release7-1-helper` PASS
- `npm run test:release7-1-hq` PASS
- RBAC checks module PASS

## Known limitations

- Readiness chip is provisional stub only (Phase 2).
- Vercel Preview is SSO-protected; authenticated viewport screenshots (desktop/tablet/phone × light/dark) require Owner SSO + admin login. Capture into `Release-7-1-2/artifacts/phase-1/` after login (see folder README).
- No DB migration; no schedule/score mutations in this phase.
- Module B not started.

## Hard safety

No merge · no prod deploy · no DB push · no remote migration · no productive data changes.
