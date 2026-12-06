# Release 7.1.1 – IMPLEMENTATION

## Ziel
Öffentliche Live-Erfahrung polieren: dieselbe Spieluhr wie Admin/Helper, reichhaltiger Fortschritt, Sponsoren-/PDF-Hierarchie, Mobile-First – ohne Parallel-Statusuhren und ohne Prod-Mutation.

## Umgesetzt

### B – Public Live Match Clock
- Neu: `src/components/live/LiveMatchClock.tsx` – isolierter Client-Tick, nutzt `computeMatchCountdown` / `serverClockOffsetMs`
- Public Overtime: `00:00` + „Spielende ausstehend“ (kein Auto-Finish)
- Pause friert Restzeit; letzte Minute dezente Warnfarbe (kein Blinken)
- Progress-Bar pro Live-Karte; Multi-Feld = eine Uhr je Karte
- `LiveMatchCard` + `LiveSchedulePanel` + `LivePageView` erhalten `serverNowIso`

### C – Live Display Polish
- Neu: `LiveScoreFlash.tsx` – 800ms Highlight nur bei echtem Score-Wechsel (gleiche Match-ID), `prefers-reduced-motion`
- Nächste Spiele: geplant vs. Prognose via Display-Overlay aus `buildTimePredictionModel` (kein Write)

### D – Tournament Progress
- `tournament-progress.ts`: `live` / `paused` / `pending` / `completed`, Summe = `total`
- Segmentierte Bar (grün / gelb / amber) + optionale Ende-Prognose/Verzug

### E – Live Sponsors
- Main-Sponsor ~50–70% größer, Label „Präsentiert von“, Partner-Grid bleibt sichtbar (kein KSK-Hardcode)

### F – PDF Polish
- Club-Logo ~+45% (82px / print 62px), Partner ~+60% (118×38), Score-Boxen vergrößert
- Final-vor-P3 in Draft-Generator unverändert dokumentiert/geprüft

### G – Mobile
- Sticky Nav: `min-h-11`, safe-area, Scrollbar-Hide; Sections `scroll-mt-24`
- Filter-Selects ≥44px

### H – Realtime/Perf/Security
- Keine neuen Subscriptions; Uhr tickt nur in `LiveMatchClock`
- `LiveAutoRefresh` unverändert; keine Migration; keine RLS-Änderung

### J – Tests
- `npm run test:release7-1-1` + in `test:release7-1-all` und CI-Workflows verdrahtet

## Nicht angefasst (Absicht)
Schedule-Regen, Ergebnisse, Teilnehmer, Sponsor-Assignments, Logos, Prod-Migration, Normannia, 7.2/7.3
