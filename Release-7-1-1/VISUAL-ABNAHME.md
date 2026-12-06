# Release 7.1.1 – VISUAL-ABNAHME

## Status: OWNER VISUAL REQUIRED

Agent hat Implementierung + Unit-Contracts geliefert. **Visuelle Multi-Viewport-Abnahme (320–1920 + Landscape, Chromium/WebKit) ist Owner-Freigabe**, weil Preview ≈ Prod-DB und keine mutierenden Live-Zustände erzeugt werden dürfen.

## Checkliste (Owner / Preview)

### Viewports
- [ ] 320 / 360 / 375 / 390 / 414 / 430
- [ ] 768 / 1024 / 1440 / 1920
- [ ] Landscape phone/tablet
- [ ] Kein horizontaler Page-Scroll
- [ ] Sticky Nav deckt Inhalte nicht ab (`scroll-mt`)
- [ ] Touch-Targets ≥44px

### Live-Zustände (nur vorhandene/read-only Daten)
- [ ] LIVE ticking MM:SS + Progress-Bar
- [ ] PAUSE eingefroren
- [ ] Letzte Minute Warnung ohne Blinken
- [ ] Overtime `00:00` + „Spielende ausstehend“
- [ ] Beendet: Score, keine Uhr
- [ ] Multi-Feld unabhängige Restzeiten
- [ ] Bambini: Uhr/Status OK, keine Scores/Tabellen/KO
- [ ] Goal-Highlight nur bei echtem Live-Score-Wechsel
- [ ] Next: geplant vs. Prognose unterscheidbar
- [ ] Fortschritt segmentiert + % 
- [ ] Sponsoren: Main größer, Partner sichtbar

### Agent capture this run
**NOT RUN** – keine Screenshot-Matrix erzeugt (kein mutierendes Fixture-Setup; Owner-Preview empfohlen).
