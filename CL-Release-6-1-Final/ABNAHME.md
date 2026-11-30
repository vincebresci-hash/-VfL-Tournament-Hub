# CL Release 6.1 — Abnahmesammlung

Branch: `fix/cl-release-6-1-league-no-duplicate-pairings` · PR **#138** · Stand 2026-11-30.
**Kein Merge, keine produktive Migration, kein Production-Deployment** (wartet auf
ausdrückliche Produktionsfreigabe).

## 1. Finaler Commit

Finaler **Code**-Commit: `b35b1c9` (§E-Persistenz + M3). Darauf folgen nur
Dokumentations-/Abnahme-Commits. Branch lokal = entfernt (PR #138).

## 2. Umgesetzte Anforderungen (A–E + Persistenz)

| § | Inhalt | Commit |
|---|--------|--------|
| P0 | Keine wiederholten Ligabegegnungen (ID-Guard, KO ausgenommen) | `1ccbebf` |
| A | Vereinsschutz ohne Pflicht-`club_id` (turnierweite Union-Find-Identität aus `club_id` ∪ Name) + **M2** | `1d50346` |
| B | Automatische Mannschaftsnummerierung (zentral, alle Anzeigestellen) | `13cb37c` |
| D | Qualifikationsmarkierung (3-Zustände; 0-Spiele-Tabelle markiert nichts) | `113e2bf` |
| C | CL-Endrunde ohne Gruppenrahmen (Gesamttabelle, Rang-basiert, kein „Gruppe A“) | `feadf76` |
| E | Platzhalter-Endrunde (Anzeige) | `b94fa52` |
| E-Persistenz | Endrunde vor Qualifikation speichern + Auto-Einsetzung nach Ligaabschluss + **M3** | `b35b1c9` |

Details: [`supabase/champions-league-release-6-1-audit.md`](../supabase/champions-league-release-6-1-audit.md).

## 3. Migrationen und Rollback

Beide **ausschließlich additiv** (keine produktive Anwendung in diesem Zyklus):

- **M2** `20261128120000_champions_league_name_based_club_identity.sql`
  - `CREATE FUNCTION public.cl_club_name_key(text)` (IMMUTABLE Namensschlüssel).
  - `CREATE OR REPLACE FUNCTION public.apply_champions_league_league_phase(...)`:
    `MISSING_CLUB_IDENTITY` entfernt; Same-Club-Durchsetzung aus DB-Daten
    (`club_id` ODER Namensschlüssel) innerhalb der SECURITY-DEFINER-RPC.
  - **Rollback:** vorige Definition der RPC aus `20261125190218` erneut anwenden
    und `DROP FUNCTION public.cl_club_name_key(text)`. Keine Daten betroffen.
- **M3** `20261130120000_knockout_seed_placeholders.sql`
  - `ADD COLUMN IF NOT EXISTS home_seed/away_seed smallint` (+ Range/Distinct-CHECKs).
  - **Rollback:** `ALTER TABLE public.tournament_matches DROP COLUMN home_seed, DROP COLUMN away_seed`
    (CHECKs fallen mit). Bestandszeilen hatten NULL-Seeds → kein Datenverlust.

**Deployment-Reihenfolge (bei späterer Freigabe):** M2 und M3 anwenden, dann die
App deployen. M2 wird vom §A-App-Pfad vorausgesetzt; M3 von der §E-Persistenz.

## 4. Testergebnisse (lokal, auf dem finalen Commit)

- `npx tsc --noEmit` — **0 Fehler**.
- `npx eslint` — 0 Fehler (1 vorbestehende, unabhängige Warnung in `auth/actions.ts`).
- `npm run build` — **Compiled successfully**.
- Node-Suiten (16) — **alle grün**, u. a.:
  - `test:cl-club-identity` (14), `test:cl-team-numbering` (11),
    `test:cl-no-dup-pairings` (9), `test:cl-ko-placeholders` (7),
    `test:cl-ko-persistence` (10), `test:cl-public` (11, inkl. §D),
    `test:cl-scenarios` (13, inkl. §C), `test:cl-advanced` (11),
    `test:draft-pdf` (5), `test:pdf-layout` (6), `test:club-security`.
- **PG17-Vertragstests** (`DISPOSABLE_PG17_BIN=… npm run test:competition-postgres`)
  — **57/0 PASS**, inkl.:
  - §A: „named ohne club_id wird übernommen“, name-based + mixed
    `SAME_CLUB_VIOLATION`, registrierte club_id-Verletzung.
  - §E/M3: Seed-Platzhalter-Spalten additiv/nullable; seeded KO-Platzhalter
    fügt ein; out-of-range/duplicate Seeds abgelehnt.

## 5. Nachweise

- **Endrunden-Persistenz:** `scripts/tests/cl-knockout-persistence.test.mjs`
  (Seed-Plan 4/8/16; keine Fake-Teams; Platzhalter persistierbar) + M3-Contract.
- **Automatische Qualifikation:** `fillKnockoutSeeds`-Tests (Endtabelle → Slot,
  idempotent) + `fillChampionsLeagueKnockoutQualifiers` im Ligaergebnis-Pfad.
- **Unveränderte Endrundenzeiten:** `fillKnockoutSeeds` setzt ausschließlich
  Teilnehmer-Slots (Test „preserves manual edits: only participant slots“),
  Zeiten/Felder/Links werden nie geschrieben.
- **Sicherheit:** Same-Club in der SECURITY-DEFINER-RPC aus DB-Daten (nicht aus
  Client), Fill-Kern als `server-only`-Modul (keine web-aufrufbare Action),
  RBAC in allen Actions. `test:club-security` grün.

## 6. CI / Vercel

- GitHub Actions „Champions League Tests“ (Unit + Disposable-PG17): auf dem
  Branch zuletzt **grün** (A–E). Lauf für den Persistenz-Push siehe PR #138 →
  Checks. Link-Muster: `https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions`.
- Vercel-Preview: automatische Preview je Push auf PR #138 (keine
  produktiven Schreibzugriffe).

## 7. Offene Punkte / Risiken

- **§10 (11-Team-E2E) und §12 (visuelle PDF-/Screenshot-Abnahme)** laufen in der
  GitHub-Actions-E2E-Umgebung; lokal ist weder Docker noch ein Browser verfügbar.
  Der funktionale Kern ist über Unit- + PG17-Contract-Tests abgesichert; die
  tatsächlichen PDF-/Screenshot-Artefakte entstehen im E2E-Workflow.
- Restrisiko M2 (dokumentiert): eine exotische, nur über manipulierte
  Direktaufrufe erreichbare mehrstufige Vereins-„Brücke“ mit unterschiedlichen
  Namen wird vom DB-Backstop paarweise, nicht transitiv erfasst; der ehrliche
  Admin-Pfad (App-Union-Find) ist davon nicht betroffen.

## 8. Finale Bewertung

**PASS (funktionaler Umfang, lokal + PG17 verifiziert) — mit CI-/Browser-gebundener
Rest-Abnahme für §10/§12.** Alle Abschnitte A–E inkl. Endrunden-Persistenz sind
implementiert, typgeprüft, gebaut und durch Unit- sowie PostgreSQL-17-Vertragstests
abgesichert. Für die vollständige visuelle/E2E-Abnahme bitte die GitHub-Actions-
E2E-Umgebung heranziehen. Kein Merge/Deploy ohne ausdrückliche Produktionsfreigabe.
