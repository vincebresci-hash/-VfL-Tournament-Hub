# Release 7.1.1 Hotfix – Production Preflight

Stand: 2026-12-08 · **kein Merge · kein Prod-Deploy · kein Restore · kein Docker · keine weiteren Migrationen**

## Verdict

**RELEASE 7.1.1 HOTFIX – BLOCKED – ZUSÄTZLICHE MIGRATIONSFREIGABE ERFORDERLICH**

Blocker: Helfer-Zugangsgültigkeit (Session/Cookie an Admin-`token.expires_at`) erfordert prepared Migration  
`PREPARED-20261208190000_helper_token_session_bind.sql` auf shared Preview≡Prod-DB.  
Nicht produktionsbereit. Kein Merge / kein Prod-Deploy.  
Exact HEAD / CI / Preview: `470cc471815e52a2ace3de204f40faeb6b90e702` · `dpl_5kpKtKdgin8rjQH265hR4RoFTDEW` · `3is1u5sq1` READY.  
CI: CL `48147675422` · Inbox `48147675516` · E2E `48147675676` · Vercel SUCCESS.  
PDF/Bambini/Bilder Owner **PASS** (erhalten). Reset-Migration `20261208160000` **applied** (nicht erneut).  
U7/U15 Fehlstarts **nicht** auto-reset. Feature-Freeze 7.1.1.  
Details: `HELPER-ACCESS-VALIDITY.md`, `SESSION-BIND-MIGRATIONS-PREFLIGHT.md`, `SCOPE-MATRIX.md`.

## Freigegebener Umfang (ausschließlich)

1. Bambini-Workflow-Korrektur  
2. Vier wettbewerbsmodusabhängige PDF-Layoutstrategien  
3. Dynamische PDF-Seitenplanung  
4. Zugehörige Regressionstests  
5. Drei neue Turnierbilder (statische WebP + Slug-Zuordnung)  
6. Abnahme- und Release-Dokumentation  
7. Helfer-P0 public-client Field-View + fail-closed Issuance  
8. Helfer-UI Design-Finish (Smart Live Control)  
9. Spiel zurücksetzen (Helfer live/paused + Admin via 7.1G Reset-Reuse; Migration Freigabe-pflichtig)

Kein Start 7.1.2 / 7.2 / 7.3.

## Gate-Checkliste

| # | Voraussetzung | Status |
|---|---|---|
| 1 | PDF-Owner-Abnahme 6/6 | **PASS** |
| 2 | Bambini-Workflow-Owner-Abnahme | **PASS** |
| 3 | Drei Originalbilder korrekt integriert | **PASS** |
| 4 | Bestehende Turnierbilder unverändert | **PASS** |
| 5 | Technische Bildabnahme | **PASS** |
| 6 | PDF-Regressionsmatrix 14/14 | **PASS** |
| 7 | Keine Regression Bestandsfunktionen | **PASS** |
| 8 | Vollständige CI am finalen HEAD | **PASS** `470cc47` |
| 9 | Immutable Preview | **PASS** `3is1u5sq1` / `dpl_5kpKtKdgin8rjQH265hR4RoFTDEW` |
| 9b | Helfer Session↔Token Bindung (shared DB) | **BLOCKED** prepared SQL Freigabe |
| 10 | Produktions-Preflight | **PASS** (aktualisiert) |
| 11 | Keine ungeklärten kritischen Prod-Risiken | **PASS** mit Hinweis: 2 versehentliche Live-Spiele (U7/U15) Owner-Korrektur pending |
| 12 | Migrationsbedarf geklärt | **PASS** – `20261208160000` **applied**; keine weiteren Migrationen |
| 13 | Rollback-Strategie dokumentiert | **PASS** (`DROP FUNCTION` + Dump SHA) |
| 14 | Visuelle Turnierbilder Owner | **PASS** |
| 15 | PR #151 mergeable | **PASS** (Draft · MERGEABLE) |

## GitHub / Release-Umfang

| Item | Wert |
|---|---|
| Branch | `fix/release-7-1-1-hotfix-bambini-pdf-modes` |
| Draft-PR | [#151](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151) OPEN / Draft / **MERGEABLE** |
| Base | `main` |
| Prod main (stabil 7.1.1) | `537ea3ea1abdee26f2ac870dba4abebe2d0cbd8b` |
| Merge-Commit 7.1.1 Feature | `e226b6c9b7a78d8022a9b5157af2a71bd4f5b1ea` (PR #150) |
| Hotfix Exact HEAD | `857cd6abecf1aa9b6a930254557eff3d7ebc600c` (Bild-Integration `51a6ebc`) |
| Immutable Preview | https://vf-l-tournament-85wkswpf9-briefscan-s-projects.vercel.app |
| Vercel Deployment-ID | `dpl_DNWEUVvmvgUvxvGkCpDsWLYGdJh4` (Commit `857cd6a`, Ready) |
| CI note | Inbox SQL zunächst Port-Konflikt `54322` (Runner) → Re-run **PASS** |`n| CI | CL [47928929345](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47928929345) · Inbox [47928929348](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47928929348) · E2E [47928929657](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47928929657) · Vercel SUCCESS |

## Datenbank und Migrationen

Produktionsprojekt: `ogopebvpojuvheimzged`

| Prüfung | Ergebnis |
|---|---|
| Remote tip | `20261207121000` (Bambini) · davor `20261207120000` (Mannschaftsnamen) |
| Local == Remote | **PASS** (erneut 2026-12-07) |
| Hotfix benötigt neue Migration | **Nein** |
| Schema-Kompatibilität | **PASS** |
| Migration ausgeführt | **Nein** |

## Produktionsinventar (lesend, erneut 2026-12-07)

Quelle: `supabase db query --remote --read-only` (CLI-Login-Rolle) · Projekt `ogopebvpojuvheimzged`

| Daten | Status | Ist |
|---|---|---|
| Turniere (nicht archiviert) | PASS | **25** |
| Spiele gesamt | PASS | **559** (487 `scheduled` + 72 `completed`) |
| Laufende / Live-Spiele | PASS | **0** (keine `live`/`in_progress`) |
| Bewerbungen | PASS (CLI) | **290** |
| Tournament-Partner-Zuordnungen | PASS (CLI) | **110** |
| Gruppen / Felder | PASS | Felder **34** (Zählung bestätigt) |
| Public-REST ohne CLI | teilweise | Sponsor-Cup-IDs/Slugs in INVENTORY.md |
| Helfer-Tokens / Secrets | nicht offengelegt | — |

### Verbleibende Einschränkungen

| Lücke | Warum | Risiko für diesen Hotfix |
|---|---|---|
| Publishable-Key-only ohne CLI: Applications/Sponsoren | RLS | **Niedrig** – CLI-Inventar deckt Counts ab |
| E2E volle Live-Steuerung (Start/Pause/Ende) | Seed ohne startbares Match | **Niedrig** – Priority-2 Units PASS |
| Unauth. Preview-`.webp`-Fetch | Vercel SSO | **Keins** – Owner visuell PASS |
| PITR aus | Plattform-Limit | abgefedert durch Pro-Backup + frischen Dump vor Rollout |

## Backup-Status und Rollout-Vorbereitung

### Vorhandener Stand (nicht überschreiben)

| Item | Wert |
|---|---|
| Logischer Dump 7.1.1 (nicht überschreiben) | `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-1-logical-20261207-123227.dump` · SHA `BE1C2C8C…D5C6F8` |
| Logischer Dump pre Reset-Mig | `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-1-hotfix-reset-mig-20261208-183522.dump` |
| Größe / SHA-256 (Reset-Mig) | 1 306 574 B · `8F114CD3C2EAC8EE8A3F6770492EB2189E315FFA2219DFB91B74304615C5CC97` |
| Physisches Pro-Backup (pre-apply) | `2496737812` @ `2026-12-08T04:01:32.388Z` |
| PITR | **false** |
| Restore / Docker | **Nicht ausgeführt** |

### Native Backup-Vorbereitung für späteren Prod-Rollout (noch nicht ausführen)

Gleicher Prozess wie Release 7.1.1 (`PRODUCTION-RELEASE-7.1.1.md`):

1. Frischen physischen Pro-Backup-Zeitpunkt im Dashboard notieren.  
2. Native `pg_dump` 17.x custom, `--role=postgres`, `--schema=public`, **kein Docker**.  
3. Zielpfad neu datieren, z. B. `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-1-hotfix-logical-YYYYMMDD-HHMMSS.dump` (7.1.1-Dump **nicht** überschreiben).  
4. `pg_restore -l` List-Verify + SHA-256 dokumentieren.  
5. Erst danach Merge/Deploy nach ausdrücklicher Owner-Freigabe.

## Rollback-Strategie

| Item | Wert |
|---|---|
| Stabiler Prod-Stand | Release **7.1.1** · main `537ea3e` / Feature-Merge `e226b6c` |
| Prod Domain | https://vf-l-tournament-hub.vercel.app |
| Prod Deploy (7.1.1) | `8346547357` / `7eVtUHH3EyKGxvBLd58Er7zvtHcz` |
| Bevorzugt | **App-Rollback** auf dieses Production Deployment |
| DB-Spalten / Konfigurationen löschen | **Nein** |
| Hard Restore | nur mit separater Owner-Freigabe |

### Auswirkungen App-Rollback auf 7.1.1

| Bereich | Wirkung |
|---|---|
| Mannschaftsnamen / Bambini-Schema | bleiben in DB; 7.1.1-App kompatibel |
| Neue Turnierbilder | UI fällt auf gespeicherte `/ksk-u*` zurück |
| Spielpläne / Ergebnisse | unverändert |

## Geplante Produktions-Smoke-Tests (nach Freigabe; noch nicht ausführen)

### Turnierbilder
- U7 / U8 / U9 inkl. Vormittag+Nachmittag · KSK/Sommercup · Mobile  

### PDF
- Vier Modi; U8=2 · U9v=2 · U9n=2 · U10=3 · U13=3 · U15=2  

### Bambini
- Auswählen → Vorschau → Übernehmen → Speichern; keine Wertung  

### Bestand
- Mannschaftsnamen · Live · Helfer · Endrunde · RLS/RBAC  

Schreibende Tests nur in ausdrücklich autorisiertem Testturnier.

## Constraints (eingehalten)

Kein neuer Branch/PR · kein Merge · kein Prod-Deploy · keine Migration · keine Prod-Daten-/Storage-Änderung · keine U13-Feldkorrektur · Vercel-Auth nicht deaktiviert · keine Secrets offengelegt · kein Start 7.1.2.
