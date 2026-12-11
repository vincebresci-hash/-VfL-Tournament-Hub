# U14 Spielreihenfolge – Ursachenanalyse & Regression

Stand: 2026-12-09 · Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes` · PR #151  
Turnier: **U14 – Kreissparkassen Next Generation Cup**  
ID: `82971268-89d3-4f5d-8542-b1c591aa89e3` · Slug: `u14-kreissparkassen-next-generation-cup`  
Format: `champions-league` · Datum: **2026-12-27** · Start: **14:30** · 30 Spiele (22 Ligaphase + 8 KO), alle `scheduled`

**Datenpolitik (Code-Hotfix):** keine Paarungen mutiert · kein Plan neu generiert · keine Spiele gelöscht.  
**Separat freigegebene Datenkorrektur:** 8 KO-`scheduled_at`-Kalendertage → 2026-12-27 · Nachweis `U14-SCHEDULE-DATA-CORRECTION.md`.

Lesendes Inventar: `artifacts/u14-schedule/readonly-inventory.json`

## 1. Ist- vs. Soll-Verhalten (Owner-Abnahme)

| | Ist | Soll |
|---|---|---|
| Nächstes Spiel | Viertelfinale ~18:20 | Erstes Ligaspiel ~14:30 |
| Weitere Spiele | zuerst alle KO bis Finale ~19:30, dann Liga ab 14:30 | zuerst Liga chronologisch, danach KO |

## 2. Ursache (Kombination Daten + Sortierung)

### Datenproblem (primär)

**Vor der freigegebenen Datenkorrektur** speicherten alle **8 KO-Spiele** `scheduled_at` am **2026-10-27** (Uhrzeiten 17:20–18:30 UTC ≈ 18:20–19:30 Berlin).  
Alle **22 Ligaspiel** speichern `scheduled_at` am **2026-12-27** (ab 13:30 UTC ≈ 14:30 Berlin).  
**Nach Korrektur (2026-12-09):** KO ebenfalls am **2026-12-27**, Berlin-Uhren unverändert (18:20–19:30).

Beispiel (historischer Fehlerzustand / Ursache):

| Rolle | Match-ID | phase | scheduled_at (DB, vor Fix) | Berlin-Uhr |
|---|---|---|---|---|
| Erstes KO (QF) | `0e4f672d-…` | knockout | `2026-10-27T17:20:00+00:00` | 18:20 |
| Erstes Liga | `2cb5aff1-…` | group | `2026-12-27T13:30:00+00:00` | 14:30 |

Reines ISO-Sortieren nach `scheduled_at` stellte daher KO vor die Liga. Prognose-Felder sind `null` – die frühere Prognose-Korrektur ist **nicht** die Ursache, wirkt aber korrekt (kein „Prognose ≈ now“).

### Code-/Darstellung (sekundär)

Live/Helfer wählten „Nächstes / Weitere Spiele“ streng chronologisch nach ISO-Zeit. Bei korrekten Daten wäre das fachlich richtig; bei diesem Datenanomalie-Muster wurden offene Ligaspiele durch KO verdrängt.

Vergleich: korrekt laufende CL-Turniere mit **einheitlichem Turnierdatum** auf Liga und KO sortieren rein zeitlich bereits Liga → KO.

## 3. Codekorrektur (zentral, format-neutral)

`compareMatchesForScheduleOrder` / `matchSortAsc` in `src/lib/live/match-center.ts`:

1. **Phase:** group/liga vor knockout  
2. **geplante Anstoßzeit** innerhalb der Phase  
3. **sortOrder** als Stabilisator  

Angebunden an:

- Live: `selectPrimaryMatchMoment`, `selectNextMatches`, `LiveSchedulePanel`  
- Highlights: `selectLiveMatchHighlights`  
- Helfer: Sortierung in `helper-field-queries` nach dem Laden  

Keine U14-/Altersklassen-Sonderlogik, keine hardcodierten Uhrzeiten.

## 4. Vorher / Nachher (Logik-Nachweis)

Vorher (ISO-Zeit): KO-Index 1–8, Liga danach.  
Nachher (Phase→Zeit) auf allen 30 scheduled Rows:

- Position 1–22: Ligaphase ab `2026-12-27T13:30:00+00:00`  
- Position 23–30: KO ab QF (Anzeigeuhren 18:20…)  

Automatisiert: U14-Konstellation in `match-center-checks.ts`.

## 5. Separater Datenkorrektur-Status · PASS

Ziel erreicht: KO-`scheduled_at`-**Datum** auf Turniertag `2026-12-27`, Berlin-Uhren 18:20–19:30 unverändert.

| Vorher (KO) | Nachher |
|---|---|
| `2026-10-27T17:20:00+00:00` … `18:30:00+00:00` | `2026-12-27T17:20:00+00:00` … `18:30:00+00:00` |

Vollständiger Ablauf (Backup → Dry-Run → Apply → Verify): `U14-SCHEDULE-DATA-CORRECTION.md`.  
Anzeige-Sortierung bleibt zusätzlich durch Phasenregel abgesichert.

## 6. Partner-/Prognose-Wechselwirkung

- Prognose-Gate (kein false „Prognose ≈ now“) unverändert.  
- Partnerlogo-Remaps (JAKO/KSK) unverändert.

## 7. Scripts-Bereinigung

Entfernt (Freigabe Phase 5):  

- `scripts/_readonly-inspect-jako-ksk.mjs`  
- `scripts/_capture-partner-after.mjs`  

Erhalten: `artifacts/partner-audit/logo-inspect/`, `public/partners/`, Screenshots, Audit-Docs.
