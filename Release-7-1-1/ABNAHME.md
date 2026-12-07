# Release 7.1.1 – ABNAHME

## Verdict

**TECHNISCHER GO: NEIN** (nicht ausgesprochen)  
**CI Exact HEAD `77fbde2`: GRÜN**  
**Mobile-Owner-Abnahme: FAIL / offen** (Android auf neuem Tip)  
**PDF U15 Owner-Gate: PASS** (unverändert, Tip enthält Pagination)  
**PDF U8: TECHNISCH PASS** (Matrix + Admin-Fidelity = 2 Seiten) — Owner-Reexport auf neuem Tip ausstehend  
**Mannschaftsnamen / explizites Bambini: CODE+CI PASS** — Preview-Schreiben **BLOCKED** ohne DB-Migration  

Draft PR #150 bleibt Draft. **Kein** Merge · **keine** Prod-Freigabe · **STOP** · **kein** Start 7.1.2.

## Exact HEAD / Preview

| Feld | Wert |
|------|------|
| Exact HEAD | `77fbde29749e9fd70edf9dc4f59d5c73e5eb626a` |
| Deployment-ID | `FBVKG61n3y8GYQGWgebagBs2PAdH` |
| Immutable Preview | https://vf-l-tournament-pl9sh191p-briefscan-s-projects.vercel.app |
| Branch-Alias (SSO) | https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app |
| Automatisierte Preview-Prüfung | **BLOCKED** (Vercel Authentication / 302) |

## Was im Tip enthalten ist

- Mobile P0 (`2ca12ea`) erhalten
- PDF-Paginierung U15/U8 2 Seiten (`6b03475`) erhalten
- Zentrale Mannschaftsnamen-Bearbeitung (Teilnehmerfeld + Spielplan-Schnellbearbeitung)
- Expliziter Turniermodus Bambini / Kinderfestival + serverseitige Ergebnisablehnung
- Live hideScores über gemeinsame `tournamentScoringEnabled`-Auflösung

## Owner: Tip Preview prüfen (SSO)

1. **U15-Live (Smartphone):**  
   https://vf-l-tournament-pl9sh191p-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d
2. **U15-PDF:**  
   https://vf-l-tournament-pl9sh191p-briefscan-s-projects.vercel.app/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan/pdf  
   Soll: exakt **2** Seiten
3. **U8-PDF:**  
   https://vf-l-tournament-pl9sh191p-briefscan-s-projects.vercel.app/admin/turniere/64711cf5-f026-43a5-bd8c-d4b9cbe88e8d/spielplan/pdf  
   Soll: exakt **2** Seiten
4. **Teilnehmerfeld – Teamname bearbeiten:**  
   https://vf-l-tournament-pl9sh191p-briefscan-s-projects.vercel.app/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d?bereich=teilnehmer  
   Hinweis: Speichern erst nach Preview-DB-Migration
5. **Admin-Spielplan – Schnellbearbeitung:**  
   https://vf-l-tournament-pl9sh191p-briefscan-s-projects.vercel.app/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan
6. **Bambini-Auswahl (Spielplan-Konfiguration):**  
   https://vf-l-tournament-pl9sh191p-briefscan-s-projects.vercel.app/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan  
   bzw. neues Turnier: `/admin/turniere/neu` — Speichern `bambini` erst nach Migration
7. **Bambini-Live:** nach Migration + Bambini-Turnier-ID
8. **Bambini-PDF:** `/admin/turniere/<bambini-id>/spielplan/pdf` nach Punkt 7

## Blocker vor TECHNISCHER GO

1. Preview-/Staging-Migrationen freigeben und anwenden (nicht Prod).
2. Owner-Android-Mobile auf Tip-Preview.
3. Owner-Reexport U8/U15 PDF auf Tip.
4. End-to-End Speichern/Anzeigen Mannschaftsname + Bambini-Modus auf Preview nach Migration.
5. Bambini Live/PDF mit konkreter Turnier-ID nachweisen.

## Constraints

No merge, no prod, no prod migration, no 7.1.2/7.2/7.3, no premature GO.
