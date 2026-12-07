# Release 7.1.1 – Production Preflight

Stand: 2026-12-07, ~12:10 +01:00 · **READ-ONLY**  
Owner Preview-Abnahme: **BESTANDEN / PASS** (PDF + Mobile)  
Mannschaftsnamen-Speichern: **nicht vollständig testbar** (Migration ausstehend) — erwartet  
Kein Restore · keine Migration · kein Merge · kein Deploy · keine produktiven Mutationen

## Entscheidung

| Entscheidung | Votum |
|--------------|-------|
| **Produktions-Preflight** | **GO – BEREIT ZUR AUSDRÜCKLICHEN PRODUKTIONSFREIGABE** |
| Merge Draft PR #150 | **NO-GO** ohne Owner-Produktionsfreigabe |
| Prod-Migrationen (`2026120712*`) | **NO-GO** ohne Owner-Produktionsfreigabe |
| Prod-Deploy | **NO-GO** ohne Owner-Produktionsfreigabe |
| U13 Endrunden-Korrektur | **NO-GO** ohne separate Owner-Freigabe (Vorschlag only) |

**Preflight GO ≠ Produktionsfreigabe.** STOP — wartet auf ausdrückliche Owner-Produktionsfreigabe.

### Owner-Gegenprüfung (GitHub, 2026-12-07)

Owner hat Preflight-Bericht, Abnahmedoku und Draft PR #150 direkt auf GitHub verifiziert:

| Prüfung | Owner-Ergebnis |
|---|---|
| Owner-Abnahme PDF und Mobile | **PASS** |
| Teilnehmeranzeige | **PASS** |
| GitHub Actions am Commit `26d1f7a` | **3/3 erfolgreich** |
| PostgreSQL 17 | **170/170 PASS** laut Preflight |
| Inbox SQL | **18/18 PASS** laut Preflight |
| Migration-Dry-Run | Genau 2 ausstehend |
| Backup | Vorhanden, Stand 07.12. 05:01 MEZ (`2486821465`) |
| Mannschaftsnamen / Bambini speichern | Nach Migration testen |
| PR-HEAD nach Docs tip | `eaf8c6c` · Docs-only Drift nach `26d1f7a` |
| Merge / Prod-Migration / Prod-Deploy | **nicht ausgeführt** |
| Release 7.1.2 | **gestoppt** |
| U13-Spielfeldkorrektur | **nicht** Bestandteil dieser Freigabe |

### Zusätzliche Absicherung vor Ausführung (Owner)

PITR ist deaktiviert; physisches Backup von 05:01 MEZ deckt spätere Prod-Änderungen nicht ab. Vor Apply daher verbindlich:

1. Frischen Backup- und Migrationsstand erneut prüfen  
2. **Frischen logischen Dump** (nativ, ohne Docker) unmittelbar vor Migration erzeugen  
3. Dump erst nach **Wiederherstellbarkeitsprüfung** als vollständig abgesichert werten  

### Kurzfazit

- Exact tip / CI HEAD: `26d1f7a5333aefe89b0c7fb9787a9ad96b47ac93` (Docs tip danach; Feature `d0ca75b`).
- Draft PR [#150](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150) · OPEN · **Draft** · **MERGEABLE** · **CLEAN**.
- `origin/main` = Release **7.1** (`48953aa` tip; Merge PR #149 `51f3f45`).
- CI am Exact HEAD: Type/Lint/Build/CL, Disposable PG17 **170/170**, Inbox SQL, E2E, Vercel — alle **PASS**.
- Pending Prod-Migrationen: **genau 2** (remote leer); Dry-Run bestätigt Reihenfolge.
- Pro-Backups: **8** physische COMPLETED; neuestes `2486821465` @ `2026-12-07T04:01:29.728Z`; **PITR=false**.
- Docker: **nicht** verwendet (PGDG in CI; native Backup-Pfad wie 7.1).
- Preview ≈ Prod-DB (`ogopebvpojuvheimzged`) → **keine** Testmigration dort.

---

## Phase 1 – Owner-Abnahme (dokumentiert)

| Thema | Owner-Ergebnis |
|---|---|
| PDF-Darstellung (Admin-Export) | **PASS** |
| Mobile Darstellung | **PASS** |
| Teilnehmer-P0 Load | **PASS** (bereits zuvor) |
| Mannschaftsnamen bearbeiten/speichern | **BLOCKED** bis Prod-Migration — erwarteter Zustand |
| Bambini speichern/laden in Preview | **BLOCKED** bis Prod-Migration — erwarteter Zustand |

Preview (Docs tip `26d1f7a`): https://vf-l-tournament-l7bklsiyn-briefscan-s-projects.vercel.app  
Feature-Preview (PDF-Fix `d0ca75b`): https://vf-l-tournament-nbfbjwqyc-briefscan-s-projects.vercel.app

---

## Phase 2 – Exact HEAD / CI

| Item | Wert |
|------|------|
| Branch | `feat/release-7-1-1-live-mobile-pdf-polish` |
| Exact tip | `26d1f7a5333aefe89b0c7fb9787a9ad96b47ac93` |
| Feature-Commit (PDF + Endrundenfelder) | `d0ca75b0f68e529275ed08f33802a5e5288407db` |
| Tip vs Feature | Docs-only nach Feature; **kein** Code-Drift |
| `origin/main` | `48953aa` (7.1 Abschlussbericht) |
| Merge-base feature↔main | `48953aa` |

### CI Exact HEAD (`26d1f7a`) — alle SUCCESS

| Gate | Run | Ergebnis |
|------|-----|----------|
| Type check / lint / build / Node CL | [47804417223](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47804417223) | SUCCESS |
| Disposable PostgreSQL 17 | Job in 47804417223 | SUCCESS · **PASS 170 FAIL 0** · migrations applied: **90** |
| Inbox SQL Integration | [47804417362](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47804417362) | SUCCESS · **18 passed, 0 failed** |
| Release 7.0 E2E | [47804417197](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47804417197) | SUCCESS |
| Vercel Preview | Deployment `8345511831` / `53dWPjAgUa7RS7Ef6tj18XZjyznx` | SUCCESS |

Lokale Zusatzchecks (Preflight-Tag): `test:display-name-bambini-711` 8/8 · `test:team-names` 6/6 · `test:live-display-name` 1/1 · `test:cl-ko-timetable` 14/14 · `test:pdf-layout` 11/11.

---

## Phase 3 – Migrationen (vollständig geprüft)

### Reihenfolge (verbindlich)

1. `20261207120000_release_7_1_1_participant_display_name.sql`
2. `20261207121000_release_7_1_1_bambini_competition_format.sql`

### Inhalt / Risiko

| Migration | Wirkung | Risiko |
|---|---|---|
| display_name | Additive Spalten auf `applications` + `tournament_external_teams`; Roster RPC 10→12 OUT | niedrig; kein Backfill; IDs/Logos/Matches unberührt |
| bambini | CHECK-Erweiterung + Whitelist-Patch `save_competition_configuration` | niedrig; bestehende Formate unverändert |

### Abwärtskompatibilität zu produktiver 7.1

| Aspekt | Status |
|---|---|
| Additive Spalten | **PASS** |
| CHECK nur erweitert | **PASS** (enger → weiter) |
| Roster OUT-Breite | **PASS** (Clients selektieren namentlich) |
| Bestehende Turniere/Ergebnisse mutiert? | **nein** |
| 7.1-App nach Schema-Apply | liest neue Spalten nicht → weiter lauffähig; Speichern von Overrides/Bambini erst mit 7.1.1-App |

### Isolierte Anwendung (nicht Prod)

| Nachweis | Ergebnis |
|---|---|
| Disposable PG17 CI | 90 Migrationen inkl. beide 7.1.1 · **PASS 170/170** |
| Inbox SQL CI | beide Dateien `… ok` · final `tournament_public_roster` 12-Spalten-Assert **ok** · Harness **18/18** |
| Unit display_name / Bambini / Schema-Fallback | **PASS** |

### Prod-Stand (READ-ONLY)

Projekt: `ogopebvpojuvheimzged` · Production · Postgres 17.x

| Probe | Ergebnis |
|---|---|
| `migration list --linked` | remote bis `20261206125000`; **`20261207120000` / `20261207121000` remote leer** |
| `db push --dry-run --linked` | Would push **genau diese 2** · `dryRun=true` · **nichts angewendet** |
| `display_name` auf applications/external_teams | **fehlen** (nur `profiles.display_name` vorhanden) |
| `tournaments_competition_format_check` | nur `round-robin \| groups-knockout \| champions-league` — **ohne** `bambini` |
| `schema_migrations` ≥ 20261207 | **leer** |

---

## Phase 4 – Backup & Rollback

### Physische Pro-Backups

| Item | Wert |
|------|------|
| Region | `eu-central-1` |
| Anzahl | **8** · alle `COMPLETED` · `is_physical_backup=true` |
| Neuestes | id **`2486821465`** @ **`2026-12-07T04:01:29.728Z`** |
| PITR | **`pitr_enabled=false`** (LIMITATION, wie 7.1) |

### Logischer Dump (nativ, ohne Docker)

| Item | Wert |
|------|------|
| Pfad | `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-logical-20261206-192029.dump` |
| Größe | 1 132 663 B |
| Zeitpunkt | 2026-12-06T19:20:38+01:00 (Release-7.1-Preflight) |
| Coverage-Gap | seit Dump + seit physischem Backup `2486821465` können neue Prod-Daten existieren |

### Rollback-Strategie (PREPARE ONLY)

| Failure | App | DB |
|---------|-----|-----|
| Migration mid-apply | App bleibt auf 7.1 | Nicht halb-migriert lassen; Forward-fix bevorzugt |
| Migrate OK, Deploy fail | Redeploy Prod 7.1 Commit/`48953aa`-Linie | Additive Schema belassen (7.1-App kompatibel) |
| Deploy OK, Runtime fail | Soft-Rollback App auf 7.1 | Schema belassen; Overrides/Bambini ungenutzt harmlos |
| Hard Restore physisches Backup | nur mit Owner-Freigabe | **Warnung:** verliert alle Daten seit Backup-Zeitpunkt |

U13-Spielplan: **keine** automatische Korrektur im Release-Pfad; siehe `U13-KORREKTURVORSCHLAG.md`.

---

## Phase 5 – Empfohlene Ausführungsreihenfolge (nach Freigabe)

Owner-bestätigte Reihenfolge:

1. Frischen Backup- und Migrationsstand prüfen (inkl. frischer logischer Dump + Restore-Check)  
2. Die beiden Migrationen für Mannschaftsnamen und Bambini anwenden  
3. Datenbankschema kontrollieren (Spalten, CHECK inkl. `bambini`, Roster 12 OUT)  
4. PR #150 mergen und Produktion deployen  
5. Mannschaftsnamen, Bambini, Teilnehmer, Live-Seite und PDF in Produktion testen  

U13-Spielfeldkorrektur bleibt **außerhalb** dieser Freigabe.

---

## Phase 6 – PASS/FAIL/BLOCKED Matrix

| Check | Status | Notes |
|-------|--------|-------|
| Owner Preview PDF + Mobile | **PASS** | bestätigt |
| CI Exact HEAD alle Gates | **PASS** | `26d1f7a` |
| PG17 170/170 inkl. 90 Migrationen | **PASS** | disposable, kein Docker Daemon nötig in CI (PGDG) |
| Inbox 7.1.1 Migration apply + Roster assert | **PASS** | lokale disposable Supabase in CI |
| Unit Mannschaftsnamen + Bambini | **PASS** | inkl. Schema-Fallback |
| Abwärtskompatibilität zu 7.1 | **PASS** | additiv |
| Prod-Migrationsstand lesend | **PASS** | 7.1 applied; 7.1.1 pending |
| Dry-Run | **PASS** | genau 2 pending; nichts angewendet |
| Backup aktuell | **PASS** | `2486821465` heute 04:01Z |
| PITR | **BLOCKED/N/A** | false |
| Logical dump frisch für 7.1.1 | **LIMITATION** | 7.1-Dump vorhanden; Gap dokumentiert |
| Testmigration auf Prod/Preview | **NOT RUN** | verboten |
| U13 Feldkorrektur | **NOT RUN** | Vorschlag only |
| Mannschaftsnamen/Bambini Prod-Smoke | **NOT RUN** | nach Freigabe |

---

## Residual / nach Freigabe

- Ausdrückliche Owner-Freigabe für Merge + Migration + Deploy  
- Post-Deploy-Smoke (siehe Auftrag)  
- Optional: frischer logischer Dump unmittelbar vor Apply  
- U13 Endrunden-Korrektur bleibt separates Ticket  

## Constraints

Kein Merge · keine Prod-Migration · kein Prod-Deploy · kein Restore · kein 7.1.2 · keine vorzeitige Produktionsausführung ohne Freigabe.
