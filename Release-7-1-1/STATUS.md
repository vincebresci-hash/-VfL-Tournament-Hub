# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  

**TECHNISCHER GO:** **NEIN** — Owner-Reexport + Mobile + Migration-Freigabe offen.

## Erledigt (dieser Tip)

| Thema | Status |
|---|---|
| Teilnehmer-P0 Load (Schema-Fallback) | **Owner PASS** |
| U13 PDF Root Cause (Matrix 3 vs Owner 5) | **nachgewiesen** → `PDF-ROOT-CAUSE-U13.md` |
| Admin-Fidelity U13 (Owner-ähnliche Dichte) | **PASS 3 Seiten** |
| Admin-Fidelity U8 / U15 | **PASS 2 / 2** |
| PDF-Matrix (9 Referenzfälle) | **PASS** |
| Flexible Endrunden-Felder (≥2 parallel / 1 sequenziell) | implementiert + 14 KO-Tests PASS |
| Konfliktvalidierung `findKnockoutFieldConflicts` | serverseitig in `knockout-actions` |
| U13 Feld-Doppelbelegung (lesend) | dokumentiert → `U13-KORREKTURVORSCHLAG.md` (keine Auto-Korrektur) |
| TypeScript | **PASS** |

## Offene Blocker (kein TECHNISCHER GO)

1. Owner-Reexport Admin-PDF U8 / U13 / U15 nach diesem Tip (Preview-Redeploy)
2. U13-Turnier-ID + Match-IDs für Korrekturvorschlag (Owner nachreichen)
3. Mannschaftsnamen-/Bambini-Speichern erst nach Migrationsfreigabe
4. Mobile-Owner-Abnahme auf echtem Android
5. Produktions-Preflight Backup-Zeitpunkt Owner-bestätigt
6. CI am neuen Exact HEAD nach Push

## Preview / Links

Immutable Preview vom vorigen Tip bleibt bis Redeploy:  
https://vf-l-tournament-32djy9yc5-briefscan-s-projects.vercel.app  

Owner-Links: `ABNAHME.md`

## Grenzen

Kein Merge · kein Prod · kein Restore · keine Spielplan-Neugenerierung · keine produktiven Feld-/Zeitänderungen · kein 7.1.2 · keine vorzeitige GO-Meldung
