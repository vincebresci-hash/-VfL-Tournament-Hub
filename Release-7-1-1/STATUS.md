# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  
**TECHNISCHER GO:** **NICHT** — Feature-Erweiterung + Migrationsabhängigkeit + Mobile-Owner offen

## Code-Stand (dieses Tip)

| Bereich | Stand |
|---------|--------|
| Mobile P0 (`2ca12ea`) | erhalten |
| PDF U15/U8 2 Seiten (`6b03475`) | erhalten; Matrix PASS |
| Mannschaftsnamen-Bearbeitung | implementiert (UI + Action + Resolver); **DB-Migration erforderlich** |
| Expliziter Bambini-Modus | implementiert (Format + Guards + PDF/Nav); **DB-Migration erforderlich** |

## Architektur

Siehe `Release-7-1-1/ARCHITECTURE-TEAM-NAME-BAMBINI.md`.

Migrationen (Datei only, **keine Prod-Ausführung**):

- `supabase/migrations/20261207120000_release_7_1_1_participant_display_name.sql`
- `supabase/migrations/20261207121000_release_7_1_1_bambini_competition_format.sql`

## Tests (lokal)

| Check | Result |
|-------|--------|
| `tsc --noEmit` | PASS |
| `test:display-name-bambini-711` | PASS |
| `test:team-names` | PASS |
| `test:pdf-layout` / `test:pdf-matrix-711` | PASS (U8/U15 = 2) |
| `test:release7-1-1` | PASS |

## Preview / Owner

Preview-Links und CI Exact HEAD nach Push dieses Tips.  
**BLOCKED ohne Migration auf Preview-DB:** Speichern von Anzeigenamen / `competition_format=bambini` schlägt fehl, bis die Migrationen auf der Preview-Umgebung angewendet sind (Owner-Freigabe für nicht-produktive Preview-DB bzw. Staging).

## Grenzen

Kein Merge · kein Prod · keine Prod-Migration · kein 7.1.2 · keine vorzeitige GO-Meldung
