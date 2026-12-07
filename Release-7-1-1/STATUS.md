# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  
**Exact HEAD:** `77fbde29749e9fd70edf9dc4f59d5c73e5eb626a`  
**Vercel Deployment-ID:** `FBVKG61n3y8GYQGWgebagBs2PAdH`  
**Immutable Preview:** https://vf-l-tournament-pl9sh191p-briefscan-s-projects.vercel.app  
**Alias (SSO):** https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app  

**TECHNISCHER GO:** **NEIN** — siehe Blocker unten. Kein Merge · keine Prod · keine Prod-Migration · kein 7.1.2.

## CI (Exact HEAD `77fbde2`)

| Check | Result |
|-------|--------|
| Type check, lint, build and Node CL tests | PASS |
| Disposable PostgreSQL 17 contract tests | PASS |
| Local Supabase inbox SQL tests | PASS |
| Release 7.0 E2E (Playwright + unit chain) | PASS |
| Vercel Preview deploy | PASS |

## Feature-Stand

| Bereich | Stand |
|---------|--------|
| Mobile P0 (`2ca12ea`) | erhalten |
| PDF U15/U8 2 Seiten (`6b03475`) | erhalten; lokale Matrix PASS |
| Mannschaftsnamen-Bearbeitung | Code + Tests + CI grün; **Preview-Speichern BLOCKED ohne DB-Migration** |
| Expliziter Bambini-Modus | Code + Guards + CI grün; **Speichern `competition_format=bambini` BLOCKED ohne DB-Migration** |
| Live hideScores | `tournamentScoringEnabled` inkl. explizitem Format |

## Migrationen (Datei only)

- `supabase/migrations/20261207120000_release_7_1_1_participant_display_name.sql`
- `supabase/migrations/20261207121000_release_7_1_1_bambini_competition_format.sql`

**Keine Produktionsmigration.** Preview-/Staging-DB-Anwendung nur nach Owner-Freigabe für nicht-produktive Umgebung.

## Blocker (kein TECHNISCHER GO)

1. **Preview-DB-Migrationen nicht angewendet** → Speichern Anzeigename / Bambini-Format auf Preview nicht nachweisbar.
2. **Vercel Authentication** → automatisierte Preview-Prüfung der Live-/Admin-Routen **BLOCKED** (302 SSO); Owner-SSO erforderlich.
3. **Mobile-Owner-Abnahme** weiterhin offen (Android auf neuem Tip).
4. **Bambini Live/PDF Owner-IDs** – kein festes Preview-Bambini-Turnier gepinnt; Auswahl/Neuanlage nach Migration nötig.
5. Vollständige visuelle Phase-L–N-Nachweise auf dem Tip-Preview ausstehend (Auth + Migration).

## Owner-Preview-Links (SSO)

Base: `https://vf-l-tournament-pl9sh191p-briefscan-s-projects.vercel.app`

1. U15-Live (Smartphone): `/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d`
2. U15-PDF: `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan/pdf`
3. U8-PDF: `/admin/turniere/64711cf5-f026-43a5-bd8c-d4b9cbe88e8d/spielplan/pdf`
4. Teilnehmerfeld (Namen): `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d?bereich=teilnehmer`
5. Admin-Spielplan (Schnellbearbeitung): `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan`
6. Turnierkonfiguration / Modus (Bambini-Auswahl): `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan` bzw. `/admin/turniere/neu`
7. Bambini-Live: nach Migration + Turnier mit `competition_format=bambini` (oder Legacy-Altersklasse Bambini)
8. Bambini-PDF: `/admin/turniere/<bambini-id>/spielplan/pdf` nach Punkt 7

## Architektur

`Release-7-1-1/ARCHITECTURE-TEAM-NAME-BAMBINI.md`

## STOP

Owner-Abnahme abwarten. Keine vorzeitige GO-Meldung.
