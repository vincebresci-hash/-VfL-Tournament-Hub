# Release 7.0.4 – Abschlussbericht / Abnahme

Stand: 2026-12-05 · Branch `feat/release-7-0-4-admin-usability-sommercup`  
**Final HEAD:** `2378c36` (P0 Filter-Snapshot-Fix) · rejected RCA tip was `b05ee2e`  
**Basis:** `origin/main` = `82ce3aa` (docs tip; Feature-Merge `0cd4ba7` = Release 7.0.3)  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/147  
Vercel Preview @ Fix: https://vf-l-tournament-9adan2864-briefscan-s-projects.vercel.app/

---

## PRODUKTIONS-GO / NO-GO

### Verdict: **TECHNISCHER GO** · **PRODUKTIONS-NO-GO** (wartet auf Owner-Freigabe)

P0 Client-Crash auf `/admin/turniere` nach Filter-/Suche-Interaktion ist **behoben** (CI grün inkl. neuer Regression).  
Feature-Inhalt (Admin-Filter, Sommercup/NLZ, CL-Lösch-Hinweis) bleibt erhalten.  
**Expliziter Abnahme-Blocker (unattended Preview):** Cursor-IDE-Browser trifft Vercel SSO-Wall – authentifizierter Preview-Filter-Smoke muss vom Owner mit bestehender Session erfolgen.  
**Nicht ausgeführt** (Hard Forbidden): kein Merge, kein Prod-Deploy, keine produktiven Daten-/Image-Änderungen, keine Schedule-Regeneration, keine Prod-Migration, keine produktiven Löschtests.

Draft-PR **bleibt Draft**, bis der Owner ausdrücklich freigibt. Rollback-Ziel: Release **7.0.3** (`0cd4ba7`).

---

## Root-Cause – „This page couldn't load“ nach Filter-Interaktion (P0)

### Urteil (korrekt)

**Anwendungsbug in `TournamentsAdminBoard`:** `useSyncExternalStore`-`getSnapshot` (`readStoredFilters`) hat nach dem ersten Filter-Write jedes Mal ein **neues Objekt** aus `JSON.parse`/`parseStoredAdminTournamentFilters` zurückgegeben. React 19 verlangt referenzielle Stabilität; Verstoß → Client-Exception → Next.js Error-/Recovery-UI („This page couldn't load“).

Die frühere RCA „Vercel SSO / Cursor-only“ (`4b4546e` / `b05ee2e`) ist **zurückgewiesen**: Owner-Repro zeigt voll geladene Admin-Liste (25/31 Turniere) und Crash erst **nach** Suche/Filter – also nach erfolgreicher App-Hydration, nicht SSO.

### Stacktrace / Mechanismus

```
Error: The result of getSnapshot should be cached to avoid an infinite loop
  at checkIfSnapshotChanged (react-dom client)
  at TournamentsAdminBoard (useSyncExternalStore → readStoredFilters)
  at … /admin/turniere
```

Ablauf:

1. Initial: leeres `sessionStorage` → Snapshot = `DEFAULT_ADMIN_TOURNAMENT_FILTERS` (stabile Referenz) → Seite rendert OK.
2. User tippt Suche / ändert Filter → `writeStoredFilters` schreibt JSON in `sessionStorage` + Event.
3. Nächster `getSnapshot`-Aufruf: `parseStoredAdminTournamentFilters(raw)` erzeugt **jedes Mal ein neues Objekt**.
4. React Consistency-Check (`Object.is(prev, getSnapshot())`) schlägt fehl → Throw → schwarze Error-Page.

### Fix

- Neues Modul `src/lib/admin-tournament-filters-store.ts`: Snapshot-Cache keyed by raw storage string; `writeAdminTournamentFilters` aktualisiert Cache mit derselben Referenz.
- `TournamentsAdminBoard` nutzt nur noch Store-API.
- Regressionstest: naive `parseStored*` ≠ gleiche Referenz; Store-`getSnapshot` nach Write **Object.is-stabil**.
- CI: `test:release7-0-4` in Champions-League-Tests; Playwright `release-7-0-4-admin-usability.spec` in Release-7-E2E (inkl. `pageerror`-Guard).

### Warum E2E den Bug verfehlt hat

| Lücke | Detail |
| --- | --- |
| Workflow `release-7-e2e.yml` | lief **nicht** `release-7-0-4-admin-usability.spec.ts` (nur design-polish / 7.0 / 7.0.1 / CL-full) |
| Unit-Suite | prüfte Filter-Logik, aber **nicht** `getSnapshot`-Referenzstabilität |
| Falsche RCA | SSO-Wall bei unauthentifiziertem Cursor-Browser überdeckte den echten Client-Crash nach Login |

### Auth-Limitation (unattended)

Lokales `.env.local` hat nur öffentliche Supabase-Keys – **keine** `E2E_ADMIN_*`. Authentifizierte Preview-Regression im Cursor-Browser ggf. SSO-/Session-abhängig → **expliziter Abnahme-Blocker**, falls Owner-Session nicht durchgereicht wird. Fix ist dennoch durch Unit-Repro + CI-E2E (isoliertes Admin) abgesichert.

### Konsequenz

- App-Fix erforderlich und geliefert (Filter-Features bleiben).  
- Frühere „kein Anwendungsbug“-Aussage ungültig.  
- GO erst nach frischem CI-Grün + Owner-Freigabe / Preview-Smoke nach Deploy dieses Tips.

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
| Suche, Filter solo+kombiniert, Sort, freie Plätze, Archiv, Zähler, Reset, Persistenz, Mobile | **PASS** (Unit inkl. getSnapshot-Stabilität; E2E Spec jetzt in CI) |
| Kein Client-Crash nach Filter-Write (`useSyncExternalStore`) | **PASS** (Regressionstest + Store-Cache-Fix) |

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
| `test:release7-0-4` | **PASS** 5/5 (inkl. getSnapshot-Stabilität) |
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

### CI-Matrix (Tip `2378c36` – Filter-Snapshot-Fix)

| Check | Ergebnis | Link |
| --- | --- | --- |
| Type check, lint, build and Node CL tests | **PASS** (inkl. `test:release7-0-4` 5/5) | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47513489353/job/145653806342 |
| Disposable PostgreSQL 17 | **PASS** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47513489353/job/145653806487 |
| Local Supabase inbox SQL | **PASS** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47513489350 |
| e2e (PR) | **PASS** 7m1s inkl. `release-7-0-4-admin-usability` D+M | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47513489341 |
| e2e (push) | **PASS** 8m51s | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47513484555 |
| Vercel Preview | **PASS** deploy `2378c36` | https://vf-l-tournament-9adan2864-briefscan-s-projects.vercel.app/ |

Vorheriger Tip `b05ee2e` enthielt den P0-Crash + falsche SSO-RCA. Tip `2378c36` ersetzt beides.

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
