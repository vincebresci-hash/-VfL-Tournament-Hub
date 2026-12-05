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
| E2E Specs ergänzt (CI auf Draft-PR) | **READY** |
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
| Full CI + E2E | CI auf Draft-PR; lokale Unit/Build **PASS** |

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
