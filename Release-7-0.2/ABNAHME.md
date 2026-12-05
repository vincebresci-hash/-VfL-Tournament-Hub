# Release 7.0.2 – Abschlussbericht / Abnahme

Stand: 2026-12-05 · Branch `fix/release-7-0-2-team-identity-visual-consistency`  
Basis: `24123a9` (Release 7.0.1 auf main)

## Verdict

**Technischer GO für Feature-Branch / Draft-PR** bei bestandenen lokalen Pflichtgates (Node CL/R7/Identity/Design, PG17 inkl. `club_public_identity`, tsc).  
**Kein Produktions-GO** — Draft belassen. Kein Merge, kein Prod-Deploy, keine weiteren produktiven Datenkorrekturen, keine Prod-Migration bis ausdrückliche Freigabe.

## Phasen

| Phase | Status | Nachweis |
| --- | --- | --- |
| 1 Normannia Datenkorrektur | DONE (Prod, 1 Zeile) | `DATA-CORRECTION-NORMANNIA.md` |
| 2 RLS/`club_public_identity` | DONE (lokal/CI only) | Migration + PG17 suite PASS |
| 3 Team Identity | DONE | club-identity + write-path + read-only audit |
| 4 Card Design | DONE | einheitliches 4:3, KSK contain |
| 5 Regression | DONE lokal | siehe Matrix |
| 6 Runtime Logs | LIMITATION | kein Vercel-Login in dieser Session |
| 7 GitHub/Preview | Draft-PR + CI | siehe PR-URL unten (nach Push) |

## Phase 2 – Security Proof

- Kein blanket `clubs` SELECT für anon
- RPC liefert nur `id/name/logo_url`, gated via `can_view_archived_tournament`
- `SECURITY DEFINER` + `search_path=public`
- `GRANT EXECUTE` nur anon+authenticated
- PG17 disposable: anon RPC=1, direct clubs privilege denied; archived/orphan blocked; auth non-member = 1

## Phase 3 – Identity

- Unterschiedliche `club_id`s mergen nicht über Namens-Strings
- Write-Pfade setzen `applications.club_name` / external `club_name` aus `clubs.name` wenn `club_id` gesetzt
- Inkonsistenzen: nur read-only dokumentiert (`INCONSISTENT-DATA-READONLY.md`)

## Phase 4 – Design

- Entscheidung: **kompaktes 4:3** für alle Cards (besser als Square-für-alle)
- KSK: `object-contain` auf Navy, keine Asset-Änderungen
- Screenshots: `Release-7-0.2/artifacts/` (Preview) + Baseline `Release-7-0.1/artifacts/`

## Phase 5 – Regression Matrix (lokal)

| Gate | Ergebnis |
| --- | --- |
| Normannia identity | PASS 6/6 |
| CL club-identity | PASS 15/15 |
| CL team-numbering | PASS 11/11 |
| Release-7 design | PASS 6/6 |
| Release-7 live/QR | PASS 5/5 |
| Schedule consistency / live display / U14 proposal | PASS |
| PDF / draft-PDF / club-security / secure-access-token | PASS |
| CL public/advanced/scenarios/edit/club/KO* / nav / RR / bracket / cockpit / started | PASS |
| `tsc --noEmit` | PASS |
| PostgreSQL 17 competition-postgres | **PASS 103/103** (inkl. club_public_identity) |
| Inbox SQL lokal | BLOCKED (supabase CLI ENOENT) — CI muss abdecken |
| Browser E2E | CI auf Draft-PR |
| Realtime / bestehende R7 Features | Unit/contract PASS; Browser via CI |

## Phase 6 – Logs

Vercel-Login in dieser Agent-Session nicht verfügbar → Runtime-Logs nicht geprüft. Limitation dokumentiert; kein Blocker für technischen Draft-GO.

## Migration / Rollback

Siehe `MIGRATION-ROLLBACK.md`. Prod-Apply **nur nach Freigabe**.

## Explizit wartend

**Produktions-Freigabe** für: Merge nach main, Prod-Migration apply, Prod-Deploy. Bis dahin Draft belassen.
