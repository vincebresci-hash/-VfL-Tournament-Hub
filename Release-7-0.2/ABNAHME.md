# Release 7.0.2 – Abschlussbericht / Abnahme

Stand: 2026-12-05 · Branch `fix/release-7-0-2-team-identity-visual-consistency`  
HEAD: `9e1aff6db058bcdb2d265842cb4b52295372f338`  
Basis: `24123a9` (Release 7.0.1 auf main)  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/144

## Verdict

**Technischer GO für Feature-Branch / Draft-PR** bei bestandenen Pflichtgates (Node CL/R7/Identity/Design, PG17 inkl. `club_public_identity`, Inbox SQL CI, Vercel Deploy Ready, tsc).  
**Kein Produktions-GO** — Draft belassen. Kein Merge, kein Prod-Deploy, keine weiteren produktiven Datenkorrekturen, keine Prod-Migration bis ausdrückliche Freigabe.

## Phasen

| Phase | Status | Nachweis |
| --- | --- | --- |
| 1 Normannia Datenkorrektur | DONE (Prod, 1 Zeile) | `DATA-CORRECTION-NORMANNIA.md` |
| 2 RLS/`club_public_identity` | DONE (lokal/CI only) | Migration + PG17 suite PASS 103/103 |
| 3 Team Identity | DONE | club-identity + write-path + read-only audit |
| 4 Card Design | DONE | einheitliches 4:3, KSK contain |
| 5 Regression | DONE lokal + CI | siehe Matrix |
| 6 Runtime Logs | LIMITATION | Vercel Login-Seite; kein Log-Zugriff |
| 7 GitHub/Preview | Draft-PR + CI green | Preview SSO-geschützt |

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
- Screenshots:
  - Before (Prod): `artifacts/before-prod-turniere-desktop.png`
  - Before (7.0.1 baseline): `artifacts/before-r701-overview-ksk-cards-desktop.png`
  - After (Layout-Entscheidung 4:3 vs mixed): `artifacts/after-card-layout-4x3-desktop.png` (+ tablet/mobile)
  - Fixture: `artifacts/card-layout-fixture.html`

## Phase 5 – Regression Matrix

| Gate | Ergebnis | Link |
| --- | --- | --- |
| Normannia / CL identity / numbering / R7 design/live | PASS lokal | — |
| CL/KO/PDF/nav/security Suites | PASS lokal | — |
| `tsc --noEmit` | PASS | — |
| PostgreSQL 17 competition-postgres | **PASS 103/103** lokal | — |
| Type check, lint, build and Node CL tests | **PASS CI** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47458133503 |
| Disposable PostgreSQL 17 | **PASS CI** | (same run) |
| Inbox SQL Integration | **PASS CI** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47458133551 |
| Vercel Preview Deploy | **Ready** | https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/BwTKfs4tpSqNeVRK1aWsBAd6TjZZ |
| Browser E2E (Release 7.0) | **PASS CI** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47458528855 |

## Phase 6 – Logs

Vercel Dashboard erfordert Login (`vercel.com/login`) → Runtime-Logs in dieser Session **nicht** einsehbar. Limitation dokumentiert; kein Blocker für technischen Draft-GO.

## Phase 7 – GitHub / Preview

| Item | Wert |
| --- | --- |
| Draft PR | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/144 |
| Preview URL (branch alias) | https://vf-l-tournament-hub-git-fix-release-3cac5c-briefscan-s-projects.vercel.app |
| Preview URL (HEAD deploy) | https://vf-l-tournament-guuqgxrms-briefscan-s-projects.vercel.app |
| Preview Zugriff | **SSO/Vercel Login** — Browser-Automation blockiert; Deploy-Status Ready |
| CI Pflichtgates am HEAD | PASS (CL Node + PG17 + Inbox SQL + Vercel + Release-7 E2E) |

## Migration / Rollback

Siehe `MIGRATION-ROLLBACK.md`. Prod-Apply **nur nach Freigabe**.

## Explizit wartend

**Produktions-Freigabe** für: Merge nach main, Prod-Migration apply, Prod-Deploy. Bis dahin Draft belassen.
