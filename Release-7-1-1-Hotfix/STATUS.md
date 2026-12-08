# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  

**Exact HEAD:** `470cc471815e52a2ace3de204f40faeb6b90e702`  
**Immutable Preview:** https://vf-l-tournament-3is1u5sq1-briefscan-s-projects.vercel.app  
**Vercel Deployment:** `dpl_5kpKtKdgin8rjQH265hR4RoFTDEW` · READY · Commit `470cc47`  
**Branch alias:** https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app  

## Gesamtstatus

**RELEASE 7.1.1 HOTFIX – BLOCKED – ZUSÄTZLICHE MIGRATIONSFREIGABE ERFORDERLICH**

Blocker: Session-Bind prepared SQL auf shared Preview≡Prod-DB (`ogopebvpojuvheimzged`).  
CI am Exact HEAD: **PASS** (CL + Inbox + E2E + Vercel).  
Isolierte PG17-Tests inkl. Session-Bind: **PASS** (Suite 180/180).  
Formale Verlängerungs-Perioden: **OPEN** (keine DB-Architektur; Anzeige-00:00 geliefert).  
Feature-Freeze für Release 7.1.1 nach diesem Auftrag.

## CI Exact HEAD `470cc47`

| Check | Run | Ergebnis |
|---|---|---|
| Type check / lint / build / Node CL | [48147675422](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48147675422) | PASS |
| Disposable PostgreSQL 17 | [48147675422](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48147675422) | PASS |
| Inbox SQL | [48147675516](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48147675516) | PASS |
| Release 7.0 E2E | [48147675676](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48147675676) | PASS |
| Vercel Preview | `dpl_5kpKtKdgin8rjQH265hR4RoFTDEW` | PASS / READY |

## Fortschritt (Kurz)

| Thema | Status |
|---|---|
| Session-Bind Preflight + isolierte Tests | **PASS** / Apply **BLOCKED** |
| Countdown + Admin-Zugang UI | **PASS** |
| Mobile Kontrast Feld/Reset | **PASS** (Code + CI) |
| Uhr 00:00 + Entscheidungspanel | **PASS** (Code + CI) |
| Elfmeterschießen KO | **PASS** (bestehend + UI) |
| Formale Verlängerung starten | **OPEN** |
| Weitere Spiele Expand + Feldfortschritt + 2-Spalten | **PASS** (Code + E2E) |
| Reset-Migration `20261208160000` | **PASS** applied local=remote (nicht erneut) |
| PDF / Bambini / Bilder Owner | **PASS** erhalten |
| Scope-Matrix | `SCOPE-MATRIX.md` |
| Session-Bind Preflight | `SESSION-BIND-MIGRATIONS-PREFLIGHT.md` |

## Migrationsstand (shared DB, lesend)

- Remote tip: `20261208160000` (= local tip unter `supabase/migrations/`)
- Prepared Session-Bind `…190000` **nicht** in `supabase/migrations/` und **nicht** remote
- Keine weiteren pending Auto-Migrationen

## Constraints

Kein Merge · kein Prod-Deploy · kein Session-Bind Apply · kein U7/U15-Reset · kein 7.1.2 · Feature-Freeze.

**STOP – Migrationsfreigabe / finale Owner-Abnahme abwarten.**
