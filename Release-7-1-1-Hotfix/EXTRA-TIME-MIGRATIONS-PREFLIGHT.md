# Release 7.1.1 Hotfix – Verlängerung (Extra Time) Migrations-Preflight

**Stand:** 2026-12-08  
**Branch:** `fix/release-7-1-1-hotfix-bambini-pdf-modes` (Änderungen uncommitted bei Erstellung)  
**Datei:** `Release-7-1-1-Hotfix/PREPARED-20261208200000_helper_extra_time_period.sql`  
**Status:** **PREPARED ONLY – nicht auf shared Preview/Production DB angewendet**  
**Remote tip (shared DB):** `20261208190000` (Session-Bind applied) · Extra-Time `…200000` **ausstehend**

> **Darf NICHT ohne separate, ausdrückliche Owner-Freigabe angewendet werden.**  
> Shared DB Preview≡Production (`ogopebvpojuvheimzged`): Apply = Prod-Schemaänderung.

---

## 1. Notwendigkeit

| Frage | Ergebnis |
|---|---|
| Gibt es eine ET-Konfiguration? | Nein. `tournaments` hat keine ET-Minuten; `competition_format` ist nur ein Modus-String (CHECK-Liste), kein Regel-Objekt. |
| Gibt es Period-State am Spiel? | Nein. Nur `actual_started_at`, `pause_total_seconds`, `paused_at`, `duration_minutes`. |
| Reine App-Lösung mit bestehenden Spalten? | **Nicht ehrlich möglich.** Optionen wären `duration_minutes` erhöhen (verfälscht Spielplan/Prognose/PDF), `actual_started_at` verschieben (verfälscht Anstoßzeit/Audit) oder ET-Minuten in App-Konstanten erfinden (keine Turnierregel). Alle drei „lügen“ über Konfiguration oder Historie. |
| Ergebnis | Minimale additive Migration erforderlich → als PREPARED SQL vorbereitet. |

## 2. SQL-Diff (kurz)

**Tabellen (additiv, nullable, keine Backfills):**

- `tournaments.extra_time_minutes integer` – `NULL`/`0` = keine Verlängerung; CHECK `0..30`.
- `tournament_matches.extra_time_started_at timestamptz`
- `tournament_matches.extra_time_minutes integer` – Snapshot der Turnier-Config beim Start.
- `tournament_matches.extra_time_pause_base_seconds integer` – `pause_total_seconds` beim Start (ET-Pausen = total − base).
- CHECK `tournament_matches_extra_time_shape_check`: alle drei `NULL` **oder** alle gesetzt (Minuten 1..30, Base ≥ 0).

**Trigger:** `trg_clear_match_extra_time_on_reset` (BEFORE UPDATE, `WHEN actual_started_at IS NULL AND extra_time_started_at IS NOT NULL`) leert `extra_time_*`.  
Deckt alle Reset-Pfade ab (Helfer-Live-Reset, Admin-Einzelreset, Admin-Turnierreset), ohne deren Function-Bodies zu ändern – alle setzen `actual_started_at = NULL`.

**RPC:** `helper_start_extra_time(p_session_hash, p_match_id, p_expected_row_version)` – SECURITY DEFINER, `search_path=public`:

1. `resolve_helper_session` (Session/Token/Ablauf/Lock)
2. `FOR UPDATE`, Feld-Scope (`42501`), `status='live'`, `row_version` (`40001`), `assert_tournament_editable_for_control`
3. Turnier-Config `extra_time_minutes > 0`, **nie Bambini** (explizit `competition_format='bambini'` + Legacy-Inferenz wie `tournament-navigation.ts`; CL wird nicht herabgestuft)
4. noch keine ET gestartet; `phase='knockout'` und Live-Remis
5. reguläre Zeit abgelaufen (gleiche Formel wie Client-Countdown, inkl. laufender Pause)
6. Update: ET-Start = `now()`, Snapshot Minuten + Pause-Base; Pause bei 00:00 wird gefaltet (`paused_at=NULL`), `row_version+1`
7. Audit `helper.extra_time.start` (keine Tokens/PII)

**Nicht geändert:** `helper_finish_match`, `finish_live_match_result`, alle Reset-Functions, Pause/Score-RPCs, Grants auf Tabellen.

## 3. Sicherheitsbewertung

| Check | Ergebnis |
|---|---|
| EXECUTE `helper_start_extra_time` | nur `service_role`; `REVOKE` PUBLIC/anon/authenticated (PG-Test prüft `has_function_privilege`) |
| Neue Tabellen-Grants | **keine** (PG-Test: keine anon/service_role DML auf `tournaments`/`tournament_matches`) |
| Feldübergreifende Writes | nein – Feld-Scope wie alle `helper_*` RPCs |
| Offizielle Ergebnisse | unberührt; Finish bleibt einziger Weg zu `home_score/away_score` |
| Bambini | doppelt abgesichert: Server Action (`helperTournamentScoringEnabled`) + RPC |
| Automatik | keine: kein Auto-Start ET, kein Auto-Ende, kein Auto-Start nächstes Spiel |
| Trigger | nur `NEW`-Spalten leeren; kein SECURITY DEFINER; kein Lesen fremder Daten |

## 4. Rückwärtskompatibilität

| Bereich | Vor Apply (heute) | Nach Apply |
|---|---|---|
| Helfer-Board | `.select("extra_time_minutes")` schlägt fehl → `extraTimeMinutes=null` → **kein Button**, Verhalten wie bisher | Button nur wenn Turnier `extra_time_minutes > 0`, KO-Remis, 00:00, kein Bambini |
| Match-Reads | `select("*")` liefert keine ET-Spalten → `null` | ET-Spalten erscheinen automatisch |
| Server Action | RPC fehlt → Mapping „Diese Funktion steht nach der nächsten Systemaktualisierung zur Verfügung.“ | RPC aktiv |
| Bestehende Turniere | – | `extra_time_minutes = NULL` → deaktiviert, bis explizit gesetzt |
| Laufende Spiele / Ergebnisse | – | unverändert (alle neuen Spalten `NULL`) |
| Admin-Steuerung / Public Live | unverändert | unverändert (Public-Uhr zeigt während ET weiterhin 00:00 „Spielende ausstehend“) |

**Konfiguration nach Apply:** Es gibt in diesem Hotfix bewusst **keine** Admin-UI für `extra_time_minutes` (würde vor Apply auf eine fehlende Spalte schreiben). Nach Freigabe setzt die Turnierleitung den Wert per freigegebenem SQL, z. B.  
`UPDATE public.tournaments SET extra_time_minutes = 5 WHERE id = '<turnier-id>';`  
Admin-Formularfeld = Folge-Ticket.

## 5. Isolierte Tests (kein Prod-Apply nötig)

- `supabase/tests/release_7_1_1_helper_extra_time.sql` lädt das PREPARED SQL per `\i` **nur** im Disposable-Cluster (`app.disposable_competition_test=on`, `127.0.0.1`).
- Verdrahtet in `scripts/competition-postgres/run.mjs` als Suite `release-7-1-1-extra-time` (nach Session-Bind, vor Concurrency).
- Lokal (PG 17.11): **205/205 PASS** gesamt, davon 25 Extra-Time-Assertions: Spalten, Grants, CHECKs (inkl. NULL-Shape), Config NULL/0, reguläre Zeit läuft, Nicht-Remis, Gruppenspiel, stale `row_version`, fremdes Feld, ungültige Session, Start mit Pause-Faltung + Audit, Doppelstart, Helfer-Reset leert ET, generischer Reset-Pfad leert ET, Neustart + erneute ET, Finish i. E. behält ET-Marker, beendetes Spiel, Bambini (Format / Legacy-Altersklasse / Legacy-Spielform).
- Unit/Contract: `npm run test:release7-1-1` (`src/lib/control/release-7-1-1-extra-time-checks.ts`).

## 6. Backup / Rollback (für spätere Freigabe)

- Vor Apply: neues natives Backup.
- Rollback (in einer Transaktion):
  ```sql
  DROP FUNCTION IF EXISTS public.helper_start_extra_time(text, uuid, integer);
  DROP TRIGGER IF EXISTS trg_clear_match_extra_time_on_reset ON public.tournament_matches;
  DROP FUNCTION IF EXISTS public.clear_match_extra_time_on_reset();
  ALTER TABLE public.tournament_matches
    DROP CONSTRAINT IF EXISTS tournament_matches_extra_time_shape_check,
    DROP COLUMN IF EXISTS extra_time_started_at,
    DROP COLUMN IF EXISTS extra_time_minutes,
    DROP COLUMN IF EXISTS extra_time_pause_base_seconds;
  ALTER TABLE public.tournaments
    DROP CONSTRAINT IF EXISTS tournaments_extra_time_minutes_check,
    DROP COLUMN IF EXISTS extra_time_minutes;
  ```
  App bleibt danach funktionsfähig (fällt auf „keine Verlängerung“ zurück).

## 7. Freigabegrenze

**Keine Anwendung** ohne separate ausdrückliche Owner-Freigabe. Kein Merge, kein Prod-Deploy, kein U7/U15-Reset im Rahmen dieser Vorbereitung.
