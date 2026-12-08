# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  

Exact HEAD: *(nach Push dieses Stands in ABNAHME gepinnt)*  

## Gesamtstatus

**RELEASE 7.1.1 HOTFIX – BLOCKED – ZUSÄTZLICHE MIGRATIONSFREIGABE ERFORDERLICH**

Blocker: Session-Bind prepared SQL auf shared Preview≡Prod-DB.  
Isolierte PG17-Tests der prepared SQL: **PASS** (Suite 180/180 inkl. Session-Bind).  
Formale Verlängerungs-Perioden: **OPEN** (keine DB-Architektur; Anzeige-00:00 geliefert).

## Fortschritt (Kurz)

| Thema | Status |
|---|---|
| Session-Bind Preflight + isolierte Tests | **PASS** / Apply **BLOCKED** |
| Countdown + Admin-Zugang UI | **PASS** |
| Mobile Kontrast Feld/Reset | **PASS** (Code) |
| Uhr 00:00 + Entscheidungspanel | **PASS** (Code) |
| Elfmeterschießen KO | **PASS** (bestehend + UI) |
| Formale Verlängerung starten | **OPEN** |
| Weitere Spiele Expand + Feldfortschritt + 2-Spalten | **PASS** (Code) |
| Reset-Migration `20261208160000` | **PASS** applied (nicht erneut) |
| PDF / Bambini / Bilder Owner | **PASS** erhalten |
| Scope-Matrix | `SCOPE-MATRIX.md` |
| Session-Bind Preflight | `SESSION-BIND-MIGRATIONS-PREFLIGHT.md` |

## Constraints

Kein Merge · kein Prod-Deploy · kein Session-Bind Apply · kein U7/U15-Reset · kein 7.1.2 · Feature-Freeze nach diesem Auftrag.
