# PRODUCTION-RELEASE 7.0.5

**Status:** GO bestätigt in Produktion  
**Datum (UTC):** 2026-12-05  
**Owner Preview Abnahme:** PASSED  
**Owner-Freigabe:** explizit erteilt (Production Release 7.0.5)

## Identifiers

| Item | Wert |
| --- | --- |
| Expected feature tip (Code) | `f228d1688155e97214e4f81de776592c905fc53a` |
| Feature tip vor Merge (Docs Freigabe) | `55bde48904b54cc7027fb3e71e7aa16078db1e32` |
| Feature-Code-HEAD | `f228d1688155e97214e4f81de776592c905fc53a` |
| Merge commit (`main`) | `d3ecfaab8d14ab19bd66ec7a5ee88d6a2f87e929` |
| PR | [#148](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/148) (squash **nicht**; Merge-Commit, Repo-Konvention) |
| Branch | `feat/release-7-0-5-juniorinnen-images` |
| Prod App | https://vf-l-tournament-hub.vercel.app |
| Prod Supabase | `ogopebvpojuvheimzged` |
| GitHub Production Deployment ID | `8315750248` |
| Deploy SHA | `d3ecfaab8d14ab19bd66ec7a5ee88d6a2f87e929` |
| Deploy state | `success` (2026-12-05T21:04:49Z) |
| Vercel deployment URL | https://vf-l-tournament-4dv56lg5m-briefscan-s-projects.vercel.app |

## Preflight (vor Apply)

| Check | Ergebnis |
| --- | --- |
| Tip CI @ `f228d16` (Code-Pin) | PASS (CL Tests, PG17, Inbox SQL, dual E2E, Vercel Preview) |
| Tip Docs Freigabe @ `55bde48` | Docs-only advance (ABNAHME Freigabe); erwartet und dokumentiert |
| Draft → Ready | `gh pr ready 148` |
| Mergeable / Merge state | MERGEABLE / CLEAN (vor Ready; nach Docs kurz UNSTABLE wegen frischer Checks) |
| Diff `supabase/migrations` vs `origin/main` | **leer** — keine Migration |
| Unerwartete Code-Änderungen | Juniorinnen Bildbibliothek + Tests/Docs/E2E; keine Migration |
| Aktuelle Prod vor Merge | Deployment `8309916549` @ `80b2e6a` (Release 7.0.4 docs tip; Feature-Merge `9d6338f` / Deploy `8309786252`) |
| Rollback-Ziel dokumentiert | App → `80b2e6a` / `9d6338f` / Release 7.0.4; **kein** DB-Rollback nötig |
| Owner Preview + Freigabe | PASSED / ERTEILT |

## Migrations (produktiv)

**Keine.** Code-/Asset-Release only. Supabase **READ-ONLY** zur Verifikation; **kein** `db push`, **kein** Restore.

## Publish

| Schritt | Ergebnis |
| --- | --- |
| PR ready | 2026-12-05 |
| Merge | Merge-Commit `d3ecfaa` · 2026-12-05T21:04:11Z |
| Vercel Production | Deployment `8315750248` · state `success` · SHA `d3ecfaa` |

## Tip-Hinweis

Erwarteter Preflight-HEAD war `f228d16`. Tatsächlicher Merge-Tip war `55bde48` (**nur Docs**: Owner Preview PASS + Freigabe in `ABNAHME.md`). Code-HEAD unverändert `f228d16`.

## App Deploy / HTTP

| Route | HTTP |
| --- | --- |
| `/` | 200 |
| `/turniere` | 200 |
| `/turniere/u11-juniorinnen-sommercup-2027` | 200 · Asset `/juniorinnen-sommercup-u11.webp` |
| `/turniere/u13-juniorinnen-sommercup-2027` | 200 · Asset `/juniorinnen-sommercup-u13.webp` |
| `/turniere/u15-sommercup-2027` | 200 · Asset `/sommercup-u15.webp` |
| `/turniere/u14-sommercup-2027` | 200 · Asset `/sommercup-u14.webp` |
| `/turniere/u8-sommerspieltag-2027-vormittags` | 200 |
| `/turniere/quali-turnier-zum-nlz-cup` | 200 · Asset `/nlz-cup-u13.webp` |
| `/turniere/u12-kreissparkassen-next-generation-cup` | 200 · Asset `/ksk-u12-card.webp` |
| `/admin` → Login | 200 |
| `/admin/login` | 200 |
| `/fuer-vereine` | 200 |
| `/juniorinnen-sommercup-u11.webp` | 200 `image/webp` (~277 KB) |
| `/juniorinnen-sommercup-u13.webp` | 200 `image/webp` (~222 KB) |
| `/sommercup-u8.webp` … `/nlz-cup-u13.webp` / `/ksk-u12.webp` / `/u11.webp` | 200 `image/webp` |

## Produktive Endabnahme-Matrix

| Bereich | Ergebnis | Hinweise |
| --- | --- | --- |
| Startseite | PASS | Brand, Nav, Aktuelle Turniere (KSK + Sommercup) |
| Turnierübersicht | PASS | Filter Status/Altersklasse; U14-Filter → 2 Treffer |
| Juniorinnen U11/U13 Detail | PASS | Seiten 200; neue Assets im Markup; Hero via `/_next/image` 960×720 (4:3) |
| Public Juniorinnen Assets | PASS | beide WebPs 200 |
| Sommercup / NLZ / KSK / Standard Assets | PASS | bestehende Bibliotheken unverändert erreichbar |
| Admin Login-Gate | PASS | `/admin` → Login; **keine** Session-Workflows ohne Owner-Session |
| Admin Suche/Filter | PASS | Owner Preview Abnahme PASSED; Unit `test:release7-0-4`/`7-0-5` CI PASS; **kein** produktiver Löschtest |
| Desktop Browser | PASS | Prod Endabnahme (read-only) |
| DB Writes / Migration | N/A | nicht ausgeführt (FORBIDDEN eingehalten) |
| Schedule-Regen / Prod-Deletes | N/A | **nicht** ausgeführt |
| Auto Image Assignment | N/A | Release liefert Picker-Bibliothek; keine produktive Zuweisungsaktion in diesem Lauf |

## Explizit nicht ausgeführt

- DB-Migration / `db push`
- Produktive Datenänderungen
- Schedule-Regeneration
- Produktive Löschtests (Spielplan/Turniere)
- Score-Änderungen
- Neue Projekte / API-Keys / Credentials
- Database Restore
- **Release 7.1 nicht gestartet / nicht implementiert**

## Rollback-Referenzen (nicht ausgeführt)

| Art | Artefakt |
| --- | --- |
| App → 7.0.4 (pre-merge `main` tip) | SHA `80b2e6acb78691bfe9bf795c53905b242c94ff33` · Deploy `8309916549` |
| App → 7.0.4 Feature-Merge | SHA `9d6338f27f116f37e5b0d28ec90713d5d4e79d8a` · Deploy `8309786252` |
| DB | **kein** Rollback nötig (keine Migration); **kein** Restore |

Bei kritischem App-Fehler: Redeploy/Revert auf `80b2e6a` (oder `9d6338f`). **DB nicht anfassen.**

## Release 7.0 Series — CLOSED

| Item | Status |
| --- | --- |
| Series | **Release 7.0 CLOSED** (Dokumentation only, nach erfolgreicher 7.0.5 Publication) |
| Letztes Patch | **7.0.5** produktiv (`d3ecfaa` / Deploy `8315750248`) |
| Release 7.1 | **nicht gestartet** — wartet auf gemeinsame Planung |
| Nächster Schritt | Joint Planning für Release 7.1 (keine Implementierung in diesem Abschluss) |

## Verdict

**PRODUKTIONS-GO bestätigt.**  
Release **7.0.5** produktiv: PR #148 gemerged (`d3ecfaa`), Vercel Production Deployment `8315750248` @ `d3ecfaa` success, Owner Preview Abnahme PASSED, Juniorinnen-Assets live, bestehende Bildbibliotheken ohne Regression, HTTP/Endabnahme ohne kritische Fehler, Forbidden eingehalten (keine Migration, keine Prod-Daten-/Löschaktionen, kein Release 7.1).  
**Release-7.0-Serie CLOSED.** Planning für 7.1 folgt separat.
