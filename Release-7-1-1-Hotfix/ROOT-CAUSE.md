# Release 7.1.1 Hotfix – Ursachenbericht (Phase A)

Stand: Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes` · Basis `main` (Release 7.1.1 produktiv)

## 1. Bambini-Workflow

### Symptom (Owner)

- Wettbewerbsmodus „Bambini / Kinderfestival“ auswählbar
- Gespeicherter Modus bleibt „Gruppenphase + K.-o.-Runde“
- Vorschau / Direkt generieren deaktiviert
- Hinweise erwähnen weiterhin Gruppenphase / Champions League
- Keine Spiele; manuelles Hinzufügen sichtbar

### Tatsächliche Ursache

**Anwendungs-Verdrahtung, nicht Migration.** Die DB-Migration `20261207121000_release_7_1_1_bambini_competition_format.sql` ist produktiv angewendet (`competition_format='bambini'` im CHECK + RPC-Whitelist). Es gibt jedoch **0** produktive Bambini-Turniere, weil nichts den Wert speichert.

Ursachenkette:

1. Dropdown setzt nur lokalen React-State (`competitionMode`).
2. `previewAllowed` / `generateAllowed` erfordern `draft === saved` (Ausnahme nur Champions League).
3. Classic-Preview/Apply lesen ausschließlich den **gespeicherten** Modus und schreiben `competition_format` nicht.
4. Nur der CL-Apply-Pfad persistiert einen Wettbewerbsmodus.
5. `saveCompetitionConfigurationAction` existiert, ist aber bewusst nicht an die Spielplan-UI verdrahtet.

### Fix-Richtung (Hotfix)

Bambini erhält einen CL-ähnlichen Draft→Vorschau→Übernahme-Pfad:

- Vorschau auch bei Draft ≠ Saved
- `prepareTournamentPlanFromDb({ draftCompetitionFormat: "bambini" })`
- Apply persistiert `competition_format='bambini'`, löscht resultlose KO-Zeilen, ohne Wertung

## 2. PDF-Unterschiede (U13 PASS vs. U9/U10/U15 FAIL)

### Warum U13 korrekt wirkte

U13 trifft den speziell gehärteten **CL-multi Top-16**-Pfad (`largeClTop16` + tertiary bracket + aggressive Pack-CSS). Das ist der einzige Band, der nach dem Owner-5-Seiten-FAIL vollständig nachgezogen wurde.

### Warum U15 trotz Matrix-PASS fehlschlug

Owner-Export: **3 Seiten** — Seite 2 = isolierte Gesamttabelle, Seite 3 = Quali + Endrunde + KO.

Ursache: `cl-single` + Pack mit `secondaryPageStartsAt: "knockout"` und `keepStandingsTogether`. Reale Logos/Namen/Sponsoren sprengen die synthetische Matrix-Höhe → Chromium schiebt die Tabelle atomar auf eine eigene Seite.

### Warum U9 / U10 fehlschlagen (Hypothese + Architektur)

Kein eigener Owner-PDF-Artefaktpfad für U9/U10 im Repo. Wahrscheinlichste Ursachen:

1. **Klassische Gruppenphase+KO** (wie U8 Owner: 3 statt 2 Seiten — Gruppe B / Endrunde isoliert).
2. Oder **Round-Robin**, das bisher in Layout `"groups"` kollabierte (Querformat, Gruppen-Pagination, keine eigenständige Strategie).

### Warum Matrix/Fidelity die Owner-Probleme nicht erkannt haben

| Pfad | Lücke |
|---|---|
| Matrix (`render-pdf-matrix.mjs`) | Hand-HTML, kurze Namen, CSS-Subset, kein React-`SchedulePdfDocument` |
| Admin-Fidelity | Dupliziertes `printCss()`, unterschätzt reale Druckhöhe |
| Admin Owner | Echtes `SchedulePdfDocument` → `window.print()` |

PASS auf synthetischen Renderern ≠ Owner Admin-Export.

Zusätzlich: `resolvePdfLayout` kollabierte `round-robin` und Legacy-`null` in `"groups"` — vier Produktmodi, drei PDF-Strategien.

## 3. Betroffene Komponenten

| Bereich | Dateien |
|---|---|
| Bambini UI/Gates | `TournamentScheduleBoard.tsx`, `league-admin-preview.ts` |
| Preview/Apply | `plan-preview-prepare.ts`, `plan-preview-actions.ts`, `plan-apply-actions.ts`, `plan-schedule-persist.ts`, `competition-format-guard.ts` |
| PDF Layout | `pdf-layout.ts`, `SchedulePdfDocument.tsx`, `spielplan/pdf/page.tsx`, `draft-schedule-pdf.ts` |

## 4. Einschränkungen der Inventarisierung

Lokales `.env.local` enthält keine Service-Role-/DB-URL. Vollständige SQL-Inventur der Produktions-DB ist in dieser Session **BLOCKED** ohne Secrets. Öffentliche `/turniere`-Liste und bekannte Admin-IDs (U8/U13/U15) sind lesend erfasst; Detailfelder (gespeicherter Modus, Spielanzahl) folgen über Preview/Admin-Fidelity bzw. Owner-Links.
