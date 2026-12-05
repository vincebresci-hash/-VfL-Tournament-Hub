# Release 7.0.3 – Abschlussbericht / Abnahme

Stand: 2026-12-05 · Branch `fix/release-7-0-3-knockout-consistency`  
**Tip HEAD (CI-verifiziert):** `d9511b78548ed2233107a9d7e83fae753b2a8fd4` — CL/PG17/E2E/Vercel **PASS**  
**Feature-Code-HEAD:** `cdea0c1b86748ac826e4f4352e6383b831c8ba04`  
**Inbox-SQL-Nachweis:** Feature-HEAD `cdea0c1` (danach nur Docs)  
Basis: `origin/main` = `773371e` (enthält 7.0.2 Merge `c808a6b`)  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/146  
Hinweis: Nachfolgende reine Docs-Commits ändern das Verdict nicht; Gate-Nachweis bleibt Tip `d9511b7` + Feature `cdea0c1`.

---

## PRODUKTIONS-GO / NO-GO

### Verdict: **TECHNISCHER GO** · **PRODUKTIONS-NO-GO** (wartet auf Owner-Freigabe)

Release 7.0.3 ist **technisch freigabefähig** (Code-Hotfix only).  
**Nicht ausgeführt** (bewusst, Hard Forbidden): kein Merge, keine Prod-Migration (auch keine vorhanden), kein Prod-Deploy, keine Datenänderungen.

Draft-PR **bleibt Draft**, bis der Owner ausdrücklich freigibt.

---

## Fehlerursache

`assessScheduleConsistency` bewertete KO-Spiele nur über Team-/Seed-Felder und ignorierte gültige Winner-/Loser-Feeder (`next_match_id` / `loser_next_match_id` + Slot). False Positives auf späteren KO-Runden (SF/Finale/Platz 3 bzw. Top-16-Folgerunden).

## Fix

Siehe `SOFTWARE-FIX.md`. Feeder-Erkennung spiegelt `knockout-bracket-view.ts`; jede Seite separat; echte Fehler (fehlend / ungültig / zyklisch / widersprüchlich) bleiben. **Keine** pauschale Warnungs-Unterdrückung.

## Prod FP Proof (READ-ONLY)

| Turnier | Alt | Neu |
| --- | ---: | ---: |
| U12 | 8 | **0** |
| U14 | 4 | **0** |
| U15 | 4 | **0** |
| U16/U17 | 4 | **0** |

Nachweis: `PROD-KO-PROOF.md`, `PROD-KO-CONSISTENCY-COMPARE.json`.  
Methode: `npx supabase db query --remote --read-only` + lokaler Check. **Keine Writes, kein Regen.**

---

## Test-Ergebnis-Matrix

| Check | Ergebnis | Nachweis |
| --- | --- | --- |
| Typecheck / Lint / Build / Node CL | **PASS** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47499674164 (@ Tip `d9511b7`) |
| Disposable PostgreSQL 17 | **PASS** | same run (@ Tip `d9511b7`) |
| Inbox SQL Integration | **PASS** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47470572210 (@ Feature-HEAD `cdea0c1`; danach nur Docs) |
| Release 7.0 Browser-E2E | **PASS** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47499669907 (@ Tip `d9511b7`) |
| `test:schedule-consistency` | **PASS** 18/18 | lokal + CI |
| Prod KO compare READ-ONLY | **PASS** 8/4/4/4 → 0 | `PROD-KO-PROOF.md` |
| Vercel Preview | **PASS** | https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/3Jio6TBCaDsTwQAUHG7dYZzS15nP · Preview https://vf-l-tournament-8f2owadks-briefscan-s-projects.vercel.app (@ Tip `d9511b7`) |
| Desktop / Mobile Screenshots | **PASS** | `screens/` (Bracket Desktop/Mobile + Live/Schedule aus E2E) |
| Migrationen | **leer** | `git diff origin/main -- supabase/migrations` |

### Screenshots (E2E Artifact)

| Datei | Inhalt |
| --- | --- |
| `screens/full-09-public-bracket-desktop.png` | Öffentlicher KO-Baum Desktop |
| `screens/full-10-public-bracket-mobile.png` | Öffentlicher KO-Baum Mobile |
| `screens/full-08-graphical-tournament-bracket.png` | Grafischer Turnierbaum |
| `screens/full-D3-protected-schedule-knockout.png` | Geschützter KO-Spielplan |
| `screens/01-desktop-livecenter.png` / `02-mobile-live-page.png` | Live Desktop/Mobile |

---

## Migrationen

**Keine.** Code-Hotfix only.

## Forbidden (eingehalten)

- Keine produktiven Datenänderungen
- Keine Schedule-Regeneration / Score-Änderungen
- Keine Normannia-Re-Korrektur
- Kein Merge / Prod-Deploy ohne Freigabe
- Kein Start von Release 7.1

## Rollback (App)

Bei Bedarf: Revert auf `origin/main` @ `773371e` / Production Release 7.0.2. Keine DB-Rollback nötig (keine Migration).

## Nächster Schritt

**Warten auf ausdrückliche Produktions-Freigabe.** Bis dahin: Draft-PR offen, kein Merge, kein Deploy.
