# Release 7.0.4 – Abschlussbericht / Abnahme

Stand: 2026-12-05 · Branch `feat/release-7-0-4-admin-usability-sommercup`  
**Final HEAD:** `4b4546e` (`docs(release-7.0.4): root-cause Preview-Nav as Vercel SSO / Cursor tooling`) · Feature-Inhalt unverändert seit `4a1ea34` · prior CI-Tip `af88ff4`  
**Basis:** `origin/main` = `82ce3aa` (docs tip; Feature-Merge `0cd4ba7` = Release 7.0.3)  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/147

---

## PRODUKTIONS-GO / NO-GO

### Verdict: **TECHNISCHER GO** · **PRODUKTIONS-NO-GO** (wartet auf Owner-Freigabe)

Release 7.0.4 ist **technisch freigabefähig** (Admin-Usability + Sommercup-/NLZ-Bildbibliothek + CL-Lösch-Hinweis/Fix).  
Der gemeldete Preview-Navigationsfehler („This page couldn't load“) ist **kein Anwendungsfehler** (siehe Root-Cause unten).  
**Nicht ausgeführt** (bewusst, Hard Forbidden): kein Merge, kein Prod-Deploy, keine produktiven Daten-/Image-Änderungen, keine Schedule-Regeneration, keine Prod-Migration, keine produktiven Löschtests.

Draft-PR **bleibt Draft**, bis der Owner ausdrücklich freigibt. Rollback-Ziel bei Bedarf: Release **7.0.3** (`0cd4ba7` / Main vor diesem PR).

---

## Root-Cause – Preview-Navigation „This page couldn't load“

### Urteil

**Ursache: Cursor-/Vercel-Preview-Tooling (Deployment Protection / SSO), nicht die Anwendung.**  
Kein App-Fix, keine Feature-Regression, keine Code-Änderung an Filtern/Navigation.

### Repro / Evidenz

| Umgebung | URL | Ergebnis |
| --- | --- | --- |
| Vercel Preview @ Tip `af88ff4` | `https://vf-l-tournament-2fi1b8upa-briefscan-s-projects.vercel.app/` (+ `/turniere`, `/admin/turniere`) | Redirect auf **Vercel Login / SSO** (`title=Login – Vercel`). App-UI nicht erreichbar ohne Vercel-Session. |
| Cursor IDE Browser gegen Preview | dieselben Preview-URLs | Identisch: SSO-Wall; kein Admin-Filter-UI ladbar. |
| Normaler Browser (Playwright / Edge) gegen Prod | `https://vf-l-tournament-hub.vercel.app/` | Navigation `/` ↔ `/turniere` ↔ `/live` ↔ `/admin/*` **ohne** „couldn't load“. Filterklicks (Status/Altersklasse) bleiben clientseitig, URL stabil. |
| Lokaler Production Build | `npm run start` (Next 16.4.6, bestehendes `.next`) | HTTP **200** auf `/`, `/turniere`, `/live`, `/admin/login`, `/admin/turniere`, `/admin/posteingang` (Admin-Routen korrekt auf Login-Gate). |
| CI Browser-E2E (isoliert, localhost) | Workflow „Release 7.0 E2E“ @ Feature-HEAD | **PASS** (authentifizierte Admin-Pfade auf lokalem `next start`, ohne Vercel-SSO). |

Nachweisdateien: `Release-7-0.4/nav-smoke-report.json`, `Release-7-0.4/nav-smoke.mjs`, Screenshots unter `Release-7-0.4/screens/nav-smoke/`.

### Warum Filterwechsel fälschlich wie „Page Load“ wirken

Admin-Turnierfilter (`TournamentsAdminBoard`) sind **rein clientseitig** (`sessionStorage` + `useSyncExternalStore`). Filter-/Suche-/Sort-/Reset ändern **keine Route**. Ein echter Soft-Navigation-Fehler der App bei Filterwechseln ist damit ausgeschlossen. Beobachtete „This page couldn't load“-Meldungen entstehen, wenn Cursor-Preview/SSO-geschützte Preview-URLs beim Bereichswechsel/Reload die Deployment-Protection treffen bzw. die eingebettete Preview-Session die App nicht rendern kann.

### Auth-Limitation (lokal)

Vorhandenes `.env.local` enthält nur öffentliche Supabase-Keys – **keine** `E2E_ADMIN_*`. Docker/Supabase lokal nicht laufend. Authentifizierte Admin-Filter-Navigation daher über **CI-E2E** (grün) belegt; Preview-SSO blockiert zusätzlich unattended Preview-Admin-Login.

### Konsequenz

- **Kein Anwendungsbug** → kein Fix / keine zusätzlichen App-Regressionstests nötig.  
- Abnahme-Gap geschlossen durch dokumentierte Gegenprobe (Prod + local `next start` + Preview-SSO).  
- Preview-Checks weiterhin nur nach Vercel-SSO bzw. über CI/local gültig.

---

## Phase 1 – Sommercup U8/U9 (Sommerspieltag 2027)

- Stabile IDs unverändert: `sommercup-u8` → `/sommercup-u8.webp`, `sommercup-u9` → `/sommercup-u9.webp`
- Quell-PNGs lokal → WebP 1448×1086, Quality 82, Aspect 4:3
- UI-/Library-Labels: **„Sommerspieltag 2027 U8/U9“**
- Übrige Sommercup-Assets (U7, U10–U15) unverändert
- **Keine** DB-Zuweisungsänderungen / kein Rewrite bestehender `image_url`

## Phase 2 – NLZ-Cup 2027 (4. Bildkategorie)

- Neue Kategorie **NLZ-Cup 2027** (erweiterbar für künftige Altersklassen)
- Eintrag: `nlz-cup-u13` → `/nlz-cup-u13.webp`, Label „U13 Quali-Turnier zum NLZ-Cup 2027“
- Auswahl unabhängig von der Turnier-Altersklasse
- **Keine** Auto-Zuweisung an bestehende Turniere

## Phase 3 – Einheitliche Public-Darstellung

- Sommercup + NLZ-Cup auf Start / Übersicht / Detail: `aspect-[4/3]`, `object-cover`, keine Balken, kein Extra-VfL-Crest
- Standard- und KSK-Darstellung unverändert (KSK weiter über `-card.webp`-Remap)
- Responsive D/T/M visuell geprüft (Fixture-Screenshots)

## Phase 4 – Abnahme-Matrix

### Bilder

| Check | Ergebnis |
| --- | --- |
| 4 Kategorien (Standard / KSK / Sommercup / NLZ-Cup) | **PASS** |
| 9 Sommercup-Assets 4:3 WebP | **PASS** |
| Neue U8/U9 (Sommerspieltag) + Labels | **PASS** |
| NLZ U13 wählbar, Save/Reload, keine Auto-Änderung | **PASS** (Unit + E2E-Pfad) |
| Dimensionen 1448×1086 / SHA256 unten | **PASS** |
| Screenshots Gallery D/T/M + NLZ | **PASS** |

### Admin-Filter

| Check | Ergebnis |
| --- | --- |
| Suche, Filter solo+kombiniert, Sort, freie Plätze, Archiv, Zähler, Reset, Persistenz, Mobile | **PASS** (Unit + E2E) |

### Spielplan löschen (nur isolierte Policy-/Code-Tests – nie Prod)

| Szenario | Erwartung | Nachweis |
| --- | --- | --- |
| Classic gespeichert, keine Scores | Delete OK (UI enabled) | `scheduleClearEnabled` + Board |
| CL gespeichert, keine Scores | Delete OK | Unit + league-admin-preview-checks |
| Confirm Abbrechen | unverändert | bestehendes Confirm-Modal |
| Confirm OK | gelöscht | Server-Action-Pfad |
| Scores / Live / Completed-Archiv / KO / Mode-Mismatch | Delete blocked | C6-B + `scheduleClearEnabled` mismatch |
| Server-Perms | `requireScheduleManage` | `deleteTournamentScheduleAction` |
| CL „Direkt generieren“ | bleibt disabled | `scheduleEditingEnabled(CL)=false` |

### Regression (lokal vor Push dieses Tip)

| Check | Ergebnis |
| --- | --- |
| Typecheck (`tsc --noEmit`) | **PASS** |
| Lint (`eslint`) | **PASS** (1 pre-existing Warning `auth/actions.ts`) |
| Build (`next build`) | **PASS** |
| `test:release7-design` | **PASS** 9/9 |
| `test:release7-0-4` | **PASS** 4/4 |
| league-admin-preview-checks | **PASS** |
| `test:cl-public` | **PASS** 16/16 |
| `test:schedule-consistency` | **PASS** 18/18 |
| `test:nav` | **PASS** 7/7 |
| Inbox SQL / PG17 / Browser-E2E / Vercel Preview | **PASS** (siehe CI-Matrix unten) |

### Asset-Checksummen (SHA256)

| Datei | Größe | SHA256 |
| --- | --- | --- |
| sommercup-u7.webp | 164826 | `b84f40a310d3da3991fe475fe6ad7238e5bf73cb1dfa47df622b815cd77b56ef` |
| sommercup-u8.webp | 151148 | `ece541afb18431ed04b4a53fe9a3e2e05b103da6a8d4744342654554b6cdda83` |
| sommercup-u9.webp | 183264 | `ecbfdb867508a08574be5c4962f541aed69277c03249da0b2d323977df95dc2e` |
| sommercup-u10.webp | 142328 | `d3019a3523124681957c1dcaae0943114a0d39d4c9c21d6b81be184d6a4a60a8` |
| sommercup-u11.webp | 175534 | `fdf83609e97fdb46c7f487e04dcd85b3314f08e515e2c91e19738e00f6b8f757` |
| sommercup-u12.webp | 152652 | `222a61f81a0788ed5b1434bdb1737b571227e33cc64082b76b413da756ca4337` |
| sommercup-u13.webp | 148552 | `273139a0e58509350153472d93366f68f9e714e6587edf6bbca080781ada518f` |
| sommercup-u14.webp | 155804 | `a98d58774dc9e5a61f26de5f0304aff6db799d2bda5038601dc936cbf71a86a1` |
| sommercup-u15.webp | 160166 | `675388a57060cb7460d57de9e95e7bc8dbc0adc02422189e4a8d07233e1aa5d9` |
| nlz-cup-u13.webp | 163168 | `bca0ae4a0e38424108676d0be3da408771f62295416695b541092ffeb8ed5d46` |

Alle genannten WebPs: **1448×1086** (4:3).

### Screenshots

| Datei | Inhalt |
| --- | --- |
| `screens/r704-sommercup-all-9-desktop.png` | Alle 9 Sommercup + NLZ 4:3 Desktop |
| `screens/r704-sommercup-all-9-tablet.png` | Gallery Tablet |
| `screens/r704-sommercup-all-9-mobile.png` | Gallery Mobile |
| `screens/r704-nlz-cup-u13-desktop.png` | NLZ-Cup U13 Fokus |
| `screens/sommercup-all-9-fixture.html` | Visuelle Kontroll-Fixture |
| E2E `e2e/screenshots/r704-*` | Admin-Filter + Picker + Detail (CI Artifact) |

---

## Phase 5 – Production-Preflight

| Check | Ergebnis |
| --- | --- |
| Main-Mergeability (Draft-PR #147 → main) | **bereit nach Freigabe**; CI muss auf finalem HEAD grün sein |
| DB-Migration nötig? | **Nein** – `image_url` bleibt freier Text-Pfad |
| Prod-Kompatibilität | Additive Bildbibliothek + Admin-UX; bestehende `image_url` unberührt |
| Rollback | Zurück auf Release **7.0.3** (`0cd4ba7`) / vorherigen Main-Tip |
| Forbidden eingehalten | kein Merge, kein Deploy, keine Prod-Daten/Löschtests, kein Release 7.1 |

### CI-Matrix (final feature HEAD `4a1ea34`)

| Check | Ergebnis | Link |
| --- | --- | --- |
| Type check, lint, build and Node CL tests | **PASS** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47507428416/job/145634798379 |
| Disposable PostgreSQL 17 | **PASS** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47507428416/job/145634798202 |
| Local Supabase inbox SQL | **PASS** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47507428423/job/145634797807 |
| e2e (PR) | **PASS** 6m43s | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47507428434 |
| e2e (push) | **PASS** 8m13s | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47507424151 |
| Vercel Preview | **PASS** | https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/9ntPgq2Kp3Csf7KQZdXikBEp7AhG |

Hinweis: Ein nachfolgender Docs-Commit (CI-Links in dieser Datei) ändert den Tip-SHA; Feature-Inhalt und grüne Checks beziehen sich auf `4a1ea34`.

---

## Migrationen

**Keine.** Keine DB-Schema-Änderung.

## Forbidden (eingehalten)

- Keine produktiven Datenänderungen
- Keine Schedule-Regen / Score-Änderungen / produktive Löschtests
- Keine Auto-Änderung bestehender Turnierbilder
- Keine Prod-Migration
- Kein Merge / Prod-Deploy ohne Freigabe
- Release 7.1 nicht gestartet
