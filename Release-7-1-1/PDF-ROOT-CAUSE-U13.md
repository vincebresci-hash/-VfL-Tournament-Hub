# U13 PDF – Ursache Matrix 3 vs Owner 5 Seiten

## Vergleich

| Quelle | Seiten | Seite 2 | Seite 3 | Seite 4/5 |
|---|---:|---|---|---|
| Matrix `cl-18-3-x5-top16` (vorher) | 3 | Tabelle+Endrunde | Bracket+Partner | — |
| Owner-Admin-Export (Downloads) | **5 FAIL** | nur Gesamttabelle | nur Endrunde | Bracket+Partner-Überschrift / nur Logos |
| Admin-Fidelity U13 (nach Fix) | **3 PASS** | Tabelle+Endrunde | Bracket+Partner | — |

Artefakt Owner: `artifacts/owner-exports/owner-u13-admin-export-5pages-FAIL.pdf`  
Artefakt Fix: `artifacts/admin-fidelity/u13-admin-fidelity.pdf`

## Root cause (nachgewiesen)

1. **Tertiary-Plan war aktiv**, aber **Pack-Dichte unzureichend** für den echten Admin-Pfad:
   - lange Court-Namen in der Timeline
   - große Ergebnisfelder (26×18) in der Endrunde
   - vollständiger Mehrspalten-KO-Baum statt Matrix-Karten
2. `break-inside: avoid` auf Gesamttabelle + Hint ließ Seite 2 mit ~40 % Inhalt und massiver Leerfläche enden; Endrunde rutschte auf Seite 3.
3. Partnerzeile brach vom Bracket weg → isolierte Sponsorenseite 5.
4. Die vereinfachte Matrix-Fixture unterschätzte Tabellen-/Bracket-Höhe → falsch grün.

## Fix (formatübergreifend, Bandbreite large CL Top16)

- Dichteres `pdf-tertiary-bracket` + `pdf-pack-secondary-page` (Standings+Endrunde).
- Standings-Keep-together für Tertiary gelockert (`break-inside: auto`), damit Endrunde mitkommt.
- Partnerblock `break-inside: avoid` innerhalb des Bracket-Blocks.
- Admin-Fidelity-Skript mit Owner-ähnlichen Inhalten als Regressionstor.

## Weitere Owner-Exporte (gleicher Download-Stand)

| Turnier | Seiten | Soll |
|---|---:|---:|
| U8 nachmittags | 3 | 2 |
| U15 (Test-Hub-PDF) | 3 | 2 |

U8/U15 erneut nach Redeploy Owner-reexporten; U15-Referenz zuvor Owner-PASS 2 Seiten bleibt Ziel.
