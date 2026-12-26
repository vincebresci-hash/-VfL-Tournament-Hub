# Release 7.1.2 – Phase 2 Owner review corrections

Stand: 2026-12-26  
Branch: `feature/release-7-1-2-smart-tournament-management`  
Corrections commit: `10a01b45f2127329845e651e7ae8ef29a07ced41`  
Immutable Preview: https://vf-l-tournament-3bmul1r9t-briefscan-s-projects.vercel.app · deploy `8860495119`  
Read-only against productive data. No U7 schedule changes. No Module C.

## Root cause: U15 percent vs „Nicht geprüft“

Readiness **was** computed for every listed tournament. The chip hid the percent whenever `overall === unknown`.

`deriveOverallReadiness` treated **any** unknown check as overall **Nicht geprüft**. Combined with `readinessChipText`, that produced the Owner screenshot: U15 showed `78%`, other cups showed only **Nicht geprüft**.

Why U15 escaped unknown:

- U15 `tournaments.entry_fee` is **NULL**. Payment was **Nicht zutreffend**.
- Other weekend cups have a configured Startgeld **and** confirmed external teams without an application payment row.
- Payment then returned **unknown** (`Bestätigte externe Teams ohne Zahlungsnachweis`) **before** open application fees were scored.
- One unknown payment check forced overall unknown and the chip dropped the percent.

Evidence (shared DB, 2026-12-26, read-only):

| Tournament | `entry_fee` | Open application fees | Confirmed externals without application | Previous chip driver |
|---|---|---|---|---|
| U15 `0ef66a53-…` | `NULL` | 2 pending, but fee N/A | 2 | payment N/A → overall attention, percent visible |
| U14 `82971268-…` | `40 € pro Mannschaft` | 5 pending | 3 | payment unknown → overall unknown → chip **Nicht geprüft** |

After correction, U14 scores **80% · Handlungsbedarf** (open Startgeld is a proven defect; helper QR is not double-counted).

## U15 78% formula (Owner screenshot, previous Phase-2 code)

Evaluator reconstruction from live U15 rows, 2026-12-26:

| Check | Status |
|---|---|
| Bestätigte Teams und Kapazität | Bereit (`11 / 11`) |
| Zahlungsstatus Startgeld | Nicht zutreffend (`entry_fee` NULL) |
| Spielplan vorhanden | Bereit (30 Spiele) |
| Spielplan veröffentlicht | Bereit |
| Feld- und Zeitbelegung | Bereit |
| Spielplankonflikte | Bereit |
| Öffentliche Live-Ansicht | Bereit |
| Gültige Helferzugänge | Handlungsbedarf (22 Token, alle abgelaufen/widerrufen) |
| QR-Code verfügbar | Handlungsbedarf (öffentlicher QR da; kein gültiger Helfer-QR) |
| Turnierinfo versendet | Bereit |

Percent then: N/A excluded, unknown counted as not passed.

**7 ready / 9 counted = 77.777…% → 78%.**

The two non-ready checks were the **same helper gap counted twice** (missing helper access **and** missing helper QR).

## Scoring corrections

1. Percent = ready / (checks that are neither N/A nor unknown). Unknown is visible, never a fake pass, and not scored as a proven defect.
2. Chip always shows percent when calculable: `89% · Handlungsbedarf`, including if some checks remain unknown.
3. Overall: blocked > attention > unknown > ready. Proven Handlungsbedarf is not hidden behind one unknown check.
4. Public QR and helper QR are separate checks.
5. Missing helper access makes helper QR **Nicht zutreffend**, not a second Handlungsbedarf.
6. Helper token load failure stays **Nicht geprüft**. Missing Preview service config is named in the unknown detail and is **not** scored as missing accesses. If tokens are readable, expired/missing accesses still score as Handlungsbedarf.
7. Startgeld N/A only when tournament config has no fee (`entry_fee` empty/null/0). U15 N/A matches DB config.
8. Checkpoint label: **Turnierinformationen versendet**.
9. Open application fees are scored even when external teams lack a payment row.

## U15 after correction (same live rows)

- Payment still N/A (config has no Startgeld).
- Public QR Bereit; helper QR Nicht zutreffend (consequence of missing valid helpers).
- Helpers Handlungsbedarf.
- **8 / 9 = 88.888…% → 89% · Handlungsbedarf.**

## UI

Shared `TournamentReadinessPanel` on Dashboard, `/admin/turniere`, `/admin/steuerung`:

- progress bar + percent
- green / yellow / red / gray check marks
- open tasks listed separately with deep links
- compact collapsible details
- light + `prefers-color-scheme: dark` panel contrast

## Hard safety

No merge · no prod deploy · no DB push · no productive writes · no Module C.
