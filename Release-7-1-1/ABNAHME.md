# Release 7.1.1 – ABNAHME

## Verdict

**RELEASE 7.1.1 – TECHNISCHER NO-GO – OFFENE ABNAHMEBLOCKER**

Draft PR #150 bleibt Draft. **Kein** Merge · **keine** Prod-Freigabe · **STOP** · **kein** Start 7.1.2.

## Exact HEAD / Preview

| Feld | Wert |
|------|------|
| Exact HEAD | `33947860040bcd10331983745dffc5dc741d74e6` |
| Feature-Commit (P0 Load) | `7ab0297486779e17d343e8cea37791f1af026557` |
| Vercel Deployment | `DFYtqZ552Hdm7K83ajQTUh4W51BS` |
| Immutable Preview | https://vf-l-tournament-32djy9yc5-briefscan-s-projects.vercel.app |
| Branch-Alias (SSO) | https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app |
| Automatisierte Preview-Prüfung | **BLOCKED** (Vercel Authentication) |

## Technischer Stand

| Gate | Status |
|---|---|
| Teilnehmer-P0 Load | **Owner PASS** (Fallback-Reads; Speichern migrationsabhängig) |
| PDF-Matrix U8=2 / U15=2 / U13=3 | **PASS** |
| PG17 Competition (90 Migrationen) | **PASS** |
| Type/Lint/Build/CL + Inbox + PG17 + e2e + Vercel | **PASS** am Exact HEAD |
| Mannschaftsnamen Speichern in Preview | **BLOCKED** (Migration ausstehend) |
| Bambini Speichern in Preview | **BLOCKED** (Migration ausstehend) |
| U13 Endrundenzeiten gespeichert | **BLOCKED** (Turnier-ID / SSO-Lesung) |
| Mobile-Owner Android | **offen** |
| Owner PDF-Reexport U8/U13/U15 | **offen** |

## Owner-Links (SSO; vollständige URLs)

Base: `https://vf-l-tournament-32djy9yc5-briefscan-s-projects.vercel.app`

1. U15 Live: https://vf-l-tournament-32djy9yc5-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d
2. U15 PDF: https://vf-l-tournament-32djy9yc5-briefscan-s-projects.vercel.app/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan/pdf — Soll **2** Seiten
3. U8 PDF: https://vf-l-tournament-32djy9yc5-briefscan-s-projects.vercel.app/admin/turniere/64711cf5-f026-43a5-bd8c-d4b9cbe88e8d/spielplan/pdf — Soll **2** Seiten
4. U13 PDF: **BLOCKED** — bitte Turnier-ID / Admin-URL nachreichen — Soll **3** Seiten
5. Teilnehmerfeld: https://vf-l-tournament-32djy9yc5-briefscan-s-projects.vercel.app/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d?bereich=teilnehmer
6. Spielplan Schnellbearbeitung: https://vf-l-tournament-32djy9yc5-briefscan-s-projects.vercel.app/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan
7. Bambini-Auswahl: https://vf-l-tournament-32djy9yc5-briefscan-s-projects.vercel.app/admin/turniere/neu — Speichern `bambini` erst nach Migration
8. Bambini-Live: **BLOCKED** bis Migration + Turnier-ID
9. Bambini-PDF: **BLOCKED** bis Punkt 8

## Offene Blocker vor TECHNISCHER GO

1. Owner-Reexport Admin-PDF U8 / U13 / U15 auf diesem Tip
2. U13-Turnier-ID + lesender Abgleich HF/Finale/Platz-3-Zeiten (keine automatische Korrektur)
3. Owner-Freigabe Migrationen auf isolierter/Preview-DB (nicht Prod, falls shared = Prod → keine Testmigration)
4. Mannschaftsnamen-Speichern + Bambini E2E nach Migration
5. Mobile-Owner-Abnahme auf echtem Android
6. Backup-/Rollback-Zeitpunkt Owner-bestätigt (Preflight)

## Constraints

No merge, no prod, no prod migration, no restore, no schedule regen, no 7.1.2+, no premature GO.
