# Release 7.1.2 – Phase 2 (Module B)

Stand: 2026-12-26  
Branch: `feature/release-7-1-2-smart-tournament-management`  
Phase-1 accepted Mehr-fix: `17f1360` · docs `77818c2` · Preview `8474464755`  
Phase-2 feature commit: `2b34184`  
Owner review corrections: `10a01b4` · see [PHASE-2-CORRECTIONS.md](./PHASE-2-CORRECTIONS.md)  
Final acceptance fix: `8e68c39` · see [PHASE-2-ACCEPTANCE.md](./PHASE-2-ACCEPTANCE.md)  
Immutable Vercel Preview: https://vf-l-tournament-3bmul1r9t-briefscan-s-projects.vercel.app  
Preview deploy: `8860495119`  
CI: Vercel **success**; Preview Comments **success**  
Owner Phase-1 visual: **7/7 PASS**

## Implemented

Automatic, **read-only** tournament readiness. No auto mutations. No Module C.

Checks:

| Check | Rule |
|---|---|
| Bestätigte Teams und Kapazität | 0 teams / over capacity → Kritischer Fehler; free slots → Handlungsbedarf |
| Zahlungsstatus Startgeld | N/A if tournament config has no entry fee; open application fees → Handlungsbedarf even if external teams lack a payment row; unreadable proof → Nicht geprüft |
| Spielplan vorhanden | no matches → Kritischer Fehler |
| Spielplan veröffentlicht | public page shows schedule iff matches exist |
| Feld- und Zeitbelegung | missing field/time → Kritischer Fehler |
| Spielplankonflikte | `detectConflicts` critical → Kritischer Fehler |
| Öffentliche Live-Ansicht | unpublished on tournament day → Kritischer Fehler |
| Gültige Helferzugänge | none / incomplete field coverage → Handlungsbedarf; load fail or Preview service gap → Nicht geprüft |
| Öffentlicher QR-Code | available after live publish |
| Geschützter Helfer-QR-Code | follows valid helper access; if helpers missing, N/A (not double-weighted) |
| Turnierinformationen versendet | only `tournament-info` with `sent_at` + `sent_count` is nachweisbar |

Statuses: **Bereit · Handlungsbedarf · Kritischer Fehler · Nicht geprüft · Nicht zutreffend**

- Unknown ≠ passed  
- N/A and unknown excluded from percent (unknown is not a proven defect)  
- Any `blocked` forces overall **Kritischer Fehler** even if percent is high  
- Proven Handlungsbedarf is not hidden by a single unknown check  
- Chip always shows percent when calculable  
- List loader batches `.in(tournament_id)` and pages past 1000 rows — no N+1  

## Surfaces

- Dashboard `/admin`
- Tournament overview `/admin/turniere`
- Central control `/admin/steuerung`

Compact chip: percent + status. Detail: progress bar, color-coded checks, open tasks, deep links, collapsible.

## Key files

- `src/lib/admin/tournament-readiness.ts`
- `src/lib/db/tournament-readiness-queries.ts`
- `src/components/admin/TournamentReadinessPanel.tsx`
- `scripts/tests/release-7-1-2-module-b.test.mjs`

## Hard safety

No merge · no prod deploy · no DB push · no remote migration · no productive schedule/data changes · no Module C.
