# Release 7.0.2 – Abschlussbericht / Abnahme

Stand: 2026-12-05 · Branch `fix/release-7-0-2-team-identity-visual-consistency`  
Verifizierter Feature-/E2E-HEAD: `d01fe5f2954b9a5ace2511b3fa1da98c1414e7a2`  
Branch-Tip (Docs inkl. dieser Abnahme): siehe `git rev-parse HEAD` / PR #144  
Basis: `24123a9` (Release 7.0.1 auf main)  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/144

## Verdict

**Technischer GO für Feature-Branch / Draft-PR** bei bestandenen Pflichtgates (Node CL/R7/Identity/Design inkl. KSK-Card-Mapping auf Cards+Start+Detail, PG17 inkl. `club_public_identity`, Inbox SQL CI, Vercel Deploy Ready, Release-7 E2E).  
**Kein Produktions-GO** — Draft belassen. Kein Merge, kein Prod-Deploy, keine weiteren produktiven Datenkorrekturen, keine Prod-Migration bis ausdrückliche Freigabe.

## Änderung vs. vorherigem Ansatz

Vorher (Commits `7b8bc22`/`3f62842`): KSK-4:3-Card-Assets nur auf Startseite/Übersicht; Detail-Hero blieb Square + `object-contain` (dunkle Sidebars).  
Jetzt (Korrektur): **dieselbe** `*-card.webp`-Landschaft auf **allen drei** öffentlichen Surfaces — Startseite, Cards, Detail — mit `aspect-[4/3]`, `object-cover`, ohne Crest-Overlay. Square-Originale bleiben auf Disk/DB/Picker.

## Phasen

| Phase | Status | Nachweis |
| --- | --- | --- |
| 1 Normannia Datenkorrektur | DONE (Prod, 1 Zeile) | `DATA-CORRECTION-NORMANNIA.md` |
| 2 RLS/`club_public_identity` | DONE (lokal/CI only) | Migration + PG17 suite PASS |
| 3 Team Identity | DONE | club-identity + write-path + read-only audit |
| 4 Card/Detail Design | DONE | 4:3 + KSK Landscape auf Cards+Start+Detail |
| 5 Regression | DONE lokal + CI | siehe Matrix |
| 6 Runtime Logs | LIMITATION | Vercel Login-Seite; kein Log-Zugriff |
| 7 GitHub/Preview | Draft-PR + CI green | Preview SSO-geschützt |

## Phase 4 – KSK 4:3 Public Surfaces

| Alter | Square (DB/Picker, Disk) | Public 4:3 (Start/Cards/Detail) | Maße |
| --- | --- | --- | --- |
| U7 | `/ksk-u7.webp` 1254×1254 | `/ksk-u7-card.webp` | 1448×1086 |
| U8 | `/ksk-u8.webp` 1254×1254 | `/ksk-u8-card.webp` | 1448×1086 |
| U9 | `/ksk-u9.webp` 1254×1254 | `/ksk-u9-card.webp` | 1448×1086 |
| U10 | `/ksk-u10.webp` 1254×1254 | `/ksk-u10-card.webp` | 1448×1086 |
| U11 | `/ksk-u11.webp` 1254×1254 | `/ksk-u11-card.webp` | 1448×1086 |
| U12 | `/ksk-u12.webp` 1254×1254 | `/ksk-u12-card.webp` | 1448×1086 |
| U13 | `/ksk-u13.webp` 1254×1254 | `/ksk-u13-card.webp` | 1448×1086 |
| U14 | `/ksk-u14.webp` 1254×1254 | `/ksk-u14-card.webp` | 1448×1086 |
| U15 | `/ksk-u15.webp` 1254×1254 | `/ksk-u15-card.webp` | 1448×1086 |
| U16 | `/ksk-u16.webp` 1254×1254 | `/ksk-u16-card.webp` | 1448×1086 |
| U17 | `/ksk-u17.webp` 1254×1254 | `/ksk-u17-card.webp` | 1448×1086 (Artwork-Label **U16/U17**) |

### Code-Pfade

- `src/data/tournament-images.ts` — `resolveTournamentCardImageSrc()` (einheitlicher Public-Resolver)
- `src/components/tournaments/TournamentCard.tsx` — Startseite + Übersicht
- `src/components/tournaments/TournamentHero.tsx` — Detail-Hero (jetzt gleiches Mapping/`cover`/kein Crest)
- `src/components/sponsors/TournamentSponsorSection.tsx` — kompakterer Sponsorenblock
- E2E: `e2e/release-7-0-1-acceptance.spec.ts`, `e2e/release-7-design-polish.spec.ts`

- Mapping anhand Square-Identität — **keine** produktiven Image-Pfad-Updates.
- Alle drei Surfaces: `object-cover`, kein Letterbox, kein Extra-VfL-Crest auf KSK.
- Standardbilder unverändert (SHA-256-Regression); Standard-Detail bleibt 16:9 cover.
- Quell-PNGs `public/KSK U*.png` lokal, **nicht** committed.

### Screenshots

Cards (gemischt Standard + KSK):

- `screens/r702-mixed-cards-desktop.png`
- `screens/r702-mixed-cards-tablet.png`
- `screens/r702-mixed-cards-mobile.png`
- Fixture: `screens/card-layout-mixed-fixture.html`

Detail-Heroes (KSK 4:3 + Standard 16:9):

- `screens/r702-detail-heroes-desktop.png`
- `screens/r702-detail-heroes-tablet.png`
- `screens/r702-detail-heroes-mobile.png`
- Fixture: `screens/detail-hero-mixed-fixture.html`

## Phase 2 – Security Proof

- Kein blanket `clubs` SELECT für anon
- RPC liefert nur `id/name/logo_url`, gated via `can_view_archived_tournament`
- `SECURITY DEFINER` + `search_path=public`
- `GRANT EXECUTE` nur anon+authenticated
- PG17 disposable: anon RPC=1, direct clubs privilege denied; archived/orphan blocked; auth non-member = 1

## Migration Review (read-only, **nicht** auf Prod angewandt)

| Migration | Order | Security / Compat |
| --- | --- | --- |
| `20261205120000_club_public_identity.sql` | zuerst | Neu: schmale SECURITY DEFINER RPC; Spalten begrenzt; EXECUTE nur anon+authenticated; REVOKE PUBLIC; feste `search_path`. App: `loadClubIdentityMap` bevorzugt RPC. |
| `20261205123000_club_application_canonical_name.sql` | danach | Ersetzt `create_club_applications`; schreibt immer `clubs.name` bei gesetztem `club_id`. Grants nur authenticated. Keine Schema-DDL außer Function replace. |

Compat: Reihenfolge korrekt (Identity-Read vor/unabhängig von Write-Härtung). Rollback: DROP RPC bzw. Function auf Vordefinition zurücksetzen — siehe `MIGRATION-ROLLBACK.md`. App bleibt ohne Prod-Apply lauffähig (Fallback/alte Function bis Deploy+Migrate).

## Phase 3 – Identity

- Unterschiedliche `club_id`s mergen nicht über Namens-Strings
- Write-Pfade setzen `applications.club_name` / external `club_name` aus `clubs.name` wenn `club_id` gesetzt
- Inkonsistenzen: nur read-only dokumentiert (`INCONSISTENT-DATA-READONLY.md`)

## Phase 5 – Regression Matrix (tip `a284340`, E2E `d01fe5f`)

| Gate | Ergebnis | Link |
| --- | --- | --- |
| `test:release7-design` (Mapping/4:3/Hero/Standard-SHA) | PASS lokal + CI | — |
| Type check, lint, build and Node CL tests | **PASS CI** @ tip | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47463765631 |
| Disposable PostgreSQL 17 | **PASS CI** @ tip | (same run) |
| Inbox SQL Integration | **PASS CI** @ tip | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47463765462 |
| Vercel Preview Deploy | **Ready** | https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/FdXfDQn1N4ok5FqZnAZxWwJx6bnc |
| Browser E2E (Release 7.0) | **PASS CI** @ `d01fe5f` | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47463071848 |

## Phase 6 – Logs

Vercel Dashboard erfordert Login (`vercel.com/login`) → Runtime-Logs in dieser Session **nicht** einsehbar. Limitation dokumentiert; kein Blocker für technischen Draft-GO.

## Phase 7 – GitHub / Preview

| Item | Wert |
| --- | --- |
| Draft PR | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/144 |
| Preview Zugriff | **SSO/Vercel Login** — Browser-Automation gegen Live-Preview blockiert; Deploy-Status Ready |
| CI Pflichtgates am Code-HEAD | PASS (CL Node + PG17 + Inbox SQL + Vercel + Release-7 E2E) |

## Migration / Rollback

Siehe `MIGRATION-ROLLBACK.md`. Prod-Apply **nur nach Freigabe**.

## Explizit wartend

**Produktions-Freigabe** für: Merge nach main, Prod-Migration apply, Prod-Deploy. Bis dahin Draft belassen.
