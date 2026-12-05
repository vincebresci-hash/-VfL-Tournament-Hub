# PRODUCTION-RELEASE 7.0.2

**Status:** GO bestätigt in Produktion  
**Datum (UTC):** 2026-12-05  
**Owner-Freigabe:** explizit erteilt (Production Release 7.0.2)

## Identifiers

| Item | Wert |
| --- | --- |
| Feature tip (vor Merge) | `ebed9123c912adc8c46d1406b3e1132e730edb8c` |
| Merge commit (`main`) | `c808a6bd1f679874f3d0ed623ab6a68ae83e87dd` |
| PR | [#144](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/144) (squash **nicht**; Merge-Commit, Repo-Konvention) |
| Branch | `fix/release-7-0-2-team-identity-visual-consistency` |
| Prod App | https://vf-l-tournament-hub.vercel.app |
| Prod Supabase | `ogopebvpojuvheimzged` |
| GitHub Production Deployment ID | `8302686651` |
| Deploy SHA | `c808a6bd1f67` (= Merge `c808a6b`) |
| Deploy state | `success` (2026-12-05T02:40:38Z) |
| Vercel status URL | https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/BAwjVzg1AaUwz1ZjnVZHy9GQnzue |

## Preflight (vor Apply)

| Check | Ergebnis |
| --- | --- |
| Tip CI @ `ebed912` | PASS (CL Tests, PG17, Inbox SQL, Vercel Preview) |
| Final Production-Preflight | PASS (`ABNAHME.md`) |
| Physical Backup | COMPLETED **2026-12-04T04:01:31.937Z** · id `2457532635` · WAL-G on · PITR off |
| Rollback SQL `create_club_applications` | vorhanden · Live-Dump **2026-12-05 02:29:17 UTC** |
| App-Rollback Notes | `APP-ROLLBACK-7-0-1.md` → `24123a9` |
| Local storage backup folder | `%LOCALAPPDATA%\VFL-release-7-backup\` vorhanden |

## Migrations (produktiv)

Reihenfolge eingehalten: **DB zuerst**, dann Merge/App.

| # | Migration | Remote Status | Apply |
| --- | --- | --- | --- |
| 1 | `20261205120000_club_public_identity.sql` | applied | `npx supabase db push --remote --yes` |
| 2 | `20261205123000_club_application_canonical_name.sql` | applied | same push (nur diese zwei pending) |

- Apply-Fenster (UTC): **~2026-12-05 02:38** (CLI push completed vor Merge 02:38:40Z)
- Dry-run bestätigt ausschließlich diese zwei Dateien
- `schema_migrations`: `club_public_identity` + `club_application_canonical_name` remote vorhanden
- **Kein** Restore, **keine** weiteren Migrationen, **kein** Normannia-Re-UPDATE, **keine** Schedule-Regeneration

## DB Smoke (Prod)

| Test | Ergebnis |
| --- | --- |
| `club_public_identity` existiert (SECURITY DEFINER, `search_path=public`) | PASS |
| Grants: anon+authenticated EXECUTE auf RPC; anon **ohne** EXECUTE auf `create_club_applications`; authenticated EXECUTE auf Create-RPC | PASS |
| Anon `SET ROLE` → RPC liefert `1.FC Normannia Gmünd` für Club `2dee3016-…` | PASS |
| Anon direkter `clubs` Zugriff | PASS (denied; `has_table_privilege(anon, clubs, SELECT)=false`) |
| RLS Policies auf `clubs` unverändert (`clubs_select_own_or_admin` etc.) | PASS |
| `create_club_applications` schreibt kanonischen `clubs.name` (`v_club_name`) | PASS |

## App Deploy / HTTP

| Route | HTTP |
| --- | --- |
| `/` | 200 |
| `/turniere` | 200 |
| `/turniere/u12-kreissparkassen-next-generation-cup` | 200 |
| `/turniere/u14-kreissparkassen-next-generation-cup` | 200 |
| `/turniere/…u14…?tab=spielplan` / `?tab=ko-runde` | 200 |
| `/live/a6344690-…` (U12) | 200 |
| `/live/82971268-…` (U14) | 200 |
| `/live/…/qr` | 200 |
| `/admin` (Login) | 200 |
| `/fuer-vereine` | 200 |

Deploy-SHA stimmt mit `main` Merge `c808a6b` überein.

## Produktive Endabnahme-Matrix

| Bereich | Ergebnis | Hinweise |
| --- | --- | --- |
| Startseite | PASS | Brand, Nav, aktuelle Turniere, Partner |
| Turnierübersicht | PASS | KSK-Cards nutzen `ksk-uN-card.webp` (Landscape) |
| U12 Detail | PASS | Hero Landscape + Sponsoren; Ligatabelle zeigt **1.FC Normannia Gmünd**; **kein** „Kirchheim 3“ |
| U14 Detail / Spielplan / Endrunde | PASS | DB: **30** Matches (22 group + **8 knockout**); Tabs HTTP 200; **keine** Regeneration |
| Live U12 | PASS | Normannia kanonisch; VfL Kirchheim 1/2 korrekt; Sponsoren; QR-Bereich |
| Live U14 | PASS | HTTP 200 |
| QR | PASS | Mobile+Desktop; PNG/SVG/A4/A3 Downloads sichtbar |
| Admin | PASS | Admin-Login erreichbar (Session-geschützte Workflows nicht eingeloggt geprüft) |
| Bewerbungs-Workflow (öffentlich) | PASS | `/fuer-vereine` 200; Create-RPC weiterhin authenticated-only |
| Desktop | PASS | Browser Endabnahme |
| Mobile (390×844) | PASS | Live QR mobil geprüft |
| DB Permissions / RLS Spot | PASS | siehe Smoke |

## Explizit nicht ausgeführt

- Normannia Datenkorrektur erneut
- U14 (oder andere) Schedule-Regeneration
- Neue Projekte / API-Keys / Credentials
- Database Restore
- **Release 7.1 nicht gestartet**

## Rollback-Referenzen (nicht ausgeführt)

| Art | Artefakt |
| --- | --- |
| Function Rollback | `Release-7-0.2/ROLLBACK-create_club_applications.sql` |
| RPC entfernen | `DROP FUNCTION IF EXISTS public.club_public_identity(uuid[]);` |
| Notes | `Release-7-0.2/MIGRATION-ROLLBACK.md` |
| App → 7.0.1 | `Release-7-0.2/APP-ROLLBACK-7-0-1.md` → SHA `24123a905285bc1b99e1d6cb7292e28cf3a588b6` / Deploy `8300723454` |
| Backup | Physical COMPLETED 2026-12-04T04:01:31.937Z id `2457532635` — **Restore nur nach Owner-Freigabe** |

## Verdict

**GO in Produktion bestätigt.**  
Release **7.0.2** produktiv: Migrationen applied, PR #144 gemerged, Vercel Production Deployment `8302686651` @ `c808a6b` success, Endabnahme ohne kritische Regression.
