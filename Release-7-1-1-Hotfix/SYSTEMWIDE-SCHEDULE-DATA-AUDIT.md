# Systemweite Spielplan-Datenaudit (READ-ONLY)

Stand: 2026-12-10 · Project `ogopebvpojuvheimzged` · **keine** produktiven Writes  
Script: `scripts/_readonly-u8-and-systemwide-schedule-audit.mjs`  
Artifact: `artifacts/schedule-audit/systemwide-schedule-audit.json`

Prüfungen je Turnier: Kalendertag vs `tournaments.date`, KO vor Gruppe (Chrono), Vorgänger nach Nachfolger, Feld-Zeitkonflikte (Matchdauer), Vormittag/Nachmittag-Mix laut Slug, Prognose≠Plan.

---

## Ergebnisübersicht

| Metrik | Wert |
|---|---|
| Turniere gescannt | **25** |
| Mit Anomalie-Flags | **2** |
| U14 Kalendertag-Fehler | **0** (bereits korrigiert) |

---

## Flagged tournaments

### 1) U8 Nachmittag — **P0 Datenfehler**

- ID `6d4914a0-4b09-480d-8932-81f41a5ef9a1`
- Flags: `ko_before_group_chrono`, `ko_interleaved_or_before_group_end`
- Details + Korrekturvorschlag: `U8-SCHEDULE-ORDER-REGRESSION.md`
- **Keine Auto-Korrektur** (Freigabe ausstehend)

### 2) U10 KSK Cup — Feld-Zeitkonflikt (Hinweis)

- ID `308f82ec-7443-4979-9736-162ce2bf2007` · Datum 2027-01-03
- Flag: `field_time_conflict` (1)
- Zwei Matches auf demselben Feld mit **identischem** `scheduled_at` `2027-01-03T10:20:00+00:00`:
  - `91dadadd-b89b-41cf-a36e-095fb01b20b6`
  - `ddef53e3-b529-4b5f-a6b3-da57e73e3b01`
- KO-Reihenfolge vs Gruppe: **OK** (KO ab 11:40 nach Gruppenende 11:20)
- Parallelstarts auf mehreren Feldern um 09:00 sind erwartbar (kein Flag)
- Bewertung: eher Planungs-/Mehrfeld-Overlap am Gruppenende; **kein** U8-artiges KO-vor-Liga. Korrektur nur nach Owner-Review (ggf. zweites Feld oder +Slot).

---

## Explizit clean (Auszug)

- U14 KSK: Flags leer · KO ab `2026-12-27T17:20Z` nach Liga (Post-U14-Korrektur)
- U8 Vormittag: Chrono Gruppe→KO OK
- U7/U9 vormittags/nachmittags: in diesem Scan keine KO-vor-Gruppe-Flags
- Keine weiteren `wrong_calendar_day`-Treffer

---

## Admin / Public / Helper / PDF

| Oberfläche | Datenquelle | U8-Nachmittag-Effekt |
|---|---|---|
| Public CL-Karten | `scheduled_at` Zeitblöcke | KO-Blöcke vor Liga |
| Admin Schedule Board | `scheduled_at` | dieselben falschen KO-Zeiten |
| PDF | Match-`scheduled_at` | dieselben Zeiten |
| Live/Helper Listen | `scheduled_at` + Phasenregel | Liga zuerst in „Nächste“, Uhren trotzdem 12:xx |
| Prognose | `predicted_kickoff_at` null | fällt auf Planzeit zurück |

---

## Politik

- **Kein** automatisches Mass-Update
- **Keine** Schedule-Regeneration
- Produktive Korrekturen nur mit separater Freigabe + Backup + Dry-Run + Rollback
