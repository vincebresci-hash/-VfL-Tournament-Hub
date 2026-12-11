# Release 7.1.1 Hotfix – PDF-Architektur

## Ziel

Vier **gleichwertige** Wettbewerbsmodus-Strategien, gemeinsame Designkomponenten, dynamische Seitenplanung — ohne Altersklassen- oder Turnier-ID-Hardcodierung.

## Pipeline

```
Admin-Daten / Draft-Preview
  → zentrale Wettbewerbsmodus-Auflösung (competition_format + Legacy-Heuristik nur für Bambini)
  → resolvePdfLayout (Modusstrategie)
  → planPdfPagination (Dichte, Seitenumbrüche, Soll-Band)
  → SchedulePdfDocument (gemeinsame Komponenten + Print-CSS)
  → window.print() / Admin-Fidelity
```

## Layoutstrategien

| Produktmodus | PdfLayout | Orientierung | Inhalt |
|---|---|---|---|
| Bambini / Kinderfestival | `bambini` | Hoch | Spielplan ohne Wertung/Tabellen/KO |
| Jeder gegen jeden | `round-robin` | Hoch | Ligaphase + Gesamttabelle |
| Gruppenphase + KO | `groups` | Quer | Gruppenspiele + Gruppentabellen + Endrunde + Baum |
| Champions League | `cl-single` / `cl-multi` | Hoch / Quer | Liga + Gesamttabelle + Quali + Endrunde + Baum |

`cl-single` vs `cl-multi` ist eine **Untervariante** derselben CL-Strategie (Feldanzahl), kein fünfter Produktmodus.

## Seitenplanung (Auszug)

- **Bambini:** 1 Seite kompakt; bei großem Umfang bis 2.
- **Round-robin:** Tabelle wandert bei großem Ligavolumen auf die Folgeseite.
- **Groups+KO:** Seite 1 Spielplan, Seite 2 Tabellen + Endrunde (U8-Referenz 2 Seiten).
- **CL kompakt (≤10 Teams, ≤20 Liga):** Pack Primary + Secondary am KO.
- **CL Overflow (z. B. U15 11/22):** Secondary öffnet bei **Standings**, damit Gesamttabelle nicht allein steht (Owner-FAIL-Fix).
- **CL Top16 groß (U13):** Primary Liga, Secondary Tabelle+Endrunde, Tertiary Baum+Partner — exakt 3 Seiten.

## Wiederverwendung

Eine React-Dokument-Shell (`SchedulePdfDocument`), ein Planner (`pdf-layout.ts`), gemeinsame Header/QR/Sponsoren/Tabellen/KO-Komponenten. Keine vier kompletten PDF-Stacks.
