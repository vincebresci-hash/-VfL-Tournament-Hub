# Release 7.0.5 – Abschlussbericht / Abnahme

Stand: 2026-12-05 · Branch `feat/release-7-0-5-juniorinnen-images`  
**Basis:** productive Release 7.0.4 `origin/main` = `80b2e6a` (docs tip; Feature-Merge `9d6338f`)  
**Scope:** Juniorinnen Sommercup 2027 Bildbibliothek (U11/U13)  
**Hard Forbidden bis Owner-Freigabe:** kein Merge, kein Prod-Deploy, keine DB-Migration, keine produktiven Daten-/Image-Zuweisungen, kein Start von Release 7.1

---

## PRODUKTIONS-GO / NO-GO

### Verdict: **TECHNISCHER GO** · **OWNER-FREIGABE AUSSTEHEND** → **NO-GO für Merge/Prod**

Entwicklung + Draft-PR abgeschlossen. CI-/Unit-Gate lokal grün. Publication nur nach expliziter Owner-Freigabe.

| Gate | Status |
| --- | --- |
| Basis SHA `80b2e6a` / Merge `9d6338f` verifiziert | **PASS** |
| Neue Kategorie + stabile IDs | **PASS** |
| Optimierte WebPs 1448×1086 (4:3), &lt; 300 KB | **PASS** |
| Keine Auto-Zuweisung / keine DB-Migration | **PASS** |
| Standard / KSK / Sommercup / NLZ unverändert | **PASS** |
| Admin Filter getSnapshot-Regression (7.0.4) | **PASS** |
| Unit `test:release7` / `design` / `7-0-4` / `7-0-5` | **PASS** |
| `npm run build` | **PASS** |
| E2E Specs ergänzt (CI auf Draft-PR) | **FIX** (s. CI-Failure unten) |
| Owner Preview / Freigabe | **AUSSTEHEND** |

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
| Full CI + E2E | **IN REPAIR** — Failure run `47528009037`, Fix gepusht, Fresh-CI pending |

### CI-Failure + Fix (2026-12-05)

| Feld | Wert |
| --- | --- |
| Failed run | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47528009037 |
| Job / Step | `e2e` · Release 7.0.5 Juniorinnen Sommercup gallery |
| Spec | `e2e/release-7-0-5-juniorinnen.spec.ts:114` |
| Assertion | `locator('[data-card-juniorinnen-sommercup="true"]').first()` visible on `/` |
| Desktop + Mobile | beide **FAIL** (Timeout 10s, element not found) |
| Vorherige Steps | Unit/Build/7.0/7.0.1/7.0.4 **PASS**; `/turniere` Card-Check im Spec war erreicht |

**Root Cause:** Startseite zeigt nur `FEATURED_TOURNAMENT_LIMIT` (4) Karten (`active` zuerst, dann Datum aufsteigend). Init-Seed + CI-Seed füllen Sept–Dez 2026. Das E2E-Turnier mit Datum `2027-07-25` und Status `coming-soon` erscheint auf `/turniere`, aber **nicht** in den Featured-Slots auf `/`. Kein Juniorinnen-Feature-Bug — Testannahme falsch.

**Fix:** E2E legt das Turnier mit Datum `2026-08-15` und Status `active` an, damit Start + Übersicht den `data-card-juniorinnen-sommercup`-Marker zuverlässig rendern. Feature-Code unverändert.

### Screenshots

- `Release-7-0.5/screens/juniorinnen-fixture.html`
- `Release-7-0.5/screens/r705-juniorinnen-both-desktop.png`
- `Release-7-0.5/screens/r705-juniorinnen-both-tablet.png`
- `Release-7-0.5/screens/r705-juniorinnen-both-mobile.png`

---

## Rollback (App only)

- Redeploy / Revert auf Release **7.0.4** (`80b2e6a` / `9d6338f`)
- **Kein** DB-Rollback nötig (keine Migration, keine Prod-Datenänderung)

---

## Freigabe-Hinweis

Nach erfolgreicher Publication von 7.0.5 wird die Release-7.0-Serie geschlossen — **erst nach Owner-Freigabe**, nicht in diesem Entwicklungs-Schritt.
