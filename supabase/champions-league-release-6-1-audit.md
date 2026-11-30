# CL Release 6.1 — Audit & Migrationswirkung (§7)

Branch: `fix/cl-release-6-1-league-no-duplicate-pairings` (PR #138). Kein Merge,
kein Deployment, keine produktive Migration. Dieser Bericht hält den Code-Audit
und die Migrationsnotwendigkeit fest, damit die verbleibenden Teilschritte
kontrolliert und einzeln freigegeben umgesetzt werden können.

## Bereits erledigt und verifiziert

- **P0 – keine wiederholten Ligabegegnungen** (`1ccbebf`): ID-basierte
  Eindeutigkeitssperre im manuellen Bearbeiten/Hinzufügen-Pfad
  (`league-pairing-guard.ts`, verdrahtet in `saveTournamentMatchAction`),
  K.-o. ausgenommen. Tests: `test:cl-no-dup-pairings` (grün).
- **§A Fundament – namensbasierte Vereinsidentität** (dieser Stand, neu):
  reine, getestete Modulbasis `src/lib/schedule/club-identity.ts`
  (`resolveClubIdentities` / `clubIdentityMap` / `ambiguousClubParticipants`).
  - club_id gewinnt, sonst konservativer Namensschlüssel über
    `clubCanonicalKey` (Varianten `I/II/2` werden zusammengeführt,
    „VfL Kirchheim“ ≠ „VfL Pfullingen“, führende Vereinsnummern wie „1. CfR“
    bleiben erhalten). Unbrauchbare/leere Namen werden als `ambiguous`
    markiert, **nie** still zusammengeführt oder gelockert.
  - Tests: `test:cl-club-identity` (9 Tests grün, inkl. exaktem 11-Team-Fall),
    in CI (`champions-league-tests.yml`) verdrahtet. `tsc`/`eslint` sauber.

Dieses Modul ändert noch **kein** Laufzeitverhalten – es ist die geprüfte Basis,
die §A serverseitig verwenden wird (siehe unten).

## §7 Migrationswirkung — ERGEBNIS (umgesetzt)

**M1 (Roster-Namen) ist NICHT nötig:** `tournament_public_roster` liefert
`club_name`/`team_name` bereits (SECURITY DEFINER, an `authenticated` erteilt)
und `tournament_external_teams` hat eine `name`-Spalte, die der bestehende
Reader bereits liest. Es wurde daher nur app-seitig das Plumbing ergänzt – kein
öffentliches RPC erweitert (der sicherere Weg laut Auftrag).

**M2 (`MISSING_CLUB_IDENTITY` lockern) ist umgesetzt und verifiziert:**
`supabase/migrations/20261128120000_champions_league_name_based_club_identity.sql`.
Der club_id-Zwang entfällt; der Vereinsschutz wird in der SECURITY-DEFINER-RPC
`apply_champions_league_league_phase` serverseitig aus DB-Daten (club_id ODER
`public.cl_club_name_key(...)`) durchgesetzt – nicht aus Client-Daten.
PG17-Contract-Tests grün (56/0), inkl. name-based und mixed club_id/name
SAME_CLUB_VIOLATION sowie „named ohne club_id wird übernommen“.

### Historische Analyse (vor Umsetzung)

Der Audit zeigt, dass §A (Vereinsschutz ohne verpflichtende Zuordnung) nicht
rein clientseitig lösbar ist. Begründung mit Fundstellen:

1. Der Generator läuft **serverseitig**. `applyChampionsLeagueScheduleAction`
   (`src/lib/db/league-schedule-actions.ts:248-272`) baut `clubByParticipantId`
   ausschließlich aus `confirmed.clubByParticipantId` (DB-`club_id`) neu auf und
   ignoriert jede Client-Map. Ein Client-Unblock allein erzeugt deshalb einen
   Spielplan **ohne** namensbasierten Vereinsschutz (VfL Kirchheim 1 & 2 könnten
   aufeinandertreffen) → Abnahmekriterium verletzt.
2. Der Server hat heute **keine Teamnamen**. `readConfirmedParticipantIdentities`
   (`confirmed-participant-read.ts`) liest nur `application_id`/`club_id` aus
   `tournament_public_roster` und `tournament_external_teams`. Für eine
   namensbasierte Identität müssen Namen serverseitig verfügbar sein.
3. Die Server-Sperre `applyChampionsLeagueScheduleAction:250-262` verlangt für
   jede Mannschaft eine `club_id`, und die RPC
   `apply_champions_league_league_phase`
   (`20261125190218_...sql:260-271`) blockt zusätzlich hart mit
   `MISSING_CLUB_IDENTITY`, sobald bei aktivem Vereinsschutz eine `club_id`
   fehlt. Beides blockiert den 11-Team-Fall (nur 2 Zuordnungen).

### Benötigte Migrationen (Datei-only, erst nach Freigabe anzuwenden)

- **M1 – Roster-Namen:** `tournament_public_roster` (und der externe
  Team-Select) um den Anzeige-/Vereinsnamen erweitern, damit der Server die
  Identität konservativ aus Namen ableiten kann. Wirkung: nur zusätzliche,
  bereits öffentliche Roster-Spalte; keine Rechteausweitung
  (`applications.view` bleibt unberührt). Typen (`database.ts`) neu generieren.
- **M2 – `MISSING_CLUB_IDENTITY` lockern:** In
  `apply_champions_league_league_phase` den harten `club_id IS NULL`-Block
  entfernen/aufweichen. Wirkung: Der Vereinsschutz wird dann **serverseitig in
  der autorisierten Server-Action** (RBAC + Service-Rolle, vor dem atomaren
  Write) über die effektive Namensidentität durchgesetzt
  (`buildChampionsLeagueAdminPreview` + `validateEditedLeaguePlan`), während die
  RPC den club_id-basierten Gleich-Verein-Check weiterhin durchführt, wenn
  echte `club_id`s vorliegen. Kein Client kann die Prüfung umgehen (RLS, erneute
  Servervalidierung des editierten Plans). Verifikation über die
  PG17-Contract-Tests (`test:competition-postgres`), keine produktive DB.
- **Keine** Änderung an bestehenden Vereinsdaten; **keine** automatische
  Zusammenführung; **keine** automatische Lockerung bei unmöglicher Auslosung
  (dann weiterhin klare Fehlermeldung, kein Speichern).

Für §B–§E ist nach heutigem Audit **keine** weitere Migration nötig (reine
App-/Darstellungslogik).

## Umfang der Rest-Teilschritte (Datei-/Flächenanalyse)

- **§A (Verdrahtung):** M1+M2 + Namens-Plumbing durch
  `confirmed-participant-identities.ts` → Server-Action (effektive Map bauen,
  Sperre auf „ambiguous“ reduzieren) + Client-Board
  (`TournamentScheduleBoard.tsx:204-266`: `sameClubUnverifiedCount`/
  `sameClubIdentityBlocked`/`clubAssignmentEntries` auf die Namensidentität
  umstellen und überflüssige Zuordnungsfelder zusammenfassen). Generator
  (`league-admin-preview.ts:250-296`) nimmt die Map bereits korrekt entgegen.
- **§B (Auto-Nummerierung):** Batch-Operation (ganzer Vereinssatz nötig), nicht
  am per-Team-Helfer `deriveTeamDisplayName` lösbar. Neues reines Modul +
  Verdrahtung an **28** Label-Baustellen (admin, Spielplan, Tabellen, Matchday,
  K.-o., Public, PDF). Regressionsrisiko hoch → eigener Teilschritt mit
  Snapshot-Tests pro Fläche.
- **§C (CL-Endrunde ohne Gruppen):** Darstellungstrennung in
  `ChampionsLeagueStandings/Schedule/LiveView`, Match-Edit ohne Gruppenauswahl,
  K.-o.-Modus aus gespeichertem Wettbewerbsmodus ableiten.
- **§D (Qualifikationsmarkierung):** genau N Plätze (Top 4/8/16); vor
  Ligaabschluss nur „möglich“, nie bindend bei 0-Spiele-Tabelle.
- **§E (Endrunde vorab vollständig planen):** Platzhalter-Runden + Zeiten/Felder
  vor Qualifikation, zuverlässiges Speichern, Einsetzen der Qualifizierten nach
  Ligaabschluss, keine doppelten K.-o.-Spiele, kein vorzeitiges Sperren.

## Umsetzungsstand (2026-11-30)

- **§A** — umgesetzt + verifiziert (App + M2, PG17 56/0). Commits `1d50346` (+`e9d39b1`).
- **§B** — automatische Mannschaftsnummerierung, zentral in beiden Label-Quellen
  (`teamLabelsFromParticipants`, `mergeTournamentParticipants`). Commit `13cb37c`.
- **§D** — Qualifikationsmarkierung: genau N Plätze; 3-Zustands-Modell
  (none/provisional/final); 0-Spiele-Tabelle markiert nichts. Commit `113e2bf`.
- **§C** — CL-Endrunde ohne Gruppenrahmen (Gesamttabelle, Rang-basiert, keine
  „Gruppe A“, keine Gruppenauswahl in der CL-Spielbearbeitung; KO-Modus aus dem
  gespeicherten Format). Commit `feadf76`.
- **§E** — vollständige Platzhalter-Endrunde vor Qualifikation
  (`buildKnockoutPlaceholderBracket`, Anzeige im KO-Panel), 4/8/16 mit „Platz n /
  Sieger VF n / Verlierer HF n“. Commit `b94fa52`.
- **§E-Persistenz** (Commit `b35b1c9`) — **umgesetzt + verifiziert**:
  - **M3** `20261130120000`: additive, nullable `home_seed`/`away_seed`
    smallint-Spalten (+ Range/Distinct-CHECKs). Erststrunden-Slot merkt sich den
    Ligarang; Teilnehmer bleiben NULL bis zur Qualifikation (keine Fake-Teams).
    Bestandszeilen behalten NULL-Seeds (R6-kompatibel). PG17-Contract 57/0.
  - Reine Logik (`league-knockout-persistence.ts`, 10 Tests):
    `buildChampionsLeagueKnockoutSeedPlan` + `fillKnockoutSeeds` (idempotent,
    rührt gespielte Spiele nie an, fail-closed bei unvollständiger Tabelle,
    setzt ausschließlich Teilnehmer-Slots).
  - `saveChampionsLeagueKnockoutPlanAction` (Platzhalter + Zeiten/Felder
    speichern, idempotenter Replace nur ohne Ergebnisse) + Auto-Fill nach
    Ligaabschluss (`fillChampionsLeagueKnockoutQualifiers`, wiederverwendet im
    Ligaergebnis-Pfad). Ein reiner Platzhalter-Bracket sperrt die
    Ligaergebnis-Eingabe NICHT mehr (`tournamentHasActiveKnockout`).
    Sieger/Verlierer-Weiterführung nutzt die bestehende Propagation.

## §7 PDF / §9 Migrationstest

- **§7:** Das Entwurfs-PDF baut bereits das vollständige KO-Bracket-Template mit
  Platzhaltern (`draft-schedule-pdf.ts`) und überlagert gespeicherte KO-Spiele.
  Mit der §E-Persistenz zeigt das PDF vor der Qualifikation Platzhalter und nach
  dem Auto-Fill die echten Mannschaften. `test:draft-pdf` grün. Das abgenommene
  R6-Design bleibt unverändert.
- **§9:** Alle 6.1-Migrationen (M2, M3) sind rein additiv
  (`ADD COLUMN IF NOT EXISTS`, `CREATE OR REPLACE`). Die disponible
  PG17-Contract-Suite legt Gruppen- und KO-Spiele im R6-Stil (ohne Seeds) an und
  läuft nach Anwendung der 6.1-Migrationen 57/0 → keine Datenänderung, keine
  automatische Umstellung, Seeds defaulten auf NULL. Eine frische Installation
  ist durch denselben Lauf (leere DB → alle Migrationen) abgedeckt.

## Offen (benötigen die Browser-/CI-Umgebung)

- §10 vollständiger 11-Team-E2E-Durchlauf und §12 visuelle PDF-/Screenshot-
  Abnahme laufen in der GitHub-Actions-E2E-Umgebung (lokal kein Docker/Browser).
  Der funktionale Kern ist über Unit- + PG17-Contract-Tests abgesichert.

## Empfehlung

§A ist der Produktionsblocker, benötigt aber zwei sicherheitsrelevante
Migrationen (M1, M2) an der produktiven Apply-RPC und dem öffentlichen
Roster-RPC. Diese sollten als eigener, freigegebener Schritt mit
PG17-Contract-Tests und E2E umgesetzt werden – nicht blind in einem Durchlauf
ohne lauffähige App/E2E. §B–§E sind migrationsfrei, aber je für sich
flächenintensiv. Reihenfolge-Vorschlag: §A (mit M1/M2) → §D → §C → §E → §B.
