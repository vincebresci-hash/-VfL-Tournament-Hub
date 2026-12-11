# Release 7.1.1 Hotfix – Helfer-P0 / Design / Reset Abnahme

Legende: **PASS** · **FAIL** · **BLOCKED** · **NOT RUN** · **OWNER-PENDING**

## Verdict (aktuell)

**RELEASE 7.1.1 HOTFIX – BLOCKED – ZUSÄTZLICHE MIGRATIONSFREIGABE ERFORDERLICH**

Exact HEAD `470cc47` · Preview `dpl_5kpKtKdgin8rjQH265hR4RoFTDEW` / `3is1u5sq1`.  
P0 public-client Field-View + fail-closed Issuance, globale Design-Isolation und Reset bleiben erhalten.  
Session-Bind Apply auf shared DB blockiert vollständigen Zugangsgültigkeits-Nachweis.

| Gate | Status |
|---|---|
| P0 Helfer Crash-Fix (public client) | **PASS** |
| Globale Design-Regression (Public + Admin + Club) | **PASS** |
| Helfer-UI Design-Finish (scoped tokens) | **PASS** |
| Spiel zurücksetzen Helfer + Admin | **PASS** (Code + Postgres + Helper E2E) |
| Helper Browser-E2E am Exact HEAD | **PASS** (`470cc47`) |
| Immutable Preview ID-verifiziert | **PASS** `dpl_5kpKtKdgin8rjQH265hR4RoFTDEW` |
| Session-Bind shared DB | **BLOCKED** |
| Owner-Abnahme Design + Reset + Zugang | **OWNER-PENDING** |
| Helper-Reset auf Preview-DB | **READY** (`20261208160000` applied; Owner-Test pending) |

Kein Merge · kein Prod-Deploy · keine weiteren Migrationen · keine U7/U15 Auto-Resets · kein Start 7.1.2.

## Phase 1 – Globale Design-Regression Public + Admin + Club (Ursache)

**Referenzstand vor Regression:** `3c69fc7` (globals.css ohne Dark-`:root`)  
**Regressions-Commit:** `77fa58a` (Helfer-UI Design-Finish)  
**Datei:** `src/app/globals.css` (zentral — keine Seiten-Workarounds)

Geändert wurde:

1. `@media (prefers-color-scheme: dark) { :root { --surface / --ink / --muted / --line / --background / --foreground … } }`  
   → OS-Dark-Mode überschrieb **globale** Tokens für **öffentliche Turnierkarten**, Admin, Club, Live, Login (helle Schrift auf weiß, dunkle Flächen, unlesbare Tabellen/Filter/Inputs).
2. `html { color-scheme: light dark; }` statt `light`  
   → Browser-Form-Controls/native UI folgten Dark Scheme global.

**Fix (zentral):**

- Globale Dark-`:root`-Overrides entfernt; Design-Tokens wieder wie vor `77fa58a`.
- `html { color-scheme: light; }` wiederhergestellt.
- Helper-Tokens + Dark-Anpassung nur unter `[data-helper-theme]` (`src/app/helper/layout.tsx`).
- Helper-Seitenhintergrund: `--helper-page-bg` / `--helper-page-surface` (nicht globale `--background`/`--surface`).
- Contract-Guards verhindern erneute globale Dark-Regression.

## Phase 2 – Helfer-UI Design-Finish

- Logos aus zentraler Identität, Live-Card navy/gelb, große Uhr+Progress (`MatchCountdown` variant helper), Upcoming, Bambini ohne Scoring-UI.
- Team-Labels auf hellen Karten: `text-ink` (nicht Panel-Ink).
- Styles/Tokens helper-scoped; Admin/Public/Live/Club unberührt.

## Phase 3 – Spiel zurücksetzen

### Architektur (Reuse, keine Parallel-Stack)

| Pfad | Mechanismus |
|---|---|
| Admin Schnellsteuerung | `resetMatchResultAction` → RPC `reset_match_result_to_unplayed` (7.1G) |
| Helfer live/paused | Action `helperResetLiveMatchAction` → RPC `helper_reset_live_match_to_unplayed` |
| Admin Ergebnisse (completed) | bestehende Ergebnis-Reset-UI unverändert |

### Verhalten

- Clear: status→`scheduled`, actual start/end, pause, live scores, temps; Feld frei; kein Auto-Start.
- Unverändert: Match-ID, Teams, Logos, geplante Zeit, Dauer, Feld, Struktur, Tokens, Sponsoren.
- Helfer: Confirm-Text (shared `HELPER_LIVE_MATCH_RESET_CONFIRM`), Abbrechen / Spiel zurücksetzen, pending-guard.
- Completed: nur Admin-Reset.
- Bambini: Reset ohne Scoring-Gate.

### Migration (bedingt freigegeben · applied)

- Datei: `supabase/migrations/20261208160000_release_7_1_1_helper_reset_live_match.sql`
- Remote shared DB **applied** 2026-12-08 nach Phase-1-Backup (SHA `8F114CD3…C5CC97`).
- Log: `RESET-MIGRATION-APPLY.md` · Owner-Prep: `RESET-OWNER-ABNAHME-PREP.md`.

## Owner-Retest

**Nur isoliertes Testturnier** für Schreibaktionen.

1. Admin Bewerbungen/Dashboard/Turniere bei OS Dark Mode: lesbar, helles VfL-Admin (kein dunkler Global-Override).
2. Theme/Navigation Admin ↔ Helfer ↔ Reload: Admin bleibt hell.
3. Helfer-Board Design + Reset (live/paused) Confirm/Abbrechen/Bestätigen.
4. Admin-Schnellsteuerung Reset auf aktivem Spiel.
5. Bambini ohne Scoring; beendete Spiele ohne Helfer-Reset.
6. Fremdes Feld / Widerruf.

## U7 / U15 – lesender Hinweis (keine automatische Korrektur)

Falls Owner-Testturniere versehentlich live gestartet wurden: **keine produktiven Schreib-Resets ohne Freigabe.**  
Korrekturvorschlag nach Freigabe: Admin → Ergebnisse/Schnellsteuerung → bestehendes Ergebnis-Reset (`reset_match_result_to_unplayed`) pro Spiel bzw. nach Migration Helper-Reset nur auf isolierten Tests. U7/U15 Prod-Daten hier nicht mutieren.

## Constraints

Keine globale Preview-Freigabe · kein Production-Env-Change · kein Merge · kein Prod-Deploy · keine Migration ohne Freigabe · Vercel SSO an · kein 7.1.2.
