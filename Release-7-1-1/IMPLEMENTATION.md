# Release 7.1.1 – IMPLEMENTATION

## Ziel
Öffentliche Live-Erfahrung polieren: dieselbe Spieluhr wie Admin/Helper, reichhaltiger Fortschritt, Sponsoren-/PDF-Hierarchie, Mobile-First – ohne Parallel-Statusuhren und ohne Prod-Mutation.

## Nachbesserung FINAL (dieser Lauf)

### A/B – PDF-Paginator (CRITICAL)
**Root cause:** `preferKnockoutOnNewPage` / `pdf-force-knockout-page` erzwang `break-before: page` auf der KO-Sektion, während der CL-Qualifikationshinweis am Ende der Tabelle blieb. Bei U15 (22 Liga + Tabelle füllen Seite 1) landete der Hinweis allein auf Seite 2 → Seite 3 = KO. Nicht akzeptabel.

**Fix (allgemein, kein U15-Hardcode):**
- Neu: `planPdfPagination()` in `src/lib/schedule/pdf-layout.ts` (height/content-basiert)
- Qualifikationshinweis wandert mit der KO-Sektion, wenn ein forced page-break ihn sonst verwaisen würde (`attachQualificationHintToKnockout`)
- Hint sonst mit Tabelle in `pdf-standings-with-hint` (break-inside: avoid)
- Partner-Block bleibt bei KO (`break-before: avoid`)
- Density-Klassen statt blanket font-shrink; Tabellen-`thead` repeat; Score-Boxen & Kontrast erhalten/verbessert
- PDF Main-Sponsor ~+46% (245×94), Partner ~+57%/63% (185×62)
- Real generator matrix: `npm run test:pdf-matrix-711` → Chromium `page.pdf` + pdf.js page render + anti-orphan asserts

### C – Live Header Main Sponsor ~380×125
- Komponente: `MainSponsor` in `TournamentSponsorSection.tsx`, genutzt in `LivePageView` mit `compact`
- Desktop-Ziel: `max-w-[380px]`, gemessene DOM-Karte **376×119** (Width 340–380, Height 110–130)
- Label „PRÄSENTIERT VON“, weißes Card, Logo füllt Karte, oberhalb Partner, kein KSK-Hardcode

### D – Mobile Viewports
- Capture-Skript: `npm run test:viewports-711` (320–1920 + Landscape)
- 0 horizontal overflows auf Index/Live/Turniere (Prod read-only) + Sponsor-Fixture

## Umgesetzt (gesamt 7.1.1)

### B – Public Live Match Clock
- `LiveMatchClock.tsx` – isolierter Client-Tick, `computeMatchCountdown` / `serverClockOffsetMs`
- Public Overtime: `00:00` + „Spielende ausstehend“ (kein Auto-Finish)

### C – Live Display Polish
- `LiveScoreFlash.tsx` – 800ms Highlight, `prefers-reduced-motion`

### D – Tournament Progress
- Segmentierte Bar + Kategorien `live` / `paused` / `pending` / `completed`

### E/F/G – Sponsoren Live + PDF + Mobile
- siehe Nachbesserung FINAL oben

### H – Realtime/Perf/Security
- Keine neuen Subscriptions; keine Migration; keine RLS-Änderung

## Nicht angefasst (Absicht)
Schedule-Regen, Ergebnisse, Teilnehmer, Sponsor-Assignments, Logos, Prod-Migration, Normannia, 7.2/7.3
