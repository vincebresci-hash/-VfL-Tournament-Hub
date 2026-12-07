# Release 7.1.1 – Production Release Abschlussbericht

Stand: 2026-12-07, ~12:45 +01:00  
Owner-Produktionsfreigabe: **erteilt** (ausschließlich Backup, beide Migrationen, Merge PR #150, Prod-Deploy, kontrollierte Smoke-Tests)  
U13-Spielfeldkorrektur: **ausdrücklich ausgeschlossen** · nicht ausgeführt  
Release 7.1.2: **nicht begonnen**

## Verdict

**RELEASE 7.1.1 – PRODUKTIV – OWNER-FUNKTIONSTESTS AUSSTEHEND**

Technischer Rollout (Backup → Migration → Merge → Deploy → lesende Smoke) **PASS**.  
Schreibende Owner-Tests (Mannschaftsnamen speichern/reset, Bambini speichern, Admin-PDF-Seitenzahlen SSO, Endrunden-Generator an Entwürfen) bleiben **OWNER-PENDING**.

---

## Identitäten

| Item | Wert |
|------|------|
| Owner-Freigabe | 2026-12-07 (Produktionsentscheidung) |
| Feature HEAD | `d0ca75b0f68e529275ed08f33802a5e5288407db` |
| Finaler PR HEAD | `c655d32a707e0a1ebf893c0bd6ae54875a4ecd36` |
| Merge-Commit | `e226b6c9b7a78d8022a9b5157af2a71bd4f5b1ea` |
| PR | [#150](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150) **MERGED** |
| Prod-Branch | `main` @ `e226b6c` |
| Vercel Production Deployment | `8346547357` / `7eVtUHH3EyKGxvBLd58Er7zvtHcz` |
| Immutable Prod URL (Deploy) | https://vf-l-tournament-j5ztpwdxo-briefscan-s-projects.vercel.app |
| Produktionsdomain | https://vf-l-tournament-hub.vercel.app |
| Supabase Prod | `ogopebvpojuvheimzged` |

CI am PR-HEAD `c655d32` (vor Merge): Type/Lint/Build/CL **PASS** · PG17 **170/170** · Inbox **18/18** · E2E **PASS** · Vercel Preview **PASS**.

---

## Phase 2 – Frisches Backup

| Item | Wert |
|------|------|
| Pfad | `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-1-logical-20261207-123227.dump` |
| Erstellt | 2026-12-07T12:32:27+01:00 (mtime meta) |
| Größe | **1 223 688** Bytes |
| SHA-256 | `BE1C2C8CE55A400CF101BBFEB5CD1EA3FF7D6C02617B77CBA763AC4628D5C6F8` |
| Tool | natives `pg_dump` 17.11 custom · `--role=postgres` · `--schema=public` · **kein Docker** |
| `pg_restore -l` | **PASS** · TOC **743** · TABLE DATA **46** |
| Tabellen (Auszug) | `tournaments`, `applications`, `tournament_external_teams`, `tournament_matches`, `tournament_groups`, `tournament_fields`, `partners`, `tournament_partners`, `secure_access_tokens`, Inbox/RBAC/… |
| Grenzen | kein `auth`/`storage`-Binary/Realtime-Partitionen; Storage-Objekte separat (Counts unten) |
| Physisches Pro-Backup | `2486821465` @ `2026-12-07T04:01:29.728Z` |
| PITR | **`false`** |
| Lokaler Full-Restore-Lab | **BLOCKED** (lokaler Postgres-Dienst akzeptiert keine TCP-Verbindungen) — List-Verify **PASS** |

Vorheriges 7.1-Dump **nicht** überschrieben.

---

## Phase 3/4 – Bestand vor/nach Migration

### Vor Apply (lesend)

| Metrik | Wert |
|--------|------|
| Turniere | 31 (25 nicht archiviert) |
| Bewerbungen | 289 (206 accepted) |
| Externe Mannschaften | 101 |
| Spiele | 589 |
| Mit Ergebnis / completed | 72 / 72 |
| Live-Spiele | **0** |
| Gruppen / Felder | 30 / 34 |
| Partner / Tournament-Partner | 14 / 110 |
| Helper-Tokens / aktive Sessions | 0 / 0 |
| Storage objects | avatars 5 · club-logos 195 · inbox-attachments 11 (**211**) |
| Migrationsstand | remote tip `20261206125000` (7.1) |

Live-Betrieb: **kein** laufendes Spiel → Rollout-Risiko niedrig.

### Dry-Run vor Apply

Genau 2 pending:

1. `20261207120000_release_7_1_1_participant_display_name.sql`  
2. `20261207121000_release_7_1_1_bambini_competition_format.sql`

### Apply

Beide Migrationen auf `ogopebvpojuvheimzged` angewendet (`supabase db push --linked --yes`).

### Schema-Nachweise

| Prüfung | Ergebnis |
|---------|----------|
| `applications.display_name` text NULL | **PASS** |
| `applications.display_name_manual_override` bool NOT NULL default false | **PASS** |
| gleiche Spalten auf `tournament_external_teams` | **PASS** |
| `tournament_public_roster` 12 OUT inkl. display_name* · SECURITY DEFINER · `search_path=public` | **PASS** |
| EXECUTE anon/authenticated | **PASS** (service_role ohne EXECUTE — wie GRANT) |
| CHECK inkl. `bambini` | **PASS** |
| `save_competition_configuration` Whitelist enthält `bambini` | **PASS** |
| History `20261207120000` + `20261207121000` | **PASS** |
| Dry-Run danach `upToDate=true` | **PASS** |
| display_name Backfill | **0** gesetzt / **0** override true (kein Backfill) |
| `competition_format='bambini'` Turniere | **0** (keine unbeabsichtigte Umstellung) |

### Bestand nach Apply

Turniere 31 · Applications 289 · External 101 · Matches 589 · completed 72 · live 0 — **unverändert** gegenüber Vorher.

Abwärtskompatibilität zu 7.1-App: additive Spalten + erweiterter CHECK · **PASS** (7.1-App bleibt lesefähig).

---

## Phase 5/6 – Merge & Deploy

| Schritt | Ergebnis |
|---------|----------|
| Draft entfernt | **PASS** |
| Merge #150 | **PASS** → `e226b6c` |
| Vercel Production | **PASS** READY · SHA `e226b6c` |
| Domain `vf-l-tournament-hub.vercel.app` | **PASS** HTTP 200 (/, /live, /turniere, Live U15/U13) |
| Kritische 500 / Hydration in öffentlichen Responses | **nicht beobachtet** |
| Sicherheitslockerungen | **keine** |

---

## Phase 7 – Smoke

### 7.1 Teilnehmer (lesend)

| Prüfung | Status |
|---------|--------|
| Live U15: 11 Mannschaften sichtbar, Logos/Sponsoren, Tabelle, KO | **PASS** |
| Live U13: 18 Mannschaften sichtbar, 61 Spiele, 3 Courts, Top-16 KO | **PASS** |
| Live U8 vormittags | **NOT RUN / erwartet** — `live_published=false` → öffentliches Live 404 |
| Keine Schema-Platzhalter / Orphan-Warnungen auf Live U15/U13 | **PASS** (keine beobachtet) |
| Mannschaftsnamen speichern/reset/reload | **OWNER-PENDING** (kein autorisiertes Schreib-Testturnier) |

### 7.2 Bambini

| Prüfung | Status |
|---------|--------|
| Schema erlaubt `bambini` | **PASS** |
| Unit/CI Scoring-Guards & Format | **PASS** |
| Speichern/Laden in Prod-UI | **OWNER-PENDING** |

### 7.3 PDF

| Prüfung | Status |
|---------|--------|
| Agent Fidelity / Matrix vor Deploy (U8=2, U13=3, U15=2) | **PASS** (Release-Artefakte) |
| Owner Preview-Abnahme PDF | **PASS** (vor Freigabe) |
| Prod Admin-Export Seitenzählung (SSO) | **OWNER-PENDING** |

### 7.4 Endrundenplanung

| Prüfung | Status |
|---------|--------|
| Unit Feldmatrix / Konflikte (14 Tests) | **PASS** |
| Prod-Neugenerierung | **NOT RUN** (verboten) |
| Live U13 Beobachtung (lesend) | HF parallel 17:30 auf KSK+Scaffidi; Finale 17:40 KSK + Platz3 17:40 Scaffidi — **keine** Änderung durch dieses Release |

### 7.5 Mobile Live

| Prüfung | Status |
|---------|--------|
| Owner Preview Mobile | **PASS** |
| Prod Live U15/U13 lädt, Teams/Spielplan/Tabelle/KO/Sponsoren | **PASS** (Browser) |
| Horizontal-Overflow Messung Android-Gerät | **OWNER-PENDING** |

### 7.6 Release-7.1 Bestand

Schreibende Steuerung/Helfer an realen Turnieren: **NOT RUN** (keine Freigabe). Lesende Live/Öffentlichkeit: **PASS**.

---

## Rollback-Referenz

| Maßnahme | Status |
|----------|--------|
| Additive Migrationen belassen bei App-Rollback | empfohlen |
| Keine Spalten-/Override-Löschung | verbindlich |
| Hard Restore | nur nach separater Owner-Freigabe; Dump SHA oben; physisches Backup `2486821465` |
| App-Rollback Ziel | vorheriges Prod `48953aa` / Deploy-Linie 7.1 — **Hinweis:** neu gespeicherte `bambini`-Formate / Overrides wären für reine 7.1-UI ggf. unvollständig sichtbar |

---

## Owner-Testlinks (Produktion)

Base: `https://vf-l-tournament-hub.vercel.app`

1. Teilnehmer U15: `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d?bereich=teilnehmer`  
2. Spielplan U15: `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan`  
3. U8-PDF: `/admin/turniere/64711cf5-f026-43a5-bd8c-d4b9cbe88e8d/spielplan/pdf` — Soll **2** Seiten  
4. U13-PDF: `/admin/turniere/23050efa-5b9a-442b-bd73-5210c696beb4/spielplan/pdf` — Soll **3** Seiten  
5. U15-PDF: `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan/pdf` — Soll **2** Seiten  
6. Mobile Live U15: `/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d`  
7. Mobile Live U13: `/live/23050efa-5b9a-442b-bd73-5210c696beb4`  
8. Bambini-Konfiguration: `/admin/turniere/neu` (oder geeignetes Testturnier)

Schreibtests bitte nur in einem ausdrücklich geeigneten Testturnier.

---

## Bekannte Einschränkungen

- PITR aus; logischer Dump deckt `public` ab, nicht Full-Cluster/Auth/Storage-Binaries.  
- U8 vormittags Live nicht veröffentlicht → öffentliches Live 404 (vorbestehend).  
- U13-Korrekturvorschlag bleibt separat (`U13-KORREKTURVORSCHLAG.md`).  
- Kein autorisiertes Prod-Schreib-Testturnier für Agent → Owner-PENDING.

## Constraints eingehalten

Kein U13-Feld-Fix · keine Spielplan-Neugenerierung · keine Ergebnis-/Zeitänderungen · kein neues Supabase-Projekt · kein Hard Restore · kein Docker · keine Security-Lockerungen · kein 7.1.2+.
