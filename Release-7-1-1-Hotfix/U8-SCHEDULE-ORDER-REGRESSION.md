# U8 Nachmittags – Spielreihenfolge / KO-Zeiten (RCA)

Stand: 2026-12-10 · Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes` · PR #151  
Turnier: **U8 – Elektro-Service Schulz Cup (nachmittags)**  
ID: `6d4914a0-4b09-480d-8932-81f41a5ef9a1` · Slug: `u8-elektro-service-schulz-cup-nachmittags`  
Datum: **2026-12-28** · `start_time`: **14:00** · 24 Spiele (20 Gruppe + 4 KO), alle `scheduled`

**Datenpolitik:** READ-ONLY Analyse · **keine** produktive Korrektur · **keine** Plan-Regeneration  
U14-Freigabe deckt U8 **nicht** ab.

Artifacts: `artifacts/schedule-audit/u8-afternoon-inventory.json`

---

## 1. Owner-Symptom (Public)

Öffentlicher Spielplan zeigt KO **vor** der Gruppenphase:

| Anzeige | Phase | Berlin |
|---|---|---|
| 12:15 / 12:25 | HF (semifinal) | vor Liga |
| 12:35 | Spiel um Platz 3 | vor Liga |
| 12:45 | Finale | vor Liga |
| 14:00 … | Gruppenphase | Turnierstart |

---

## 2. Gespeicherte Ist-Daten (DB)

Kalendertag aller 24 Matches = Turnierdatum `2026-12-28` (**kein** U14-artiger Tagesfehler).

### KO (4)

| ID | round | sort_order | scheduled_at (UTC) | Berlin |
|---|---|---|---|---|
| `1bd1122f-0d65-4755-8c64-51b574fcc4b3` | semifinal | 200 | `2026-12-28T11:15:00+00:00` | **12:15** |
| `11bdd5ed-3fd4-48e2-9852-c0c70fc6c023` | semifinal | 201 | `2026-12-28T11:25:00+00:00` | **12:25** |
| `07f32082-83c7-4d7f-8ed7-8ec08e195d4c` | third-place | 390 | `2026-12-28T11:35:00+00:00` | **12:35** |
| `0d32c411-859d-4f7a-b2c4-b72f167a4a42` | final | 400 | `2026-12-28T11:45:00+00:00` | **12:45** |

### Gruppe (Auszug)

| Rolle | ID | sort_order | Berlin |
|---|---|---|---|
| Erstes Ligaspiel | `b58f8ae6-753e-43bc-95c6-11576c442720` | 0 | **14:00** |
| Letztes Ligaspiel | `9cdcc3d5-90a6-4b17-8458-38da067e7006` | 19 | **17:10** |

`predicted_kickoff_at`: überall `null` → Anzeige = `scheduled_at` (Berlin-Format).  
Vorgänger-Kanten (`next_match_id` / `loser_next_match_id`) chronologisch konsistent untereinander.  
Feldkonflikte: keine (1 Feld).

---

## 3. Vergleich Vormittag (Referenz, korrekt)

Turnier `64711cf5-f026-43a5-bd8c-d4b9cbe88e8d` · `start_time` **09:00** · gleicher Tag.

| | Vormittag | Nachmittag |
|---|---|---|
| Gruppe Start | 09:00 | 14:00 ✓ |
| KO SF1 | 12:25 | **12:15** ✗ |
| KO SF2 | 12:35 | **12:25** ✗ |
| KO 3rd | 12:45 | **12:35** ✗ |
| KO Final | 12:55 | **12:45** ✗ |
| Chrono-Kopf | Gruppe zuerst | **KO zuerst** |

Nachmittags-KO-Uhren ≠ exakte Vormittags-KO-Uhren (Offset ca. −10 min), aber klar im **Vormittags-Zeitfenster** statt nach 17:10.

---

## 4. Root Cause

**Klassifikation:** `ko_scheduled_before_group_chrono` / falsche KO-Baseline bei Nachmittags-Generierung

**Nicht** Ursache:

- Falscher Kalendertag (U14-Muster) — hier alle Matches auf `2026-12-28`
- Prognose-Felder — `predicted_kickoff_at` ist null
- Live/Helfer-Phasensortierung allein — Public/CL-Karten sortieren primär nach ISO-`scheduledAt`

**Ursache:**

1. **Daten:** Die 4 KO-`scheduled_at` wurden so gesetzt, als läge der Slot-Start bei **~09:00** (20×10 min Gruppenblock → KO ab ~12:15), während die 20 Gruppenspiele korrekt an `start_time` **14:00** hängen. Dadurch liegen KO chronologisch **vor** der Liga.
2. **Darstellung:** Public (`ChampionsLeagueSchedule` / Zeitblöcke) sortiert nach `scheduledAt` → KO erscheint zuerst. Live/Helfer nutzen zusätzlich Phasenregel (Gruppe vor KO) und mildern das UI, zeigen aber weiterhin die falschen Uhren.

Wahrscheinlichster Generierungsfehler: KO-Phase mit Vormittags-/Default-Startbaseline berechnet, Gruppenphase mit Nachmittags-`start_time`.

---

## 5. Vorgeschlagene Korrektur (nur nach separater Owner-Freigabe)

**Kein** Schedule-Regen. Nur 4× `scheduled_at` anpassen. Berlin-Uhren analog Vormittag: **15 min nach letztem Gruppen-Start** (17:10 → erste KO **17:25**).

| Match-ID | round | alt (UTC / Berlin) | neu (Vorschlag UTC / Berlin) |
|---|---|---|---|
| `1bd1122f-…` | SF | 11:15Z / 12:15 | **16:25Z / 17:25** |
| `11bdd5ed-…` | SF | 11:25Z / 12:25 | **16:35Z / 17:35** |
| `07f32082-…` | 3rd | 11:35Z / 12:35 | **16:45Z / 17:45** |
| `0d32c411-…` | Final | 11:45Z / 12:45 | **16:55Z / 17:55** |

Impact: Public/Admin/PDF/Helper zeigen KO nach Liga; Phasenregel bleibt redundant korrekt.  
Vor Apply: Backup + Dry-Run + Rollback-SQL (wie U14). **STOP bis Freigabe.**

---

## 6. Code-Hinweis (nicht Teil der Datenkorrektur)

Public CL-Zeitblöcke sortieren weiterhin rein chronologisch. Nach Datenfix reicht das; optional kann Public dieselbe Phasenregel wie Live nutzen (separater Scope, nicht in dieser Freigabe erzwungen).
