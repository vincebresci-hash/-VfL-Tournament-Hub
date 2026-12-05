# PRODUCTION-RELEASE 7.0.4

**Status:** GO bestätigt in Produktion  
**Datum (UTC):** 2026-12-05  
**Owner-Freigabe:** explizit erteilt (Production Release 7.0.4)  
**Owner Preview Smoke:** PASS (authentifiziert; Suche/Filter OK; P0 geschlossen)

## Identifiers

| Item | Wert |
| --- | --- |
| Expected feature tip (vor Docs) | `8658ea448b1715d895dc94d1f75a22205ac952f1` |
| Feature tip vor Merge (Docs Freigabe) | `4cf5b8aead47619ee9d40cead9d1ea8c7029ef56` |
| Feature-Code-HEAD | `2378c36ade59ce5b54e0266071724ef32220b80c` |
| Merge commit (`main`) | `9d6338f27f116f37e5b0d28ec90713d5d4e79d8a` |
| PR | [#147](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/147) (squash **nicht**; Merge-Commit, Repo-Konvention) |
| Branch | `feat/release-7-0-4-admin-usability-sommercup` |
| Prod App | https://vf-l-tournament-hub.vercel.app |
| Prod Supabase | `ogopebvpojuvheimzged` |
| GitHub Production Deployment ID | `8309786252` |
| Deploy SHA | `9d6338f27f116f37e5b0d28ec90713d5d4e79d8a` |
| Deploy state | `success` (2026-12-05T13:20:53Z) |
| Vercel deployment URL | https://vf-l-tournament-73dljdkud-briefscan-s-projects.vercel.app |

## Preflight (vor Apply)

| Check | Ergebnis |
| --- | --- |
| Tip CI @ `8658ea4` (Code-Pin) | PASS (CL Tests, PG17, Inbox SQL, dual E2E, Vercel Preview) |
| Tip CI @ `4cf5b8a` (Docs Freigabe) | PASS (gleiche Matrix erneut grün) |
| Draft → Ready | `gh pr ready 147` |
| Mergeable / Merge state | MERGEABLE / CLEAN |
| Diff `supabase/migrations` vs `origin/main` | **leer** — keine Migration |
| Unerwartete Code-Änderungen | Admin-Filter/P0-Fix, Bildbibliothek, CL-Lösch-Hinweis, Docs/Tests |
| Aktuelle Prod vor Merge | Deployment `8306823904` @ `82ce3aa` (Release 7.0.3 docs tip; Feature-Merge `0cd4ba7`) |
| Rollback-Ziel dokumentiert | App → `82ce3aa` / `0cd4ba7` / Release 7.0.3; **kein** DB-Rollback nötig |
| Owner Preview + Freigabe | PASS / ERTEILT |

## Migrations (produktiv)

**Keine.** Code-/Asset-Release only. Supabase **READ-ONLY** zur Verifikation; **kein** `db push`, **kein** Restore.

## Publish

| Schritt | Ergebnis |
| --- | --- |
| PR ready | 2026-12-05 |
| Merge | Merge-Commit `9d6338f` · 2026-12-05T13:20:16Z |
| Vercel Production | Deployment `8309786252` · state `success` · SHA `9d6338f` |

## Tip-Hinweis

Erwarteter Preflight-HEAD war `8658ea4`. Tatsächlicher Merge-Tip war `4cf5b8a` (**nur Docs**: Owner Preview PASS + Freigabe in `ABNAHME.md`). Code-HEAD unverändert `2378c36`.

## App Deploy / HTTP

| Route | HTTP |
| --- | --- |
| `/` | 200 |
| `/turniere` | 200 |
| `/turniere/u15-sommercup-2027` | 200 |
| `/turniere/u14-sommercup-2027` | 200 |
| `/turniere/u8-sommerspieltag-2027-vormittags` | 200 |
| `/turniere/quali-turnier-zum-nlz-cup` | 200 |
| `/turniere/u12-kreissparkassen-next-generation-cup` | 200 |
| `/admin` → Login | 200 |
| `/admin/login` | 200 |
| `/fuer-vereine` | 200 |
| `/sommercup-u8.webp` … `/sommercup-u9.webp` / `/nlz-cup-u13.webp` | 200 `image/webp` |

## Produktive Endabnahme-Matrix

| Bereich | Ergebnis | Hinweise |
| --- | --- | --- |
| Startseite | PASS | Brand, Nav, Aktuelle Turniere (inkl. Sommercup-Karten) |
| Turnierübersicht | PASS | Filter Status/Altersklasse; U14-Filter → 2 Treffer |
| Sommercup / Sommerspieltag Detail | PASS | U8-Sommerspieltag Detail + Asset 200 |
| NLZ Quali Detail | PASS | Seite 200; bestehende `image_url` unverändert (keine Auto-Zuweisung) |
| Public Bild-Assets | PASS | Sommercup + NLZ WebP 200 |
| Admin Login-Gate | PASS | `/admin` → Login; **keine** Session-Workflows ohne Owner-Session |
| Admin Suche/Filter (Owner Preview) | PASS | Owner authentifiziert Preview; P0 Crash geschlossen |
| CL Spielplan-Löschen-Hinweis | PASS (Code+CI) | `scheduleClearEnabled` + disabled hint in `TournamentScheduleBoard`; **kein** produktiver Löschtest |
| Desktop Browser | PASS | Prod Endabnahme |
| DB Writes / Migration | N/A | nicht ausgeführt (FORBIDDEN eingehalten) |
| Schedule-Regen / Prod-Deletes | N/A | **nicht** ausgeführt |

## Explizit nicht ausgeführt

- DB-Migration / `db push`
- Produktive Datenänderungen
- Schedule-Regeneration
- Produktive Löschtests (Spielplan/Turniere)
- Score-Änderungen
- Neue Projekte / API-Keys / Credentials
- Database Restore
- **Release 7.1 nicht gestartet**

## Rollback-Referenzen (nicht ausgeführt)

| Art | Artefakt |
| --- | --- |
| App → 7.0.3 (pre-merge `main` tip) | SHA `82ce3aa9a6201a6f7e387ffbe21d4c871b3d9c0b` · Deploy `8306823904` |
| App → 7.0.3 Feature-Merge | SHA `0cd4ba7d349dc84493c219b22112c934814b3cf9` · Deploy `8306783435` |
| DB | **kein** Rollback nötig (keine Migration); **kein** Restore |

Bei kritischem App-Fehler: Redeploy/Revert auf `82ce3aa` (oder `0cd4ba7`). **DB nicht anfassen.**

## Verdict

**PRODUKTIONS-GO bestätigt.**  
Release **7.0.4** produktiv: PR #147 gemerged (`9d6338f`), Vercel Production Deployment `8309786252` @ `9d6338f` success, Owner Preview Smoke PASS, P0 Admin-Filter-Crash geschlossen, HTTP/Endabnahme ohne kritische Regression, Forbidden eingehalten (keine Migration, keine Prod-Daten-/Löschaktionen, kein Release 7.1).
