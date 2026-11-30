# CL Release 6.1 — Abnahmesammlung

Branch: `fix/cl-release-6-1-league-no-duplicate-pairings` · PR **#138** · Stand 2026-11-30.
**Kein Merge, keine produktive Migration, kein Production-Deployment** (wartet auf
ausdrückliche Produktionsfreigabe).

## 1. P0-Diagnose: dein Speicherfehler auf der Vercel-Preview

Fehlermeldung beim Übernehmen: „9 bestätigte Mannschaften haben keine eindeutige
Vereinszuordnung. Bitte zuerst in der Teilnehmerverwaltung zuordnen."

**Ursache (nachgewiesen): ausschließlich die nicht angewandte Migration M2 auf der
Preview-Datenbank — nicht der Anwendungscode.**

- Der exakte Fehlertext existiert **nur** in der alten RPC
  `20261125190218_...sql` (Zeile 269), im entfernten `MISSING_CLUB_IDENTITY`-Zweig.
  In `src/` gibt es ihn **nirgends** (nur ein Self-Check referenziert die
  historische Migrationsdatei).
- **M2** `20261128120000` ist zeitlich später und macht `CREATE OR REPLACE
  FUNCTION apply_champions_league_league_phase` → der Block ist entfernt
  (0 Vorkommen von `MISSING_CLUB_IDENTITY`).
- Die Preview nutzt die in Vercel konfigurierte Supabase-URL; Migrationen werden
  **nicht** automatisch beim Deploy angewandt. Die deployte App ruft daher die
  **alte** RPC auf, die weiterhin blockt.
- **Beweis in vollständig migrierter, isolierter Umgebung:** PG17-Contract-Test
  „Eleven-team roster, two club_ids: no MISSING_CLUB_IDENTITY" (exakte 11
  Mannschaften, 2 club_ids) → kein Block. Zusätzlich der reale Browser-E2E (unten)
  übernimmt den Spielplan erfolgreich.

**Fix = M2 (und M3) auf die Datenbank anwenden**, die die Preview/Produktion nutzt.
Der Code bleibt unverändert richtig. (Durchführung erst nach deiner Freigabe.)

## 2. Finaler Code-Commit & PR

Finaler Code-Commit: `85738a8`. Branch lokal = entfernt. PR #138 aktualisiert.

## 3. Umgesetzte Anforderungen

| § | Inhalt | Commit |
|---|--------|--------|
| P0 | Keine wiederholten Ligabegegnungen (ID-Guard, KO ausgenommen) | `1ccbebf` |
| A | Vereinsschutz ohne Pflicht-`club_id` (turnierweite Union-Find-Identität) + **M2** | `1d50346` |
| B | Automatische Mannschaftsnummerierung (zentral, alle Anzeigestellen) | `13cb37c` |
| D | Qualifikationsmarkierung (3-Zustände; 0-Spiele-Tabelle markiert nichts) | `113e2bf` |
| C | CL-Endrunde ohne Gruppenrahmen (Gesamttabelle, kein „Gruppe A") | `feadf76` |
| E | Platzhalter-Endrunde (Anzeige) | `b94fa52` |
| E-Persistenz | Endrunde vor Qualifikation speichern + Auto-Einsetzung + **M3** | `b35b1c9` |
| §5 | Kompakte Vereinsschutz-Zusammenfassung statt Zuordnungs-Panel; „Verein"-Anzeigefehler behoben | `5df9204`, `85738a8` |
| §6 | Atomare, transaktionssichere Endrundenspeicherung per SECURITY-DEFINER-RPC + **M4** | `5b4b58c` |

## 4. Migrationen, Rollback, Kompatibilität

Alle drei vier Migrationen additiv (keine produktive Anwendung in diesem Zyklus):

- **M2** `20261128120000` — `cl_club_name_key(text)` + Neudefinition der Apply-RPC
  (kein `MISSING_CLUB_IDENTITY`; Same-Club aus DB-Daten `club_id` ODER Namensschlüssel
  innerhalb SECURITY DEFINER). M2 **ändert Validierungslogik**, aber **keine Daten**.
  Rollback: RPC-Definition aus `20261125190218` erneut anwenden + `DROP FUNCTION
  cl_club_name_key(text)`.
- **M3** `20261130120000` — additive, nullable `home_seed`/`away_seed` (+ CHECKs).
  Rollback: `DROP COLUMN home_seed, away_seed`.
- **M4** `20261201120000` — neue Funktion `apply_champions_league_knockout_plan`
  (atomare Endrundenspeicherung, SECURITY DEFINER, authenticated-only). Rein additiv,
  **keine Daten**. Rollback: `DROP FUNCTION apply_champions_league_knockout_plan(
  uuid, timestamptz, jsonb)` (die App fällt dann auf die Fehlermeldung „RPC nicht
  vorhanden" zurück und schreibt nichts).
- **Deployment-Reihenfolge (bei Freigabe):** M2 → M3 → M4 (chronologisch) anwenden,
  **dann** die App deployen. Die aktuell produktive R6-App nutzt die neuen Spalten/
  RPCs nicht und ruft dieselbe (relaxte) Liga-RPC-Signatur auf → **vorwärts- und
  rückwärtskompatibel**; die Migrationen können daher sicher vor dem App-Deploy laufen.

**§8 Migrationstest auf Bestands-DB (R6 → 6.1):**
`scripts/tests/migration-compat-r6.mjs` baut eine DB auf R6-Stand, legt Bestandsdaten
an (klassisches Gruppenturnier mit gespeicherter K.-o.-Endrunde, CL-Turnier mit
Ergebnissen, Bambini, Bewerbungen mit/ohne club_id, externes Team mit Vereinslink),
snapshotet, wendet **M2+M3+M4** an und vergleicht. Nachgewiesen: **keine verlorenen
Zeilen, kein Modus/Format automatisch geändert, bestehende Endrunde intakt,
Seed-Spalten additiv (NULL auf allen Bestandszeilen), M2 gelockert, M4-RPC vorhanden**
— ohne Datenänderung. Läuft lokal und im `cl-postgres`-CI-Job.

## 5. Technische Abnahme (finaler Commit `5b4b58c`, lokal + CI)

- `tsc` 0 Fehler · `eslint` 0 Fehler (1 vorbestehende unabhängige Warnung) · `build` OK.
- **Node-Suiten grün** (u. a. cl-club-identity 14, cl-team-numbering 11,
  cl-ko-persistence 10, cl-ko-placeholders 7, cl-public 11, cl-scenarios 14,
  cl-no-dup-pairings 9, draft-pdf, pdf-layout, club-security).
- **PG17-Vertragstests 65/0** (inkl. 11-Team-P0, name-based/mixed SAME_CLUB, M3-Seeds,
  **M4-Atomar-/Sicherheitstests**).
- **R6→6.1-Migrationstest** (M2+M3+M4) PASS.
- **GitHub Actions (Commit `5b4b58c`) — alle grün:**
  - „Champions League Tests" — ✓ Unit/Build, ✓ Disposable-PG17 (Run 46473236401).
  - „CL Release 6.1 E2E" — ✓ (Browser, Desktop+Mobile).
  - „CL Release 6 E2E (PDF-Matrix)" — ✓.

## 6. Verbindlicher Browser-E2E (vollständig migrierte isolierte Umgebung)

Workflow `.github/workflows/cl-release-6-1-e2e.yml`: disposable LOKALE Supabase,
**alle Migrationen inkl. M2+M3 angewandt**, exakte 11-Team-§3-Roster geseedet,
realer Chromium-Durchlauf (Desktop **und** Mobile), **grün**.

Nachgewiesen im Browser (siehe `screenshots/`):
- §A/§5: „Vereinsschutz aktiv · 11 Mannschaften · 10 erkannte Vereine ·
  1 Mehrfachmeldung · VfL Kirchheim: VfL Kirchheim 1, VfL Kirchheim 2 · Keine
  manuelle Vereinszuordnung erforderlich." Kein Zuordnungs-Panel, keine
  widersprüchliche „keine Zuordnung"-Warnung.
- §B: echte Mannschaftsnamen (kein „Verein 1..9"), VfL Kirchheim 1/2.
- §2 P0: Vorschau 22/22, keine Begegnung VfL Kirchheim 1 vs 2, **Übernahme
  erfolgreich** („Der Spielplan wurde erfolgreich übernommen."), Reload zeigt den
  gespeicherten CL-Spielplan (22 Spiele).
- §C: K.-o.-Seite ohne „Gruppe A".
- §E: Endrunde vorab geplant und gespeichert (Platzhalter), überlebt Reload.

Screenshots: `screenshots/{desktop,mobile}-chromium-eleven-{preview-22,apply-success,endrunde-planned}.png`.

## 7. Nachweise (Persistenz, Qualifikation, Zeiterhalt, Sicherheit)

- **Endrunden-Persistenz:** `cl-knockout-persistence` (Seed-Plan 4/8/16, keine
  Fake-Teams) + M3-Contract + Browser-Plan/Reload.
- **Automatische Qualifikation:** `fillKnockoutSeeds` (Endtabelle→Slot, idempotent,
  nie gespielte Spiele) + Auto-Fill im Ligaergebnis-Pfad.
- **Unveränderte Endrundenzeiten/Felder:** Fill setzt ausschließlich Teilnehmer-Slots
  (Test „preserves manual edits: only participant slots").
- **Sicherheit:** Same-Club in der SECURITY-DEFINER-RPC aus DB-Daten (nicht Client);
  Fill-Kern als `server-only`-Modul (keine web-aufrufbare Action); RBAC in allen
  Actions; `club-security` grün.

## 8. §9 Vollständige PDF- und Browser-Matrix (grün)

Workflow `.github/workflows/cl-release-6-e2e.yml` (jetzt auch auf diesem Branch):
rendert echte A4-PDFs für alle Varianten auf isolierter, vollständig migrierter
LOKALER Supabase und verifiziert Seitengröße, Seitenzahlen und dynamischen Inhalt
(inkl. §B „VfL Kirchheim 1/2", Endrunden-Spielplan, Platz 16, Finale, keine
„Termin offen"/„Feld offen"). **Grün** (Run 46462637541).

Tatsächliche PDFs in `pdf/` (CI-gerendert, CI-verifiziert): champions-league-1-feld,
-10-top-8, -2-felder, -3-felder (Top 16), -18-teams-8-spiele, -echter-entwurf,
cl-vollstaendige-ligaphase-mit-qualifikanten, klassisches-gruppenturnier,
klassisch-nur-gruppenphase, legacy-ein-gruppe-vollstaendige-endrunde,
bambini-turnier. Seitenzahlen: `pdf/pdf-page-counts.txt`. Desktop- und
Mobile-Ansichten laufen im selben Workflow. Das abgenommene R6-PDF-Design bleibt
unverändert.

## 9. §6 Atomare Endrundenspeicherung (behoben) + Sicherheitstests

Die Platzhalter-Speicherung läuft jetzt über die SECURITY-DEFINER-RPC
`apply_champions_league_knockout_plan` (M4): RBAC (tournaments.manage UND
schedule.manage), `FOR UPDATE`-Lock + optimistische Nebenläufigkeit
(`p_expected_updated_at`), und DELETE+INSERT+Verknüpfungen in **einer Transaktion**.
`saveChampionsLeagueKnockoutPlanAction` ruft nur noch diese RPC auf.

**PG17-Sicherheitstests (§2), alle grün:**
- Erfolgreiche Speicherung — Seeds, Anstoßzeiten, Felder, Sieger-Verknüpfung persistiert.
- Wiederholte Speicherung — idempotent, keine doppelte Endrunde.
- Zwei parallele Speicheranfragen — über Lock serialisiert; die veraltete Version wird
  mit `STALE_CONFIGURATION` abgewiesen (= zweiter paralleler Saver).
- Erzwungener Fehler nach Transaktionsbeginn — **vollständiger Rollback; die bestehende
  Endrunde bleibt erhalten** (kein Teil-/Doppelschreiben, verbindungsabbruchsicher).
- Schutz bereits gespielter Begegnungen — `KNOCKOUT_RESULTS_EXIST`, nichts ersetzt.
- Unberechtigter direkter RPC-Aufruf — `FORBIDDEN`.
- Erhalt von Anstoßzeiten/Feldern/Verknüpfungen; Ligaphase unberührt.

**Automatische Qualifikation + Weiterführung:** `fillKnockoutSeeds` (idempotent, nur
leere Seed-Slots, nie gespielte Spiele) im Ligaergebnis-Pfad; Sieger/Verlierer-
Weiterführung bis Finale und Spiel um Platz 3 über die bestehende Propagation
(`persistPropagatedMatches`). Zeiten/Felder/IDs bleiben beim Einsetzen erhalten.

## 10. Offene Risiken (nicht blockierend)

- **M2 Restrisiko:** exotische, nur über manipulierte Direktaufrufe erreichbare
  mehrstufige Vereins-„Brücke" mit unterschiedlichen Namen — DB-Backstop prüft
  paarweise, nicht transitiv; der ehrliche App-Pfad (Union-Find) ist nicht betroffen.

## 11. Produktions-Preflight (read-only)

- **PR #138** HEAD `5b4b58c`, Basis `main` — **MERGEABLE** (Status UNSTABLE bis zum
  Abschluss aller nicht-erforderlichen Checks; kein Konflikt). Kein Merge ausgeführt.
- **CI auf `5b4b58c`:** alle vier Workflows grün (Unit/PG17 65/0, 6.1-E2E,
  PDF-Matrix, Inbox-SQL).
- **Migrationsstand produktiv:** Aus dieser Umgebung **nicht direkt abfragbar** (keine
  produktiven Zugangsdaten; kein Zugriff gewünscht/erlaubt). Indizkette: die
  Preview/Prod zeigt den `MISSING_CLUB_IDENTITY`-Fehler → **M2/M3/M4 sind dort noch
  nicht angewandt** (Prod liegt auf ~R6-Stand bis `20261126120000`). Rollback-Ziel-App:
  `main` = `420a1e7`.
- **Empfohlene Deployment-Reihenfolge:** 1) Datensicherung der Produktions-Supabase
  prüfen/erstellen; 2) M2 (`20261128120000`), M3 (`20261130120000`), M4
  (`20261201120000`) in dieser Reihenfolge anwenden; 3) App (PR #138) deployen.
- **Rollback-Strategie:** App-Rollback via Vercel auf den vorherigen Build (R6).
  DB-Rollback via dokumentierte Umkehrungen (M4: `DROP FUNCTION
  apply_champions_league_knockout_plan`; M3: `DROP COLUMN home_seed, away_seed`; M2:
  alte RPC-Definition aus `20261125190218` + `DROP FUNCTION cl_club_name_key`).
  **Wichtig:** Ein Vercel-Rollback macht **weder Migrationen noch zwischenzeitliche
  Datenänderungen rückgängig** — daher vor dem DB-Rollback prüfen, ob nach dem Deploy
  bereits neue CL-Endrunden/Seed-Daten geschrieben wurden.
- **Auswirkung auf Bestandsturniere:** keine (additive Migrationen; §8-Test weist
  Datenerhalt nach). Die R6-App ist mit M2/M3/M4 kompatibel (nutzt neue Spalten/RPCs
  nicht), daher ist „Migrationen zuerst" sicher.

## 12. Bewertung

**PASS — Sicherheitsabschluss erreicht.** Funktionaler Umfang A–E inkl.
Endrunden-Persistenz, §2-P0-Fix (als reiner Migrationsstand nachgewiesen und im
Browser gegen eine vollständig migrierte DB erfolgreich übernommen), §5-UI,
**§6 atomare/transaktionssichere Endrundenspeicherung (M4)**, §8-Migrationssicherheit
(M2+M3+M4) und §9-PDF-/Browser-Matrix — alle verifiziert durch TypeScript/Lint/Build,
Node-Suiten, PG17-Vertragstests (**65/0**, inkl. M4-Atomar-/Sicherheitstests),
R6→6.1-Migrationstest und **drei grüne GitHub-Actions-Läufe** (Unit/PG17,
11-Team-Browser-E2E Desktop+Mobile, volle PDF-Matrix) auf Commit-Stand `5b4b58c`.

Kein Merge/Deploy/produktive Migration ohne deine ausdrückliche Produktionsfreigabe.
Vor dem Produktions-Deploy: M2 (`20261128120000`) → M3 (`20261130120000`) →
M4 (`20261201120000`) anwenden, dann die App deployen.
