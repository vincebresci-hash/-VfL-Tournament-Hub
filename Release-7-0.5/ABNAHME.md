# Release 7.0.5 – Abschlussbericht / Abnahme

Stand: 2026-12-05 · Branch `feat/release-7-0-5-juniorinnen-images`  
**Basis:** productive Release 7.0.4 `origin/main` = `80b2e6a` (docs tip; Feature-Merge `9d6338f`)  
**Tip (Code):** `f228d1688155e97214e4f81de776592c905fc53a`  
**Scope:** Juniorinnen Sommercup 2027 Bildbibliothek (U11/U13)  
**Forbidden eingehalten:** keine DB-Migration, keine produktiven Daten-/Image-Zuweisungen, keine Schedule-Änderungen, kein Start von Release 7.1, keine neuen Keys

---

## PRODUKTIONS-GO / NO-GO

### Verdict: **PRODUKTIONS-GO** · Owner-Freigabe **ERTEILT** · Owner Preview Abnahme **PASSED**

| Gate | Status |
| --- | --- |
| Basis SHA `80b2e6a` / Merge `9d6338f` verifiziert | **PASS** |
| Tip `f228d16` verifiziert | **PASS** |
| Neue Kategorie + stabile IDs | **PASS** |
| Optimierte WebPs 1448×1086 (4:3), &lt; 300 KB | **PASS** |
| Keine Auto-Zuweisung / keine DB-Migration | **PASS** |
| Diff `supabase/migrations` vs `origin/main` | **leer** |
| Standard / KSK / Sommercup / NLZ unverändert | **PASS** |
| Admin Filter getSnapshot-Regression (7.0.4) | **PASS** |
| Unit `test:release7` / `design` / `7-0-4` / `7-0-5` | **PASS** |
| `npm run build` | **PASS** |
| Full CI + E2E @ `f228d16` | **PASS** |
| PR #148 mergeable / CLEAN | **PASS** |
| Owner Preview Abnahme | **PASSED** |
| Owner Production-Freigabe 7.0.5 | **ERTEILT** (explizit) |

---

## Final Production-Preflight (2026-12-05)

| Check | Ergebnis |
| --- | --- |
| HEAD tip | `f228d16` |
| `origin/main` ancestor of tip | **PASS** (`80b2e6a`) |
| Ahead/behind vs main | 2 / 0 |
| Mergeable / Merge state | MERGEABLE / CLEAN |
| Draft-PR | #148 (vor Ready) |
| Migrations-Diff | **keine** |
| Aktuelle Prod vor Merge | Deployment `8309916549` @ `80b2e6a` (docs tip); Feature-Merge Deploy `8309786252` @ `9d6338f` |
| Rollback-Ziel | App → Release **7.0.4** `80b2e6a` / `9d6338f`; **kein** DB-Rollback |
| Prod HTTP `/` + `/turniere` | 200 |
| Owner Preview + Freigabe | PASSED / ERTEILT |

### CI @ tip `f228d16` (SUCCESS)

| Workflow | Run | Ergebnis |
| --- | --- | --- |
| Champions League Tests (Typecheck/Lint/Build/Node + PG17) | [47530240605](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47530240605) | **PASS** |
| Inbox SQL Integration | [47530240723](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47530240723) | **PASS** |
| Release 7.0 E2E | [47530240704](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47530240704) | **PASS** |
| Release 7.0 E2E (push) | [47530236107](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47530236107) | **PASS** |
| Vercel Preview | [EHm3VBMBJJYGrMmv19cpMMbngymp](https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/EHm3VBMBJJYGrMmv19cpMMbngymp) | **PASS** |

---

## Lieferumfang

### Quellen (lokal, nicht committed)

Verifiziert vor Verarbeitung (User nannte WebP; lokal lagen **PNG** vor):

| Quelldatei | Ergebnis |
| --- | --- |
| `public/U11 Juniorinnen Sommercup 2027.png` | 1448×1086 → `juniorinnen-sommercup-u11.webp` |
| `public/U13-Juniorinnen-Sommercup 2027.png` | 1448×1086 → `juniorinnen-sommercup-u13.webp` |

Quell-PNGs via `.gitignore` ausgeschlossen (wie KSK/Sommercup/NLZ).

### Registry / Picker

| Feld | Wert |
| --- | --- |
| Kategorie | `juniorinnen-sommercup` · Label **Juniorinnen Sommercup 2027** |
| ID / Src U11 | `juniorinnen-sommercup-u11` → `/juniorinnen-sommercup-u11.webp` |
| Label U11 | U11 Juniorinnen – Sommercup 2027 |
| ID / Src U13 | `juniorinnen-sommercup-u13` → `/juniorinnen-sommercup-u13.webp` |
| Label U13 | U13 Juniorinnen – Sommercup 2027 |
| Auswahl | unabhängig von Altersklasse |
| Auto-Assign | **nein** |

### Darstellung (Start / Übersicht / Detail)

- Einheitlich `aspect-[4/3]` + `object-cover`
- Keine Letterbox-/Schwarzbalken
- Kein Extra-VfL-Crest (`isBrandedSeriesTournamentImageSrc`)
- Originale unverändert übernommen (nur WebP-Optimierung Quality 78)
- Standard / KSK / Sommercup / NLZ-Cup unberührt

---

## Abnahme-Matrix

| Check | Ergebnis |
| --- | --- |
| Beide Bilder im Admin-Picker | **PASS** (Unit + E2E Spec) |
| Select → Save → Reload Persistenz | **PASS** (E2E Spec) |
| Desktop / Tablet / Mobile Visual | **PASS** (`screens/r705-juniorinnen-both-*.png`) |
| Regression bestehende Bildbibliotheken | **PASS** |
| Regression Admin Suche/Filter getSnapshot | **PASS** (`test:release7-0-4` + `test:release7-0-5`) |
| Full CI + E2E @ `f228d16` | **PASS** |
| Owner Preview Abnahme | **PASSED** |
| Owner Production-Freigabe | **ERTEILT** |

### CI-Failure + Fix (historisch, behoben)

| Feld | Wert |
| --- | --- |
| Failed run | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47528009037 |
| Job / Step | `e2e` · Release 7.0.5 Juniorinnen Sommercup gallery |
| Spec | `e2e/release-7-0-5-juniorinnen.spec.ts:114` |
| Assertion | `locator('[data-card-juniorinnen-sommercup="true"]').first()` visible on `/` |
| Root Cause | Startseite zeigt nur `FEATURED_TOURNAMENT_LIMIT` (4) Karten; E2E-Turnier mit Datum `2027-07-25` / `coming-soon` nicht featured |
| Fix @ `f228d16` | E2E legt Turnier mit Datum `2026-08-15` und Status `active` an; Feature-Code unverändert |
| Re-CI | alle Workflows **PASS** |

### Screenshots

- `Release-7-0.5/screens/juniorinnen-fixture.html`
- `Release-7-0.5/screens/r705-juniorinnen-both-desktop.png`
- `Release-7-0.5/screens/r705-juniorinnen-both-tablet.png`
- `Release-7-0.5/screens/r705-juniorinnen-both-mobile.png`

---

## Rollback (App only)

- Redeploy / Revert auf Release **7.0.4** (`80b2e6a` / `9d6338f`)
- Prod vor Merge: Deployment `8309916549` @ `80b2e6a` · Feature-Merge `8309786252` @ `9d6338f`
- **Kein** DB-Rollback nötig (keine Migration, keine Prod-Datenänderung)

---

## Produktive Publication (2026-12-05)

| Item | Wert |
| --- | --- |
| PR | [#148](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/148) MERGED |
| Merge SHA | `d3ecfaab8d14ab19bd66ec7a5ee88d6a2f87e929` |
| Vercel Production Deploy | `8315750248` @ `d3ecfaa` · **success** |
| Prod Endabnahme | **PASS** (HTTP + Browser read-only; siehe `PRODUCTION-RELEASE-7.0.5.md`) |
| Juniorinnen Assets | `/juniorinnen-sommercup-u11.webp` + `/juniorinnen-sommercup-u13.webp` · 200 |
| Bestehende Bildbibliotheken | **PASS** (Sommercup / NLZ / KSK / Standard) |
| Admin Suche/Filter | Owner Preview **PASSED**; Login-Gate OK; **keine** Prod-Deletes |
| Verdict | **PRODUKTIONS-GO bestätigt** |

## Freigabe / Serie

- Owner Preview Abnahme: **PASSED**
- Owner Production-Freigabe Release **7.0.5**: **ERTEILT** (explizit)
- Release-**7.0**-Serie: **CLOSED** (Dokumentation only, nach erfolgreicher 7.0.5 Publication)
- Release **7.1**: **nicht gestartet** — gemeinsame Planung als nächster Schritt (warte auf weitere Anweisung)
