# Release 7.1.2 – Phase 2 Final Acceptance Fix

Stand: 2026-12-26  
Branch: `feature/release-7-1-2-smart-tournament-management`  
Acceptance commit: `8e68c39362e521bdcc0eba6f249ef5b7ba9bd91d`  
Tip HEAD: `c807794f3e9e8c4e6da4a4ffd47da027a3189c3d`  
Immutable Preview: https://vf-l-tournament-qyrjiehai-briefscan-s-projects.vercel.app · deploy `8860995101`  
CI: Vercel **success**; Preview Comments **success**  
Read-only against productive data. No schedule writes. No Module C.

## 1. Theme root cause (computed, not guessed)

Admin stays Light-Mode: `html { color-scheme: light }`, body computed `rgb(247, 247, 248)` / `rgb(20, 24, 31)`.

This desktop is Windows Dark (`AppsUseLightTheme=0`). Browser: `prefers-color-scheme: dark === true`.

Previous polish remapped helper tokens on `[data-readiness-panel="true"]` inside `@media (prefers-color-scheme: dark)`. Computed **before** the fix, with Admin Light-Mode still light:

| Token / surface | Computed |
|---|---|
| `--readiness-card` | `#121926` |
| Detail card background | `rgb(18, 25, 38)` |
| Detail text | `rgb(245, 247, 251)` |
| `--helper-card` on `:root` | `#fff` (panel overrode it) |

Emulating `prefers-color-scheme: light` then produced white card / dark text. The panel followed OS dark, while Admin chrome stayed Light-Mode. That is why desktop Light-Mode still looked dark.

Lightning CSS also rewrote a trial `light-dark()` into a two-value polyfill (`var(--lightningcss-light, #fff) var(--lightningcss-dark, #121926)`), which is not a safe single color. The shipped fix uses explicit Admin tokens.

## 2. After fix — computed colors

Measured on the same desktop, **without** light emulation (`prefers-color-scheme: dark` still true). Same tokens on Dashboard, `/admin/turniere`, `/admin/steuerung` (shared `TournamentReadinessDetail`).

### Light-Mode (Admin)

| Surface | Background | Text |
|---|---|---|
| Detail card | `rgb(255, 255, 255)` | `rgb(20, 24, 31)` |
| Progress track | `rgb(244, 245, 247)` | — |
| Progress fill (attention) | `rgb(138, 90, 0)` | — |
| Handlungsbedarf | `rgb(255, 244, 214)` | `rgb(138, 90, 0)` |
| Kritischer Fehler | `rgb(253, 232, 232)` | `rgb(154, 43, 43)` |

`--readiness-card: #fff` · `--readiness-ink: #14181f`

### Dark-Mode (`[data-admin-theme="dark"]` + OS dark)

| Surface | Background | Text |
|---|---|---|
| Detail card | `rgb(18, 25, 38)` | `rgb(245, 247, 251)` |
| Progress track | `rgb(15, 22, 34)` | — |
| Progress fill (attention) | `rgb(240, 193, 77)` | — |
| Handlungsbedarf | `rgb(43, 36, 16)` | `rgb(240, 193, 77)` |

`--readiness-card: #121926` · `--readiness-ink: #f5f7fb`

Mobile 390px: card still `rgb(255, 255, 255)` / `rgb(20, 24, 31)`. Compact layout unchanged.

No hardcoded dark backgrounds in `TournamentReadinessPanel.tsx`. Panel uses `var(--readiness-card)`.

## 3. U10 schedule conflict — read-only

Tournament: `U10 – Kreissparkassen Next Generpation Cup`  
ID: `308f82ec-7443-4979-9736-162ce2bf2007`  
Date: 2027-01-03 · 61 matches · 3 fields  
Detector: `detectConflicts` · **1 critical** `field_overlap`  
No schedule change. No productive writes.

### Affected matches

| Sort | Match ID | Teams | Field | Kickoff | End | Status |
|---|---|---|---|---|---|---|
| 42 | `91dadadd-b89b-41cf-a36e-095fb01b20b6` | TSG Balingen U10 vs Gsv Maichingen u10 | Kreissparkasse Esslingen-Nürtingen Court | 11:20 (`2027-01-03T10:20:00+00:00`) | 11:29 | scheduled |
| 43 | `ddef53e3-b529-4b5f-a6b3-da57e73e3b01` | 1. FC Eislingen E3 vs FC Kempten U10-I | Kreissparkasse Esslingen-Nürtingen Court | 11:20 (`2027-01-03T10:20:00+00:00`) | 11:29 | scheduled |

Duration: 9 minutes each.  
Overlap: **11:20–11:29 = 9 minutes** (identical windows).

### Cause

Both matches are assigned to **Kreissparkasse Esslingen-Nürtingen Court** with the same `scheduled_at` and duration. At 11:20:

- LMN Stuckateure Court: TSV Jesingen II vs FSV Waldebene-Ost (11:20–11:29)
- **Martin Zimmermann Fenster Court: free** from 11:20 until 11:40

No other field overlap on this cup. Teams of the two KSK matches are not the LMN 11:20 pairing.

### Proposed correction (manual, not applied)

Move **one** of the two 11:20 KSK matches — recommended: sort 43 `1. FC Eislingen E3 vs FC Kempten U10-I` — to **Martin Zimmermann Fenster Court**, same kickoff 11:20. Alternative: move sort 42 instead. Owner must apply any change separately.

## 4. Deep links

Local routes resolve (public 200; Admin 307 to login with redirect preserved):

- `/admin/bewerbungen?turnier=…`
- `/admin/zahlungen`
- `/admin/turniere/{id}/spielplan`
- `/turniere/{slug}`
- `/admin/turniere/{id}/steuerung` (`#helfer-zugaenge` on HelperTokenPanel)
- `/live/{id}` · `/live/{id}/qr`
- `/admin/kommunikation`
- `/admin/steuerung?tournament={id}`

## Hard safety

No merge · no prod deploy · no DB push · no productive writes · no Module C.
