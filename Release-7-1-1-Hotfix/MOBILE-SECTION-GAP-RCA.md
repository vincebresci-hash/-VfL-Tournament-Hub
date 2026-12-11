# Mobile section gap — „Weitere Spiele“ vs featured „Nächstes Spiel“

**Date:** 2026-12-11  
**Branch:** `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
**Symptom:** On smartphone, heading „Weitere Spiele“ overlapped the bottom border of the highlighted „Nächstes Spiel“ card.

## Root cause

`LiveMatchCard` always used `h-full`. For a **featured next** hero inside `#live-now` (section heading + card), CSS grid gave `#live-now` a definite height ≈ card height. The in-flow section title then pushed the `height:100%` card downward so the card **overflowed** `#live-now` by ~heading height and painted over the following section heading.

Evidence (390 CSS px, before fix):

| Metric | Value |
|---|---|
| `gapLiveToNext` (section boxes) | 20px (grid gap OK) |
| `gapCardToHeading` | **-24px** |
| `cardOverflowsSection` | true |
| `emptyInsideApprox` | ~78px (stretched card) |

## Fix

1. Scope `h-full` to **`equalMultiLive` only** (`LiveMatchCard.tsx`) — preserves equal multi-live grid stretch; featured next/live heroes size to content.
2. Harden `#live-now` to `flex flex-col gap-4` (`LivePageView.tsx`) so primary heading + card share one column flow.
3. Abnahme fixture ID `…711712` = next-primary (no live) for repro.
4. Automated DOM checks: `scripts/release-7-1-1/mobile-section-overlap-repro.mjs` (24 cases: next-primary + multi-live × light/dark × 320/360/390/430/834/1440).

## After fix (390)

`gapCardToHeading` = 20px = parent `gap-5`; no overflow; empty stretch removed on featured next.

## Preserved

Desktop / horizontal row-vs / vertical multi-live / VS / logos / Helper / match logic / Realtime unchanged in intent.

