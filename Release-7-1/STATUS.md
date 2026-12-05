# Release 7.1 – Status

Stand: 2026-03-05  
Branch: `feat/release-7-1-smart-tournament-control`  
Basis: `origin/main` = `dd9305e` (nach Prod 7.0.5 Merge `d3ecfaa`, Deploy `8315750248`)

## Ergebnis

- **Phase A implementiert** — Control HQ unter `/admin/turniere/[id]/steuerung`
- **Kein Merge / kein Prod-Deploy / keine Prod-Migration** (Freigabe ausstehend)
- Draft PR: noch nicht

## Phasenfortschritt

| Phase | Status | Commit | Hinweis |
|-------|--------|--------|---------|
| Inventar | DONE | — | Schema/RPC/RLS/Token/Realtime kartiert |
| Docs A–F Suite | DONE | `5b3462f` | MASTERPLAN…HANDOVER |
| 7.1A Control HQ | DONE | TBD | Metriken, Felder, Realtime+Polling, Responsive, Nav |
| 7.1B Helper + Live Scoring | IN PROGRESS | — | als Nächstes |
| 7.1C Zeitmanagement | PENDING | — | |
| 7.1D Konflikte + Assistant | PENDING | — | |
| 7.1E Live Messages | PENDING | — | |
| 7.1F Abnahme + Gates | PENDING | — | |
| Draft PR + GO/NO-GO | PENDING | — | |

## Phase A – Abnahme kurz

- Route `/steuerung` mit Chrome-Nav „Steuerung“
- Kennzahlen: Gesamt/Live/Geplant/Beendet/Felder/Ohne Feld
- Feldübersicht aller Felder + Unassigned-Board
- `LiveAutoRefresh` Connection-Status + 45s Polling-Fallback
- Desktop/Tablet/Mobile Grid (`md`/`xl`)
- VfL Tokens (`brand-yellow`/`brand-blue`/navy)
- Bambini-Hinweis ohne Scoring
- Test: `npm run test:release7-1-hq` PASS
- `tsc --noEmit` PASS

## Bestand Prod (unverändert, READ-ONLY)

Supabase `ogopebvpojuvheimzged` — keine Writes aus diesem Release-Zweig ohne Freigabe.

## Nächster Schritt

Phase B: Helper-Tokens (Hash-only) + Live-Scoring (Interim ≠ Official).
