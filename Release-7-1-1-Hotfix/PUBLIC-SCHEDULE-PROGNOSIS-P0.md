# P0 – Öffentlicher Spielplan: Prognosezeiten / Sortierung

Stand: 2026-12-09 · Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes` · PR #151  
**Datenpolitik:** keine gespeicherten Spielzeiten, Paarungen oder Turnierdaten verändert.

## Ursache

`buildTimePredictionModel` klemmte geplante Anstoßzeiten ungeplanter (`scheduled`) Spiele stets gegen `nowMs`. Sobald `scheduled_at < now` (häufig bei vorab angelegten KO-Slots), wurde `predictedKickoff ≈ now` und die Live-UI zeigte **„Prognose“** mit Systemzeit – auch vor Turnierbeginn. Ligaspielzeiten in der Zukunft blieben ohne Overlay → sichtbarer Widerspruch Liga 17:xx vs. KO Prognose ~15:xx.

## Fix (Display + Engine, keine DB-Writes)

1. **`time-predictions.ts`:** `nowMs` nur noch als Kandidat, wenn das Spielfeld bereits Knock-on aus live/completed hat (`freeAtMs`). Wall-Clock allein erzeugt keine Verzögerung.
2. **`LivePageView.tsx`:** Prognose-Overlay und Fortschritts-Prognose erst nach `liveCount > 0 || completedCount > 0`; sonst geplante Zeiten und `predictedKickoffAt` display-seitig geleert.
3. **`match-center.ts` / `LiveSchedulePanel`:** bei gleicher/fehlender Zeit Gruppe/Liga vor KO sortieren.

## Tests

- `time-predictions-checks` – Pre-Start Liga/KO ohne Delay; Knock-on nach completed weiterhin Clamp
- `match-center-checks` – Phase-Tiebreak
- `release-7-1-1-checks` – `allowForecastOverlay`-Gate

## Regression-Fokus (systemweit, nicht-mutierend)

Zukünftige / laufende / abgeschlossene Turniere · alle vier Modi · Mehrfeld · Vormittag/Nachmittag · Verzögerung/Verlängerung · Mobile/Desktop · Admin/Public/Helfer/PDF-Konsistenz der **geplanten** Zeiten (Prognose nur bei echter Abweichung).

## Freigabe

Kein Merge · kein Prod-Deploy · keine Migration · Owner-Browser-Abnahme ausstehend.
