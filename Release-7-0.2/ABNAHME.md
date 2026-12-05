# Release 7.0.2 – Abschlussbericht / Abnahme

Stand: 2026-12-05 · Branch `fix/release-7-0-2-team-identity-visual-consistency`  
**Final HEAD:** `ff0f90f00a6aa444a2ecdc16ecda70403f004dfc`  
E2E-/Gate-HEAD: `b86e6f51393cc20e71b318e79392d71125f03c37` (danach nur Docs)  
Feature-Code-HEAD: `d01fe5f2954b9a5ace2511b3fa1da98c1414e7a2` (danach nur Docs/Screens/Abnahme)  
Basis: `24123a9` (Release 7.0.1 auf main / Production)  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/144

---

## FINAL Production-Preflight (2026-12-05)

### Verdict: **PASS** → **PRODUKTIONS-GO** (wartet auf Owner-Freigabe)

| Punkt | Ergebnis | Nachweis |
| --- | --- | --- |
| PR #144 Tip | **PASS** | `ff0f90f` · Draft OPEN · `isDraft=true` |
| `main` / Production Code | **PASS** | `origin/main` = `24123a9` (Release 7.0.1) |
| Vercel Production Deploy | **PASS** | GitHub Deployment `8300723454` · SHA `24123a9` · `2026-12-05T00:10:53Z` · `success` |
| Prod HTTP | **PASS** | `https://vf-l-tournament-hub.vercel.app/` und `/turniere` → HTTP 200 |
| Änderungen seit E2E-Pass `b86e6f5` → `ff0f90f` | **PASS** | nur Docs: `Release-7-0.2/ABNAHME.md`, `Release-7-0.2/STATUS.md` |
| Unerwartete Prod-Änderungen seit Abnahme | **PASS** | keine: main unverändert `24123a9`; 7.0.2-Migrationen remote weiterhin leer |
| Supabase Prod | **PASS** | `ogopebvpojuvheimzged` · `ACTIVE_HEALTHY` · remote bis `20261203120000` |
| `club_public_identity` auf Prod | **PASS** (absent, erwartet) | `to_regprocedure(...)` = NULL |
| Backup | **PASS** | letzter COMPLETED Physical Backup **2026-12-04 04:01:31.937 UTC** · id `2457532635` · `walg_enabled=true` · `pitr_enabled=false` |
| Rollback SQL `create_club_applications` | **PASS** | Live-Dump → `ROLLBACK-create_club_applications.sql` (UTC `2026-12-05 02:29:17`) inkl. Grants |
| App-Rollback Notes 7.0.1 | **PASS** | `APP-ROLLBACK-7-0-1.md` (dokumentiert, nicht ausgeführt) |
| Migration Backward-Compat mit 7.0.1 | **PASS** | beide Migrationen koexistenzfähig mit App ohne neuen Code |
| Vercel CLI Login | **LIMITATION** | CLI logged out; Prod-State via GitHub Deployments + HTTP verifiziert |

### Backup bestätigt

- Projekt: `ogopebvpojuvheimzged` (linked production)
- Letzter erfolgreicher Physical Backup: **2026-12-04T04:01:31.937Z** (UTC) · Status `COMPLETED` · id `2457532635`
- WAL-G: enabled · PITR: **disabled**
- Kein Restore ausgeführt

### Rollback vorbereitet

| Artefakt | Pfad |
| --- | --- |
| DB Function Rollback (Live-Prod-Dump + Privileges) | `Release-7-0.2/ROLLBACK-create_club_applications.sql` |
| Migration Rollback Notes | `Release-7-0.2/MIGRATION-ROLLBACK.md` |
| App Rollback → 7.0.1 (`24123a9`) | `Release-7-0.2/APP-ROLLBACK-7-0-1.md` |

Zusätzlich Identity-RPC: `DROP FUNCTION IF EXISTS public.club_public_identity(uuid[]);`  
Normannia / U14 Schedule: **nicht** rückgängig machen.

### Deployment-Reihenfolge (bestätigt, **nicht** ausführen)

Beide Migrationen sind **backward-compatible** mit laufendem Release 7.0.1:

1. `20261205120000` — additive RPC; 7.0.1 ruft sie nicht auf  
2. `20261205123000` — gleiche Signatur; 7.0.1 ruft weiter `create_club_applications` (nur Write-Pfad `club_name` kanonisch)

**Bevorzugte Reihenfolge nach Owner-Freigabe:**

1. Production-Preflight (dieser Abschnitt — **PASS**)
2. Migration `20261205120000`
3. Migration `20261205123000`
4. DB Smoke Tests
5. Merge PR #144
6. Wait Vercel Production Deploy
7. Full productive Endabnahme

Kein alternativer Order nötig.

### Unambiguous GO/NO-GO

**GO** — Production-Preflight **PASS**.  
**Warten auf ausdrückliche Owner-Produktionfreigabe.** Bis dahin: kein Merge, keine Migration, kein Deploy.

---

## PRODUKTIONS-GO / NO-GO

### Verdict: **PRODUKTIONS-GO** (Freigabe-bereit; Preflight PASS)

Release 7.0.2 ist **technisch freigabefähig**. Pflichtchecks am E2E-Tip `b86e6f5` grün; Tip `ff0f90f` nur Docs danach.  
**Nicht ausgeführt** (bewusst, Hard Forbidden): kein Merge, keine Prod-Migration, kein Prod-Deploy, keine weiteren Daten-UPDATEs (Normannia nicht erneut).

Draft-PR **bleibt Draft**, bis der Owner ausdrücklich freigibt und die Deploy-Sequenz unten startet.

### Test-Ergebnis-Matrix

| Check | Ergebnis | Nachweis |
| --- | --- | --- |
| HEAD verifiziert | **PASS** | Tip = `ff0f90f00a6aa444a2ecdc16ecda70403f004dfc` (E2E-Gates @ `b86e6f5`; danach nur Docs) |
| Draft PR #144 | **PASS** | OPEN + `isDraft=true` |
| Type check / lint / build / Node CL | **PASS** @ E2E-tip | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47466190609 |
| Disposable PostgreSQL 17 (inkl. `club_public_identity`) | **PASS** @ E2E-tip | same run |
| Inbox SQL Integration | **PASS** @ E2E-tip | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47466190664 |
| Release 7.0 Browser-E2E (full) | **PASS** @ tip `b86e6f5` | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47466204175 |
| `test:release7-design` lokal | **PASS** (7/7) | Standard-SHA + 11× KSK Card-Mapping + 4:3 Contract |
| Vercel Preview | **Ready** | https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/qnrUGgzMMaZgCBxU9sWiLP6c8aTU · Preview https://vf-l-tournament-hub-git-fix-release-3cac5c-briefscan-s-projects.vercel.app (SSO) |
| Migration Security/Compat Review | **PASS** (read-only) | siehe unten; **nicht** auf Prod angewandt |
| Visuell alle 11 KSK (Desktop/Tablet/Mobile) | **PASS** | `screens/r702-ksk-all-11-*.png` + Mixed Cards/Detail |
| Standardbilder SHA unverändert | **PASS** | Design-Test + Bitgleichheit vs. Baseline |
| Prod DB Image-Assignments unverändert (Square) | **PASS** (read-only) | alle KSK-Turniere weiter `/ksk-uN.webp`; keine `*-card.webp` in DB |
| Sponsorenblock kompakt | **PASS** | Code + `screens/r702-sponsors-compact-*.png` / Detail-Heroes |
| Final Production-Preflight | **PASS** | Abschnitt oben; Backup + Rollback + Order bestätigt |

### Offene Risiken (nicht blockierend für GO)

| Risiko | Bewertung |
| --- | --- |
| Preview SSO – Live-Preview nicht vollautomatisch im Browser | Limitation; Deploy Ready + Fixture-/E2E-Nachweis |
| Vercel CLI / Runtime-Logs ohne Login | Limitation; Prod via GitHub Deployments + HTTP 200 verifiziert |
| `club_public_identity` noch **nicht** auf Prod | erwartet; Apply erst nach Freigabe |
| PITR disabled (Physical Backups vorhanden) | dokumentiert; letzter COMPLETED Backup 2026-12-04 04:01 UTC |
| Bestehend: U15-KSK-Turnier in Prod hat `image_url=/u15.webp` (nicht `/ksk-u15.webp`) | bewusst **keine** Prod-Image-Pfad-Änderung in 7.0.2 |
| Bestehend: „Firmenturnier“-Zeile zeigt `image_url=/ksk-u17.webp` | pre-existing; nicht Teil dieses Releases |
| U17-Artwork trägt Label „U16/U17“ | akzeptiert / dokumentiert |

### Deploy-Sequenz (NUR nach Owner-Freigabe — jetzt **nicht** ausführen)

1. Production-Preflight (**PASS**, dieser Lauf)
2. Prod-Migration `20261205120000_club_public_identity.sql`
3. Prod-Migration `20261205123000_club_application_canonical_name.sql`
4. DB Smoke Tests (`club_public_identity` vorhanden; Grants; Stichprobe)
5. Draft → Ready und PR #144 nach `main` **mergen**
6. Vercel Production Deploy abwarten
7. Full productive Endabnahme:
   - Startseite / `/turniere`: KSK-Cards 4:3 gefüllt, kein Letterbox, kein Crest
   - Detail-Hero KSK: gleiches Mapping/`object-cover`
   - U12 Roster/Live: Normannia kanonisch (`1.FC Normannia Gmünd`), kein „Kirchheim 3“
   - RPC `club_public_identity` liefert nur public-tournament Clubs
8. Bei Problemen: Rollback-Pfade (`ROLLBACK-create_club_applications.sql`, `APP-ROLLBACK-7-0-1.md`) — **kein** Normannia-Re-UPDATE.

### Explizit NICHT getan (dieser Lauf)

- Kein Merge nach `main`
- Keine produktive Migration (`migration list`: beide 7.0.2-Migrationen remote leer)
- Kein Production-Deploy
- Keine produktiven Datenänderungen / kein Normannia-Re-UPDATE
- Keine neuen Projekte / API-Keys / Credentials
- Release 7.1 nicht gestartet
- Kein Backup-Restore

---

## Änderung vs. vorherigem Ansatz

Vorher (Commits `7b8bc22`/`3f62842`): KSK-4:3-Card-Assets nur auf Startseite/Übersicht; Detail-Hero blieb Square + `object-contain` (dunkle Sidebars).  
Jetzt: **dieselbe** `*-card.webp`-Landschaft auf **allen drei** öffentlichen Surfaces — Startseite, Cards, Detail — mit `aspect-[4/3]`, `object-cover`, ohne Crest-Overlay. Square-Originale bleiben auf Disk/DB/Picker.

## Phasen

| Phase | Status | Nachweis |
| --- | --- | --- |
| 1 Normannia Datenkorrektur | DONE (Prod, 1 Zeile) | `DATA-CORRECTION-NORMANNIA.md` · Read-only Re-Check 2026-12-05: `club_name=1.FC Normannia Gmünd` |
| 2 RLS/`club_public_identity` | DONE (lokal/CI only) | Migration + PG17 suite PASS; Prod RPC noch abwesend |
| 3 Team Identity | DONE | club-identity + write-path + read-only audit |
| 4 Card/Detail Design | DONE | 4:3 + KSK Landscape auf Cards+Start+Detail |
| 5 Regression | DONE | Matrix oben |
| 6 Runtime Logs | LIMITATION | Vercel Login-Seite |
| 7 GitHub/Preview | Draft-PR + CI green | Preview SSO-geschützt |
| 8 Final Production Readiness | **PRODUKTIONS-GO** | Preflight PASS · wartet Freigabe |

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
- `src/components/tournaments/TournamentHero.tsx` — Detail-Hero (gleiches Mapping/`cover`/kein Crest)
- `src/components/sponsors/TournamentSponsorSection.tsx` — kompakterer Sponsorenblock
- E2E: `e2e/release-7-0-1-acceptance.spec.ts`, `e2e/release-7-design-polish.spec.ts`

- Mapping anhand Square-Identität — **keine** produktiven Image-Pfad-Updates.
- Alle drei Surfaces: `object-cover`, kein Letterbox, kein Extra-VfL-Crest auf KSK.
- Standardbilder unverändert (SHA-256-Regression); Standard-Detail bleibt 16:9 cover.
- Quell-PNGs `public/KSK U*.png` lokal, **nicht** committed.
- Square-KSK SHA-256 bitgleich zu Release 7.0.1 (`Release-7-0.1/KSK-CHECKSUMS.md`).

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

Alle 11 KSK Landscapes (final visual control):

- `screens/r702-ksk-all-11-desktop.png`
- `screens/r702-ksk-all-11-tablet.png`
- `screens/r702-ksk-all-11-mobile.png`
- Fixture: `screens/ksk-all-11-fixture.html`

Sponsoren kompakt:

- `screens/r702-sponsors-compact-desktop.png`
- `screens/r702-sponsors-compact-tablet.png`
- `screens/r702-sponsors-compact-mobile.png`

## Phase 2 – Security Proof

- Kein blanket `clubs` SELECT für anon
- RPC liefert nur `id/name/logo_url`, gated via `can_view_archived_tournament`
- `SECURITY DEFINER` + `search_path=public`
- `GRANT EXECUTE` nur anon+authenticated; `REVOKE ALL … FROM PUBLIC`
- PG17 disposable: anon RPC=1, direct clubs privilege denied; archived/orphan blocked; auth non-member = 1

## Migration Review (read-only, **nicht** auf Prod angewandt)

| Migration | Order | Security / Compat |
| --- | --- | --- |
| `20261205120000_club_public_identity.sql` | zuerst | Neu: schmale SECURITY DEFINER RPC; Spalten begrenzt; EXECUTE nur anon+authenticated; REVOKE PUBLIC; feste `search_path`. App: `loadClubIdentityMap` bevorzugt RPC. |
| `20261205123000_club_application_canonical_name.sql` | danach | Ersetzt `create_club_applications`; schreibt immer `clubs.name` bei gesetztem `club_id`. Grants nur authenticated. Keine Schema-DDL außer Function replace. |

Compat: Reihenfolge korrekt. Rollback: DROP RPC bzw. Function auf Vordefinition zurücksetzen — siehe `MIGRATION-ROLLBACK.md`.  
Prod-Check 2026-12-05: `to_regprocedure('club_public_identity(uuid[])')` = **NULL**; `create_club_applications` existiert (Vorversion). Beide 7.0.2-Migrationen in `supabase migration list` remote **leer**.

## Production State / Backup / Rollback (dokumentiert, nicht ausgeführt)

| Item | Stand |
| --- | --- |
| Production Code | `24123a9` (Release 7.0.1) · Vercel Production Deploy 2026-12-05T00:10:53Z · HTTP 200 |
| Production DB | Supabase `ogopebvpojuvheimzged` · `ACTIVE_HEALTHY` · PG17 |
| Prod Schema vs Branch | bis `20261203120000` remote; 7.0.2-Migrationen nur lokal |
| Normannia Phase 1 | bestätigt read-only (`club_name` korrekt) |
| Backup | letzter COMPLETED Physical Backup **2026-12-04T04:01:31.937Z** · id `2457532635` · WAL-G on · PITR off — **kein Restore** |
| Code-Rollback | `APP-ROLLBACK-7-0-1.md` → `24123a9` |
| Migration-Rollback | `DROP FUNCTION public.club_public_identity(uuid[]);` + Live-Dump `ROLLBACK-create_club_applications.sql` |
| Daten-Rollback Normannia | **nicht nötig / nicht rückgängig machen** |

## Phase 3 – Identity

- Unterschiedliche `club_id`s mergen nicht über Namens-Strings
- Write-Pfade setzen `applications.club_name` aus `clubs.name` wenn `club_id` gesetzt
- Inkonsistenzen: nur read-only dokumentiert (`INCONSISTENT-DATA-READONLY.md`)

## Phase 6 – Logs

Vercel Dashboard erfordert Login → Runtime-Logs in dieser Session **nicht** einsehbar. Limitation dokumentiert; kein Blocker für PRODUKTIONS-GO.

## Explizit wartend

**Owner-Produktionfreigabe** zum Start der Deploy-Sequenz  
(Preflight → Migration `120000` → Migration `123000` → DB-Smoke → Merge → Vercel → Endabnahme).  
Bis dahin Draft belassen. **Keine weiteren automatischen Prod-Schritte.**
