# Release 7.1.1 Hotfix – Helfer-P0 Abnahme

Legende: **PASS** · **FAIL** · **BLOCKED** · **NOT RUN** · **OWNER-PENDING**

## Verdict (aktuell)

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – OWNER-ABNAHME AUSSTEHEND**

Umfang nach Owner-Wunsch erweitert: Helfer-UI Design-Finish **plus** „Spiel zurücksetzen“ (live/paused) für alle Wettbewerbsmodi. P0 public-client Field-View + fail-closed Issuance bleiben erhalten.

| Gate | Status |
|---|---|
| Owner Desktop/Mobile (erster Lauf Digest) | **FAIL** → behoben |
| Runtime-Ursache nachgewiesen | **PASS** |
| Fix ohne Security-Lockerung | **PASS** |
| Public-Grant-Nachweis (Owner-Feld) | **PASS** |
| Preview Feld-SSR ohne Session | **PASS** |
| Helfer-UI Design-Finish (Logos, Live-Card, Countdown, Upcoming) | **PASS** (Code) |
| Spiel zurücksetzen Helfer + Admin (Reuse 7.1G Reset) | **PASS** (Code + Contract) |
| Helper Browser-E2E inkl. Reset / Negativ | **OWNER-PENDING** bis CI am finalen HEAD |
| CI am Exact HEAD | **OWNER-PENDING** (siehe `STATUS.md`) |
| Immutable Preview ID-verifiziert | **OWNER-PENDING** (siehe `STATUS.md`) |
| Owner-Abnahme (Design + Reset) | **OWNER-PENDING** |

Kein Merge · kein Prod-Deploy · **keine produktive Migration ohne Freigabe** · keine produktiven Datenänderungen · kein Start 7.1.2.

## Spiel zurücksetzen (Owner-Wunsch)

### Verhalten

- Helfer: Button **Spiel zurücksetzen** nur bei `live` (inkl. Pause), klar getrennt von Pause / Spielende, Icon, Bestätigung:
  - Text: Zwischenstand, Spieluhr und Pause werden gelöscht. Das Spiel wird wieder auf geplant gesetzt. Paarung, Zeit und Feld bleiben erhalten. Das nächste Spiel startet nicht automatisch.
  - Buttons: **Abbrechen** / **Spiel zurücksetzen**
  - Pending-Guard gegen Doppelklick
- Admin-Schnellsteuerung: dieselbe Funktion pro aktivem Spiel; ruft **`resetMatchResultAction` → `reset_match_result_to_unplayed`** (bestehende 7.1G-Architektur, keine Parallel-Stack)
- Technisch: Status → `scheduled`; actual start/end, pause, live scores, temp results clear; Feld frei; kein Auto-Start nächstes Spiel
- Unverändert: Match-ID, Teams, Logos, geplante Zeit, Dauer, Feld, Gruppen/KO/Quali/Config, andere Spiele, Sponsoren, Helfer-Tokens
- Beendete Spiele: **nicht** via Helfer-Reset (nur Admin-Ergebnisreset)
- Bambini: Reset ohne Scoring-Nebenwirkungen (kein Scoring-Gate auf dem Reset-Pfad)

### Security / RPC

- Neu (lokal/CI): `helper_reset_live_match_to_unplayed` — SECURITY DEFINER, `service_role` EXECUTE only, Session + Field-Scope + live-only + row_version + Audit `helper.reset.live_match`
- Migration: `supabase/migrations/20261208160000_release_7_1_1_helper_reset_live_match.sql`
- **Produktion / Preview-DB: Migration nicht apply ohne ausdrückliche Freigabe.** Bis dahin liefert die Action den Systemaktualisierungs-Hinweis.

## P0 Fix (unverändert gültig)

- Session resolve: `service_role` + `resolve_helper_session`
- Feldansicht: public `createClient()` + `tournament_public_roster`
- Fail-closed Issuance ohne Service-Role-Config

## Owner-Retest (Design + Reset)

**Nur isoliertes Testturnier** für Schreibaktionen.

1. SSO → Admin → Steuerung → Helfer-Zugänge (kein Unavailable-Banner).
2. Zugang erstellen → Link/QR → separates Gerät.
3. Feldboard: Logos, aktuelles/nächstes/danach, große Uhr, VfL navy/gelb.
4. Start → Pause/Fortsetzen → Zwischenstand (nicht Bambini) → **Spiel zurücksetzen** (Abbrechen hält live; Bestätigen → geplant, Feld frei, kein Auto-Start).
5. Erneut starten → Spiel beenden.
6. Admin-Schnellsteuerung: Reset auf laufendem Spiel (gleiche Bestätigung).
7. Bambini: Reset ohne Ergebnis-UI / ohne Scoring-Nebenwirkung.
8. Fremdes Feld blockiert; Widerruf → Link tot.
9. Beendetes Spiel: kein Helfer-Reset (nur Admin-Ergebnisse).

## Constraints

Keine globale Preview-Freigabe · kein Production-Env-Change · kein Merge · kein Prod-Deploy · keine Migration ohne Freigabe · Vercel SSO an · kein 7.1.2.
