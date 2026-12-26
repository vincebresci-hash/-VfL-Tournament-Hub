# Release 7.1.2 – Phase 2 (Module B)

Stand: 2026-12-26  
Branch: `feature/release-7-1-2-smart-tournament-management`  
Phase-1 accepted Mehr-fix: `17f1360` · docs `77818c2` · Preview `8474464755`  
Phase-2 feature commit: `2b34184`  
Docs pin: `0c556bf`  
Immutable Vercel Preview: https://vf-l-tournament-b95bihkc1-briefscan-s-projects.vercel.app  
Preview deploy: `8859755263`  
CI: Vercel **success**; Preview Comments **success**  
Owner Phase-1 visual: **7/7 PASS**

## Implemented

Automatic, **read-only** tournament readiness. No auto mutations. No Module C.

Checks:

| Check | Rule |
|---|---|
| Bestätigte Teams und Kapazität | 0 teams / over capacity → Kritischer Fehler; free slots → Handlungsbedarf |
| Zahlungsstatus Startgeld | N/A if no entry fee; open fees → Handlungsbedarf; missing proof → Nicht geprüft |
| Spielplan vorhanden | no matches → Kritischer Fehler |
| Spielplan veröffentlicht | public page shows schedule iff matches exist |
| Feld- und Zeitbelegung | missing field/time → Kritischer Fehler |
| Spielplankonflikte | `detectConflicts` critical → Kritischer Fehler |
| Öffentliche Live-Ansicht | unpublished on tournament day → Kritischer Fehler |
| Gültige Helferzugänge | none / incomplete field coverage → Handlungsbedarf; load fail → Nicht geprüft |
| QR-Code | public QR only after live publish |
| Turnierinfo versendet | only `tournament-info` with `sent_at` + `sent_count` is nachweisbar |

Statuses: **Bereit · Handlungsbedarf · Kritischer Fehler · Nicht geprüft · Nicht zutreffend**

- Unknown ≠ passed  
- N/A excluded from percent  
- Any `blocked` forces overall **Kritischer Fehler** even if percent is high  
- List loader batches `.in(tournament_id)` — no N+1  

## Surfaces

- Dashboard `/admin`
- Tournament overview `/admin/turniere`
- Central control `/admin/steuerung`

Compact chip: percent + status. Detail: concrete issues + deep links.

## Key files

- `src/lib/admin/tournament-readiness.ts`
- `src/lib/db/tournament-readiness-queries.ts`
- `src/components/admin/TournamentReadinessPanel.tsx`
- `scripts/tests/release-7-1-2-module-b.test.mjs`

## Hard safety

No merge · no prod deploy · no DB push · no remote migration · no productive schedule/data changes · no Module C.
