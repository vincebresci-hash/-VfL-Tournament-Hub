# Release 7.1.1 Hotfix – Reset-Migrations-Preflight

**Stand:** 2026-12-08 · **read-only** · **keine Migration ausgeführt** · **kein Merge** · **kein Prod-Deploy** · **keine produktiven Datenänderungen** · **kein Start 7.1.2**

**Migration:** `supabase/migrations/20261208160000_release_7_1_1_helper_reset_live_match.sql`  
**Branch:** `fix/release-7-1-1-hotfix-bambini-pdf-modes` · Tip-Docs `e3170bd` · App-HEAD Abnahme `ed290af`  
**Shared Supabase:** `ogopebvpojuvheimzged` (Preview ≡ Production Schema/Daten)

---

## Verdict

| Gate | Status |
|---|---|
| SQL-Inhalt / Zweck / Architektur | **PASS** |
| Notwendigkeit neue RPC | **PASS** (nachgewiesen) |
| Kompatibilität produktive 7.1.1 | **PASS** (additiv, nur Function) |
| RLS / RBAC / GRANTs / SECURITY DEFINER | **PASS** |
| Feld-Scope / widerrufene+abgelaufene Tokens | **PASS** |
| Concurrency (row_version + FOR UPDATE) | **PASS** (PG17) |
| Completed-Match-Schutz | **PASS** (PG17) |
| Vier Wettbewerbsmodi (format-agnostisch) | **PASS** mit Hinweis |
| Spielplan/Ergebnisse unverändert bei Apply | **PASS** (Apply mutiert keine Rows) |
| PostgreSQL-17 Vertragstests | **PASS** 173/0 |
| Migrations-Dry-Run lokal (Docker/supabase) | **BLOCKED** (Docker API nicht erreichbar) |
| Disposable PG17 Apply (91 Migrations inkl. dieser) | **PASS** (Ersatz-Dry-Run) |
| Read-only Produktionsbestand | **PASS** (dokumentiert) |
| Backup / Rollback vorbereitet | **PASS** (dokumentiert) |
| Owner-Reset-Abnahmeablauf | **PASS** (vorbereitet, nicht gestartet) |

**Gesamt: TECHNISCH FREIGABEBEREIT – STOP. Ausdrückliche Migrationsfreigabe abwarten.**

Kein Apply ohne Owner-Freigabe. Preview-Apply = Production-Schema-Apply (shared DB).

---

## 1. SQL-Inhalt und Zweck

Datei erstellt genau eine Funktion:

`public.helper_reset_live_match_to_unplayed(p_session_hash text, p_match_id uuid, p_expected_row_version integer) → jsonb`

**Zweck:** Helfer mit gültiger Session darf ein **live** (inkl. pausiert via `paused_at`) Match auf dem **eigenen Feld** atomar auf `scheduled` / ungespielt zurücksetzen.

**Clear-Felder** (identisch zum Admin-Vertrag 7.1G, ohne KO-Participant-Clear):

- Scores: `home_score`, `away_score`, `home_penalties`, `away_penalties`, `live_*`, `decided_by = 'regular'`
- Zeiten: `actual_started_at`, `actual_ended_at`, `paused_at`, `pause_total_seconds = 0`
- Status: `scheduled`, `manual_override = true`, `row_version + 1`, `updated_at = now()`

**Nicht angefasst:** Pairings (`home/away_application_id`, `home/away_external_team_id`), `scheduled_at`, `field_id`, Seeds, KO-Links, Match-IDs, Gruppen.

**Audit:** `tournament_control_audit` Action `helper.reset.live_match`, `actor_type = 'helper'`.

**Grants am Ende der Migration:**

```
REVOKE ALL … FROM PUBLIC, anon, authenticated;
GRANT EXECUTE … TO service_role;
```

---

## 2. Notwendigkeit der neuen RPC

Bestehend: `reset_match_result_to_unplayed` (7.1G)

| Aspekt | Admin-RPC | Neue Helper-RPC |
|---|---|---|
| Auth | `auth.uid()` + `has_rbac_permission('results.manage')` | `resolve_helper_session(session_hash)` |
| EXECUTE | `authenticated` | `service_role` only |
| Status-Gate | jeder Status (inkl. completed) | **nur** `status = 'live'` |
| Feld-Scope | nein (Admin global) | **ja** (`tournament_id` + `field_id` aus Session) |
| KO-Participants clear | optional Flag | **nie** |
| Aufrufer | Admin UI / authenticated client | Server Action mit Service-Role + Session-Hash |

Helpers haben kein RBAC `results.manage` und keine Admin-JWT. Admin-RPC wiederzuverwenden würde entweder Helper-Rechte auf Admin-Niveau erweitern oder `authenticated` EXECUTE ohne Session-Feld-Scope öffnen — beides unvereinbar mit der bestehenden Helper-Sicherheitsarchitektur (`helper_start_match`, `helper_finish_match`, …).

**→ Neue RPC ist notwendig und architektonisch korrekt.**

App-Pfad: `helperResetLiveMatchAction` → `helper.admin.rpc('helper_reset_live_match_to_unplayed', …)`.

---

## 3. Bestehende Reset-Architektur

- **Admin Einzel-Reset / Full-Reset:** Migration `20261206123000_release_7_1_result_reset.sql` — unverändert, weiter autoritativ für completed / KO-Clear / Turnier-weit.
- **Helper Live-Ops:** Migration `20261206121000_release_7_1_helper_tokens.sql` — `resolve_helper_session`, `assert_tournament_editable_for_control`, Start/Score/Pause/Finish.
- **Neue Migration:** ergänzt denselben Helper-Stack; clear-fields contract reused; completed bleibt Admin-only.

Keine Doppel-Implementierung von Clear-Logik in App-Code; keine Schema-Tabellenänderung.

---

## 4. Kompatibilität mit produktiver Release 7.1.1

| Prüfung | Ergebnis |
|---|---|
| DDL-Typ | nur `CREATE OR REPLACE FUNCTION` + REVOKE/GRANT/COMMENT |
| Tabellen / Spalten / Indexes | keine |
| Bestehende RPCs | keine Änderung an `reset_match_result_to_unplayed` / Helper-Start/Finish |
| Daten-Mutation beim Apply | **keine** Row-Updates |
| Prod-App ohne neuen Client-Code | RPC existiert ungenutzt → **keine Verhaltensänderung** |
| Preview-App mit Reset-UI | nach Apply wird der bisherige `PGRST202`-Fehler behoben |

**Remote-Probe (read-only, anon):**  
`helper_reset_live_match_to_unplayed` → `PGRST202` / „Could not find the function … in the schema cache“  
→ **Migration ist auf shared DB noch nicht applied.**

---

## 5. Security: RLS / RBAC / GRANTs / SECURITY DEFINER

| Kontrolle | Bewertung |
|---|---|
| `SECURITY DEFINER` + `SET search_path = public` | **PASS** (Helper-Standard) |
| EXECUTE `anon` / `authenticated` | **entzogen** |
| EXECUTE `service_role` | **gewährt** |
| Session-Auth | `resolve_helper_session` — Session/Token revoked/expired → `42501` |
| Feld-Scope | Match `tournament_id`/`field_id` vs Session-Context → sonst `42501` |
| Turnier-Lock | `assert_tournament_editable_for_control` (completed lifecycle/status) |
| Optimistic concurrency | `FOR UPDATE` + `row_version` CAS → `40001` |
| Status-Gate completed/scheduled | nur `live` → sonst `22023` |
| Table SELECT via RPC | keine neuen Table-GRANTs für anon/authenticated |

PG17 Suite bestätigt u. a.:

- `grants and rpc privileges` — anon denied; helper RPCs service_role
- `helper reset scheduled denied`
- `helper reset completed denied`
- `revoked session resolve denied`
- `foreign field/tournament scoring denied` (Scope-Pattern)

---

## 6. Feldbezogene Helfer-Berechtigungen / Tokens

`resolve_helper_session` lehnt ab wenn:

- `session_hash` Länge ≠ 64
- Session nicht gefunden / `revoked_at` gesetzt / `expires_at <= now()`
- Token nicht gefunden / revoked / expired
- Turnier `status` oder `lifecycle_state` = completed

Danach: Match muss Session-`tournament_id` **und** Session-`field_id` matchen.

---

## 7. Gleichzeitige Reset-, Start-, Abschlussoperationen

Absicherung:

1. `SELECT … FOR UPDATE` auf Match-Row  
2. `row_version` Prüfung vor Update  
3. `UPDATE … WHERE row_version = expected` (CAS)  
4. Konflikt → `40001` / „Row version conflict“

PG17 Concurrent-Suite (Auszug): concurrent scoring, finish, revoke+score, admin single reset, full-reset vs helper start/score/pause/resume/finish, concurrent field starts — **alle PASS**.

Helper-Reset folgt demselben Lock/CAS-Muster wie die übrigen Helper-Mutationen; nach erfolgreichem Reset ist Feld frei (`status ≠ live`), sodass ein neuer Start möglich ist ohne Auto-Start.

---

## 8. Offiziell beendete Spiele

```sql
IF v_match.status IS DISTINCT FROM 'live' THEN
  RAISE EXCEPTION 'Match cannot be reset from status %', …
END IF;
```

PG17: `helper reset completed denied` **PASS**.  
Completed-Reset bleibt Admin-`reset_match_result_to_unplayed`.

---

## 9. Vier Wettbewerbsmodi

RPC ist **format-agnostisch** (keine Verzweigung auf `competition_format` / Bambini / CL / Classic / Round-Robin). Mutiert ausschließlich Play-State-Spalten.

| Modus | Nachweis |
|---|---|
| Group / Classic-ähnlich | `release_7_1_helper_control.sql` Live-Reset + Pairing/Schedule-Erhalt **PASS** |
| Champions League | CL 52-Match Helper-Play + Full-Reset Struktur-Erhalt in Suite **PASS**; Helper-Reset clear-fields analog |
| Round-Robin / Bambini | keine format-spezifischen Spalten im Clear-Set; Risiko „Modus bricht“ = niedrig |

**Hinweis:** Es gibt keine vier isolierten Fixture-Suites „Helper-Reset × Modus“. Bewertung: architektonisch ausreichend; Owner-Abnahme soll Reset in den produktiven Modi stichprobenartig bestätigen.

---

## 10. Spielpläne und Ergebnisse bei Migration-Apply

Apply ändert **nur** den Function-Katalog. Bestehende `tournament_matches`-Rows (inkl. der live U7/U15-Spiele) bleiben unverändert, bis jemand die RPC **aufruft**.

---

## 11. PostgreSQL-17 Vertragstests

```
npm run test:competition-postgres
→ COMPETITION_POSTGRES_RESULT status=PASS
→ PASS 173 FAIL 0 BLOCKED 0 SKIPPED 0
→ postgres (PostgreSQL) 17.11
→ migrations.filesApplied: 91 (inkl. 20261208160000_…)
→ Dauer ~69s, disposable isolation
```

Helper-Reset-relevante Cases: Installation/Grants, live reset → unplayed, scheduled denied, completed denied, pairing/schedule preserved, field free.

---

## 12. Migrations-Dry-Run

| Methode | Status |
|---|---|
| `npx supabase status` / lokaler Stack | **BLOCKED** — Docker Desktop Engine nicht erreichbar (`dockerDesktopLinuxEngine` missing) |
| Disposable PG17 via `test:competition-postgres` | **PASS** — volle Migrationskette inkl. Ziel-Datei applied + Tests grün |

**Empfehlung vor Prod-Apply:** Owner-Freigabe → Apply ausschließlich der einen Datei auf shared Project (oder `supabase db push` scoped), danach Schema-Cache / RPC-Probe.

---

## 13. Backup und Rollback

**Vor Apply (Empfehlung):**

1. Schema-Snapshot der Function-Liste / optional `pg_dump --schema-only` (Owner/Ops).
2. Notieren: keine Datenmigration → Point-in-Time-Restore für Daten **nicht** nötig für Rollback dieser Datei allein.

**Rollback nach Apply (ohne Datenverlust):**

```sql
DROP FUNCTION IF EXISTS public.helper_reset_live_match_to_unplayed(text, uuid, integer);
```

Danach: Preview Helper-Reset-UI → wieder `PGRST202`; Admin-Reset und übrige Helper-Ops unberührt.

**Forward-Fix:** `CREATE OR REPLACE` erneut mit korrigierter Migration (nur mit neuer Freigabe).

---

## 14. Read-only Produktionsbestand + U7/U15 Live-Zustand

Abfrage: public anon client, **nur SELECT**, 2026-12-08.

### Live-Spiele gesamt auf shared DB: **2**

#### A) U7 – Küchen Schuler Cup (vormittags)

| Feld | Wert |
|---|---|
| Tournament | `a64baf91-d826-4891-a555-fbd26887c29c` · status `full` |
| Match | `5203f734-e53a-4ef7-88e3-5bb29112068a` |
| Field | `11f982ef-…` · **Feld 1** |
| Status | `live` · **paused** (`paused_at` 2026-12-08T14:45:12Z) |
| Started | 2026-12-08T14:44:59Z |
| Live-Score | 0:0 · Official `null` |
| Schedule | 2026-12-29T08:00:00Z · phase `group` · `row_version` 3 |
| Bestand Turnier | live **1** / scheduled **29** |

#### B) U15 – Kreissparkassen Next Generation Cup

| Feld | Wert |
|---|---|
| Tournament | `0ef66a53-46e4-4bdc-a142-c50f81103f9d` · status `full` |
| Match | `f7b57dbf-ff25-47b1-842d-630951805aab` |
| Field | `97b198ef-…` · **Feld 1** (Owner-Crash-Feld aus Helper-P0) |
| Status | `live` · **paused** (`paused_at` 2026-12-08T17:06:56Z) |
| Started | 2026-12-08T17:06:45Z |
| Live-Score | 0:0 · Official `null` |
| Schedule | 2026-12-27T08:00:00Z · phase `group` · `row_version` 29 |
| Bestand Turnier | live **1** / scheduled **29** |

#### Weitere U7/U15

- U7 nachmittags (`97e4202b-…`): keine Matches in public count / kein Live
- U15-Sommercup 2027: nicht als Live gemeldet

**Interpretation:** Beide Live-Matches sind Test-/Fehlstarts (0:0, paused, Turniertag in der Zukunft). **Migration-Apply setzt sie nicht zurück.** Nach Freigabe + Apply kann Owner sie per Helper-Reset (Preview) oder bestehendem Admin-Reset bereinigen.

---

## 15. Auswirkungen auf laufende Production (shared Preview/Prod DB)

| Wirkung bei Apply | Detail |
|---|---|
| Schema | Neue Function erscheint in Production **sofort** |
| Bestehende Prod-UI (main ohne Helper-Reset-Call) | **keine sichtbare Änderung** |
| Preview-Deployment mit Reset-Button | Reset wird funktional (heute: Schema-Cache-Miss) |
| Live-Matches U7/U15 | bleiben live, bis Reset bewusst aufgerufen wird |
| Spielpläne / Official Results | unverändert |
| RLS Policies / Table Grants | unverändert |
| Risiko Fehlaufruf | EXECUTE nur `service_role`; Session+Feld+live-Gate |
| Downtime | keine erwartet (Function-Create) |
| Rollback | `DROP FUNCTION` (s. §13) |

**Explizit:** Ein Migrations-Apply „nur für Preview“ ist auf diesem Projekt **nicht möglich** — Preview und Production teilen `ogopebvpojuvheimzged`.

---

## 16. Sicherer Ablauf für Reset-Owner-Abnahme (nach Freigabe)

**Voraussetzung:** ausdrückliche Migrationsfreigabe + Apply durchgeführt + Schema-Cache bestätigt.

1. **RPC-Probe:** service_role / Preview Helper-Pfad — Function gefunden (nicht PGRST202).
2. **U7 Feld 1:** Helper-Session → paused Match → **Spiel zurücksetzen** → erwartet `scheduled`, Score leer, Schedule/Pairing gleich, Feld frei, Audit `helper.reset.live_match`.
3. **U15 Feld 1:** analog.
4. **Negativ:** completed Match → Reset denied; fremdes Feld → Scope denied; nach Revoke → Session invalid.
5. **Admin-Kontrollpfad:** ein completed Testmatch (falls vorhanden) nur via Admin-Reset.
6. **Modi-Stichprobe:** je ein Live→Reset in Bambini / Classic / RR / CL (Preview-Fixtures oder bestehende Testturniere).
7. **Regression:** Start → Score → Pause → Resume → Finish unverändert; Public Standings nur bei official scores.
8. Ergebnis in `HELPER-P0-ABNAHME.md` / `ABNAHME.md` als PASS/FAIL dokumentieren.

**Nicht Teil dieses Preflights:** Apply, Merge, Prod-Frontend-Deploy, 7.1.2.

---

## 17. Gate-Zusammenfassung für Owner

| Frage | Antwort |
|---|---|
| Darf die Migration technisch freigegeben werden? | **Ja – technisch PASS** |
| Wurde sie ausgeführt? | **Nein** |
| Shared-DB-Folgen verstanden? | **Ja – Prod-Schema erhält Function sofort** |
| Datenrisiko beim Apply? | **Niedrig** (keine Row-Mutation) |
| Operatives Folge-Risiko? | U7/U15 bleiben live bis bewusster Reset; Preview Reset wird live |
| Nächster Schritt | **STOP – ausdrückliche Migrationsfreigabe abwarten** |

---

## Appendix – Nicht ausgeführt (bewusst)

- `supabase db push` / Migration apply auf `ogopebvpojuvheimzged`
- Merge PR #151
- Production Vercel Deploy
- Produktive UPDATEs auf Matches (inkl. U7/U15 Reset)
- Start Release 7.1.2
