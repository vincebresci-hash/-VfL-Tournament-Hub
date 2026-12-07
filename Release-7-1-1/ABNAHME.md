# Release 7.1.1 – ABNAHME

## Verdict

**RELEASE 7.1.1 – TECHNISCHER NO-GO – OFFENE ABNAHMEBLOCKER**

Draft PR #150 bleibt Draft. **Kein** Merge · **keine** Prod-Freigabe · **STOP** · **kein** Start 7.1.2.

## Exact HEAD / Preview

| Feld | Wert |
|------|------|
| Exact HEAD | `d0ca75b0f68e529275ed08f33802a5e5288407db` |
| Vercel Deployment | `3a9iE5rviiZnCND4oBwwxZ6mbAjc` |
| Immutable Preview | https://vf-l-tournament-nbfbjwqyc-briefscan-s-projects.vercel.app |
| Branch-Alias (SSO) | https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app |
| CI am Exact HEAD | **PASS** (E2E nach Re-Run) |

## Technischer Stand

| Gate | Status |
|---|---|
| Teilnehmer-P0 Load | **Owner PASS** |
| U13 PDF Root Cause | **nachgewiesen** |
| Admin-Fidelity U13=3 / U8=2 / U15=2 | **PASS** |
| PDF-Matrix | **PASS** |
| Endrunden-Feldauswahl + Konflikte | **PASS** |
| Type/Lint/Build/CL/PG17/Inbox/E2E | **PASS** |
| Owner-Reexport U8/U13/U15 | **offen** |
| U13 Korrektur (Daten) | **BLOCKED** (Freigabe + IDs) |
| Mobile Android | **offen** |
| Migration Speichern | **BLOCKED** |

## Owner-Links (vollständige URLs)

Base: `https://vf-l-tournament-nbfbjwqyc-briefscan-s-projects.vercel.app`

1. U15 Live: https://vf-l-tournament-nbfbjwqyc-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d
2. U15 PDF: https://vf-l-tournament-nbfbjwqyc-briefscan-s-projects.vercel.app/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan/pdf — Soll **2** Seiten
3. U8 PDF: https://vf-l-tournament-nbfbjwqyc-briefscan-s-projects.vercel.app/admin/turniere/64711cf5-f026-43a5-bd8c-d4b9cbe88e8d/spielplan/pdf — Soll **2** Seiten
4. U13 PDF: **BLOCKED** — Turnier-ID nachreichen — Soll **3** Seiten
5. Teilnehmerfeld: https://vf-l-tournament-nbfbjwqyc-briefscan-s-projects.vercel.app/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d?bereich=teilnehmer
6. Spielplan: https://vf-l-tournament-nbfbjwqyc-briefscan-s-projects.vercel.app/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan

## Offene Blocker vor TECHNISCHER GO

1. Owner-Reexport Admin-PDF U8 / U13 / U15 auf diesem Tip
2. U13-Turnier-ID + Match-IDs; Korrektur nur nach Freigabe
3. Migrationsfreigabe (nicht shared-Prod-DB)
4. Mobile-Owner Android
5. Preflight Backup-Zeitpunkt

## Constraints

No merge, no prod, no prod migration, no restore, no schedule regen, no auto field/time fix, no 7.1.2+, no premature GO.
