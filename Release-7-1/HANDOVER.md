# Release 7.1 – Handover

Stand: 2026-03-05

## Für Reviewer / Owner

1. Branch: `feat/release-7-1-smart-tournament-control` von `main` (`dd9305e`)
2. Docs: dieser Ordner `Release-7-1/`
3. Implementierung: Phasen A→F sequentiell mit Commits + STATUS-Updates
4. Ende: Draft PR, Preview, Screenshots, technisches GO/NO-GO
5. **Warten auf Freigabe** vor Merge / Prod-Migration / Prod-Deploy

## Inventar-Kurz

Siehe `MASTERPLAN.md` und `ARCHITECTURE.md`. Kern-Reuse:

- Live Realtime + Polling (`LiveAutoRefresh`)
- Token-Hashing (`src/lib/cancellations/tokens.ts`)
- Scoring finish → bestehende Official-Pfade / CL-Logik
- RBAC `schedule.manage` / `results.manage` / `tournaments.manage`
- Completed lock Trigger
- Bambini mode detection
- VfL Design Tokens

## Kontaktpunkte im Code (Ziel)

| Bereich | Pfad (Ziel) |
|---------|-------------|
| HQ UI | `src/app/admin/turniere/[id]/steuerung/` |
| Helper UI | `src/app/helper/` |
| Control lib | `src/lib/control/` |
| Migrations | `supabase/migrations/20260305*` |
| Tests | `scripts/tests/release-7-1*.mjs`, `src/lib/control/*-checks.ts`, `e2e/release-7-1*.spec.ts` |

## Was der Nachfolger nicht tun soll

- 7.2/7.3 vorziehen
- Prod-Migration „kurz testen“
- Interim in Standings mischen
- Service-Role Client
- Revoked Tokens stillschweigend reaktivieren
