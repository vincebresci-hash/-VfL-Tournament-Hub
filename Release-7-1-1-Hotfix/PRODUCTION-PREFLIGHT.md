# Release 7.1.1 Hotfix – Production Preflight

Stand: 2026-12-07 · read-only · **kein Merge · kein Prod-Deploy · keine Migration · kein Restore · kein Docker**

## Verdict

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – TURNIERBILDER-OWNER-ABNAHME AUSSTEHEND**

Exact HEAD `a7d0304a553308e87ce3f85d04596612beb4ff79` · Immutable Preview Ready · CI grün · visuelle Owner-Bilder ausstehend.

## Freigegebener Umfang (ausschließlich)

1. Bambini-Workflow-Korrektur  
2. Vier wettbewerbsmodusabhängige PDF-Layoutstrategien  
3. Dynamische PDF-Seitenplanung  
4. Zugehörige Regressionstests  
5. Drei neue Turnierbilder (statische WebP + Slug-Zuordnung)  
6. Abnahme- und Release-Dokumentation  

Keine zusätzlichen Features. Kein Start 7.1.2 / 7.2 / 7.3.

## Gate-Checkliste

| # | Voraussetzung | Status |
|---|---|---|
| 1 | PDF-Owner-Abnahme 6/6 | **PASS** |
| 2 | Bambini-Workflow-Owner-Abnahme | **PASS** |
| 3 | Drei Originalbilder korrekt integriert | **PASS** |
| 4 | Bestehende Turnierbilder unverändert | **PASS** (Unit + Visual-Regression lokal) |
| 5 | Technische Bildabnahme | **PASS** (lokal Prod-Build; Preview SSO blockiert unauth. Asset-Check) |
| 6 | PDF-Regressionsmatrix 14/14 | **PASS** |
| 7 | Keine Regression Bestandsfunktionen | **PASS** (Codepfad unverändert außer Display-Image) |
| 8 | Vollständige CI am finalen HEAD | **PASS** `a7d0304` |
| 9 | Immutable Preview | **PASS** `hdh4iloa2` / `dpl_4fRrbc4wFTGCMESLLR1HjzS1YTmz` |
| 10 | Produktions-Preflight | **PASS** (dieses Dokument) |
| 11 | Keine ungeklärten kritischen Prod-Risiken | **PASS** (Rest: Owner-Bilder) |
| 12 | Migrationsbedarf geklärt | **PASS** – keine neuen Migrationen |
| 13 | Rollback-Strategie dokumentiert | **PASS** |
| — | Visuelle Turnierbilder Owner | **OWNER-PENDING** |

## GitHub / Release-Umfang

| Item | Wert |
|---|---|
| Branch | `fix/release-7-1-1-hotfix-bambini-pdf-modes` |
| Draft-PR | [#151](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151) OPEN / Draft / MERGEABLE |
| Base | `main` |
| Prod main (stabil 7.1.1) | `537ea3ea1abdee26f2ac870dba4abebe2d0cbd8b` (docs nach Merge `e226b6c`) |
| Merge-Commit 7.1.1 Feature | `e226b6c9b7a78d8022a9b5157af2a71bd4f5b1ea` (PR #150) |
| Hotfix Exact HEAD | `a7d0304a553308e87ce3f85d04596612beb4ff79` (Bild-Code ab Parent `51a6ebc`) |
| Immutable Preview | https://vf-l-tournament-hdh4iloa2-briefscan-s-projects.vercel.app |
| Vercel Deployment-ID | `dpl_4fRrbc4wFTGCMESLLR1HjzS1YTmz` (Commit `a7d0304`, Ready) |
| CI | CL 47910928749 · Inbox 47910928458 · E2E 47910928550 · Vercel SUCCESS |

## Datenbank und Migrationen

Produktionsprojekt: `ogopebvpojuvheimzged`

| Prüfung | Ergebnis |
|---|---|
| Remote tip | `20261207121000` (Bambini) · davor `20261207120000` (Mannschaftsnamen) |
| Local == Remote | **PASS** (supabase migration list --linked) |
| Hotfix benötigt neue Migration | **Nein** (Bilder rein App/static) |
| Schema-Kompatibilität | **PASS** – additiv 7.1.1 bereits applied |
| Migration ausgeführt in diesem Preflight | **Nein** (Constraint) |

Falls wider Erwarten Migration nötig → **STOP** + separate Owner-Freigabe. Aktuell: nicht erforderlich.

## Produktionsinventar (lesend)

| Daten | Status | Nachweis |
|---|---|---|
| Turniere (Public REST / Übersicht) | PASS | 6 Sponsor-Cups inkl. IDs; KSK/Sommercups sichtbar |
| Teilnehmer (Public Roster wo freigegeben) | PASS (Auszug U9 in INVENTORY.md) | |
| Spiele / Gruppen / Felder (öffentliche Surfaces) | PASS teilweise | Fidelity-/Inventory-Artefakte |
| Bewerbungen | **BLOCKED** | RLS / kein Service-Role in diesem Lauf |
| Sponsoren / Partner-Zuordnungen SQL | **BLOCKED** | RLS |
| Laufende Spiele | NOT RUN (frisch); letzter Rollout: 0 Live | kein kritisches Risiko aus Hotfix-App-Only |

RLS-bedingte Inventarlücken: **kein** relevantes Produktionsrisiko für diesen App-Only-Hotfix (keine Schema-/Datenwrites). Secrets / Helfer-Tokens: nicht offengelegt.

## Backup-Status

| Item | Wert |
|---|---|
| Logischer Dump 7.1.1 | `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-1-logical-20261207-123227.dump` |
| Größe / SHA-256 | 1 223 688 B · `BE1C2C8C…D5C6F8` (Datei erneut bestätigt) |
| Physisches Pro-Backup (Stand 7.1.1 Release) | `2486821465` @ `2026-12-07T04:01:29.728Z` |
| PITR | **false** (LIMITATION, wie 7.1 / 7.1.1) |
| Restore in diesem Preflight | **Nicht ausgeführt** |
| Docker | **Nicht verwendet** |

Für späteren Prod-Rollout: bewährten nativen `pg_dump`-Prozess wie Release 7.1.1 erneut anwenden (frischer Dump empfohlen vor Merge).

## Rollback-Strategie

| Item | Wert |
|---|---|
| Stabiler Prod-Stand | Release 7.1.1 · main `537ea3e` / Feature-Merge `e226b6c` |
| Prod Domain | https://vf-l-tournament-hub.vercel.app |
| Prod Deploy (7.1.1) | `8346547357` / `7eVtUHH3EyKGxvBLd58Er7zvtHcz` |
| Bevorzugt | **App-Rollback** auf vorheriges Vercel Production Deployment |
| DB-Spalten löschen | **Nein** |
| Konfigurationen löschen | **Nein** |
| Hard Restore | nur mit separater Owner-Freigabe |

### Auswirkungen App-Rollback

| Bereich | Wirkung |
|---|---|
| Mannschaftsnamen / Bambini-Schema | bleiben in DB (bereits 7.1.1); ältere App versteht Spalten/Whitelist ggf. eingeschränkt – Rollback auf **7.1.1** App bleibt kompatibel |
| Neue Turnierbilder | verschwinden aus UI; Prod `image_url` bleibt `/ksk-u*` |
| Spielpläne / Ergebnisse | unverändert (Hotfix schreibt keine Prod-Schedules) |

## Geplante Produktions-Smoke-Tests (noch nicht ausführen)

### Turnierbilder
- U7 / U8 / U9 Sponsor-Cups korrekt; Vormittag+Nachmittag  
- KSK + Sommercup unverändert; Mobile OK  

### PDF
- Vier Modi; U8=2 · U9v=2 · U9n=2 · U10=3 · U13=3 · U15=2  

### Bambini
- Auswählen → Vorschau → Übernehmen → Speichern; keine Wertung; Uhr/Steuerung  

### Bestand
- Mannschaftsnamen · Live · Helfer · Endrunde · RLS/RBAC  

Schreibende Tests nur in ausdrücklich autorisiertem Testturnier.

## Constraints (eingehalten)

Kein neuer Branch/PR · kein Merge · kein Prod-Deploy · keine Migration · keine Prod-Daten-/Storage-Änderung · keine Turnier-ID-/Namensänderungen · keine Spielplan-Regen · keine U13-Feldkorrektur · Vercel-Auth nicht deaktiviert · keine Secrets offengelegt.
