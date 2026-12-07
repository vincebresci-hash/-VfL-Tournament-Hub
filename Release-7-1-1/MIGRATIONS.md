# Release 7.1.1 – Migrationsübersicht

**Status:** Dateien im Repo · **keine** Anwendung auf Produktion oder shared Preview-DB ohne Owner-Freigabe.

## Reihenfolge

1. `supabase/migrations/20261207120000_release_7_1_1_participant_display_name.sql`  
2. `supabase/migrations/20261207121000_release_7_1_1_bambini_competition_format.sql`

Abhängigkeit: Bambini-Migration hängt nicht von `display_name` ab; Reihenfolge nach Timestamp beibehalten.

## 1) Mannschaftsnamen (`…display_name…`)

| Objekt | Änderung |
|---|---|
| `applications` | `+ display_name text`, `+ display_name_manual_override boolean NOT NULL DEFAULT false` |
| `tournament_external_teams` | gleiche Spalten |
| `tournament_public_roster(text)` | DROP + recreate mit 12 OUT-Spalten (inkl. display_name*) |

- Kein Backfill bestehender Namen  
- Keine Änderung von IDs, Club-Namen, Logos, Matches, Ergebnissen  
- RLS/RBAC unverändert (SECURITY DEFINER Roster wie zuvor; Spalten nur additiv)

**App-Rollback nach Migration:** Release 7.1 liest die neuen Spalten nicht → weiterhin funktionsfähig. Schreiben neuer Overrides erst mit 7.1.1-App. Unmigrierte Preview: Schema-Fallback-Reads (Owner PASS) + Speichern BLOCKED mit Hinweis.

## 2) Bambini-Modus (`…bambini…`)

| Objekt | Änderung |
|---|---|
| `tournaments.competition_format` CHECK | erweitert um `'bambini'` |
| `save_competition_configuration(...)` | Whitelist um `'bambini'` (in-place REPLACE der Funktionsdefinition, falls vorhanden) |

- Kein Backfill; bestehende Turniere unverändert  
- Legacy-Inferenz über ageGroup/playFormat bleibt im App-Code

**App-Rollback:** 7.1 kennt `bambini` nicht in UI/Whitelist; CHECK erlaubt den Wert in der DB, 7.1 würde ihn ggf. nicht speichern/anzeigen. Keine Datenzerstörung.

## Abwärtskompatibilität zu produktiver 7.1

| Aspekt | Bewertung |
|---|---|
| Additive Spalten | ja |
| CHECK-Erweiterung | ja (enger → weiter) |
| RPC-Signatur Roster | OUT-Breite 10→12 — Client 7.1 selektiert namentlich / ignoriert Extra → OK |
| Bestehende Daten mutiert? | nein |
| Öffentliche Schreibrechte | unverändert |
| Shared Preview = Prod-DB? | **Annahme ja** (`ogopebvpojuvheimzged`) → **keine** Testmigration dort |

## Isolierte Tests

Ausgeführt gegen disposable PostgreSQL 17 / CI Inbox (nicht Prod) am Exact HEAD `26d1f7a`:

| Nachweis | Ergebnis |
|---|---|
| Disposable PG17 · 90 Migrationen inkl. beide 7.1.1 | **PASS 170/170** ([47804417223](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47804417223)) |
| Inbox: apply `…120000` + `…121000` ok · Roster 12-Spalten-Assert | **PASS** ([47804417362](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47804417362)) |
| Unit display_name / Bambini / Schema-Fallback | **PASS** (`test:display-name-bambini-711` 8/8) |

## Prod Dry-Run (2026-12-07, read-only)

`npx supabase db push --dry-run --linked` → würde **nur** die zwei 7.1.1-Dateien pushen · `dryRun=true` · **nichts angewendet**.  
Remote-Historie endet bei `20261206125000` (Release 7.1). Schema-Probes: keine `applications.display_name*`; CHECK ohne `bambini`.

Vollständiger Preflight: `PRODUCTION-PREFLIGHT-7.1.1.md`.
