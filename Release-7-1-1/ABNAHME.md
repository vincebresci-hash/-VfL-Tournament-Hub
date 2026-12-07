# Release 7.1.1 – ABNAHME

## Verdict

**RELEASE 7.1.1 – TECHNISCHER NO-GO – OFFENE ABNAHMEBLOCKER**

Draft PR #150 bleibt Draft. **Kein** Merge · **keine** Prod-Freigabe · **STOP** · **kein** Start 7.1.2.

## Technischer Stand (vor Push)

| Gate | Status |
|---|---|
| Teilnehmer-P0 Load | **Owner PASS** |
| U13 PDF Root Cause | **nachgewiesen** (`PDF-ROOT-CAUSE-U13.md`) |
| Admin-Fidelity U13=3 / U8=2 / U15=2 | **PASS** |
| PDF-Matrix 9 Referenzfälle | **PASS** |
| Endrunden-Feldauswahl + Konfliktchecks | **PASS** (14 Unit-Tests) |
| TypeScript | **PASS** |
| U13 Korrekturvorschlag | vorbereitet, **nicht** ausgeführt |
| CI am neuen Exact HEAD | **NOT RUN** bis nach Push |
| Owner-Reexport U8/U13/U15 | **offen** (Preview-Redeploy) |
| Mobile Android | **offen** |
| Migration Speichern | **BLOCKED** |

## Owner-Links (SSO; vollständige URLs)

Base (bis Redeploy): `https://vf-l-tournament-32djy9yc5-briefscan-s-projects.vercel.app`

1. U15 Live: https://vf-l-tournament-32djy9yc5-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d
2. U15 PDF: https://vf-l-tournament-32djy9yc5-briefscan-s-projects.vercel.app/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan/pdf — Soll **2** Seiten
3. U8 PDF: https://vf-l-tournament-32djy9yc5-briefscan-s-projects.vercel.app/admin/turniere/64711cf5-f026-43a5-bd8c-d4b9cbe88e8d/spielplan/pdf — Soll **2** Seiten
4. U13 PDF: **BLOCKED** — Turnier-ID nachreichen — Soll **3** Seiten
5. Teilnehmerfeld: https://vf-l-tournament-32djy9yc5-briefscan-s-projects.vercel.app/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d?bereich=teilnehmer
6. Spielplan: https://vf-l-tournament-32djy9yc5-briefscan-s-projects.vercel.app/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan

Nach Push: neue Immutable Preview-URL in `STATUS.md` nachziehen.

## Offene Blocker vor TECHNISCHER GO

1. Owner-Reexport Admin-PDF U8 / U13 / U15 auf dem neuen Tip
2. U13-Turnier-ID + Match-IDs für Korrekturvorschlag
3. Migrationsfreigabe (nicht shared-Prod-DB)
4. Mobile-Owner Android
5. Preflight Backup-Zeitpunkt
6. CI grün am Exact HEAD

## Constraints

No merge, no prod, no prod migration, no restore, no schedule regen, no auto field/time fix, no 7.1.2+, no premature GO.
