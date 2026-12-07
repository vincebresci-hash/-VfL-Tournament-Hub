# Release 7.1.1 – Bestandsanalyse (Phase A)

Stand: Branch `feat/release-7-1-1-live-mobile-pdf-polish` · Basis Release 7.1 (`48953aa`)

Legende: **EXISTS** = fertig wiederverwenden · **IMPROVE** = vorhanden, polieren · **MISSING** = neu anbinden (keine Parallel-Logik)

## 1. Public Live Surfaces

| Requirement | Status | Location / Notes |
|---|---|---|
| `/live` + `/live/[publicId]` | EXISTS | `src/app/live/page.tsx`, `src/app/live/[publicId]/page.tsx` → `LivePageView` |
| LivePageView / Match-Center | EXISTS | `src/components/live/LivePageView.tsx`, `src/lib/live/match-center.ts` |
| LiveMatchCard (logos, names, score, LIVE/PAUSE, field/phase) | IMPROVE | `LiveMatchCard.tsx` – no remaining clock / progress bar yet |
| Sticky nav | IMPROVE | `LiveStickyNav.tsx` – exists; scroll-mt / content cover / 44px polish needed |
| Favorites | EXISTS | `FavoriteTeamsPanel.tsx` |
| Schedule / tables / KO | EXISTS | `LiveSchedulePanel.tsx`, standings + KO in `LivePageView` |
| Share / QR | EXISTS | `LiveShareActions.tsx`, `QrDownloadActions.tsx` |
| Bambini hide scores/tables/KO | EXISTS | `isBambiniWithoutScoring` in LivePageView; sticky sections gated |
| Live tournament index (no primary) | EXISTS | empty hero + todayAlso / upcoming / past cards |

## 2. Match Clock (authoritative)

| Requirement | Status | Location / Notes |
|---|---|---|
| Pure countdown from actual start + duration + pauses | EXISTS | `src/lib/control/match-countdown.ts` (`computeMatchCountdown`, `formatCountdown`, `serverClockOffsetMs`) |
| Admin/Helper UI clock | EXISTS | `MatchCountdown.tsx` used by `ControlTimePanel`, `TournamentQuickControl`, `HelperFieldBoard` |
| DB fields mapped on matches | EXISTS | `actualStartedAt`, `pausedAt`, `pauseTotalSeconds`, `durationMinutes` via `schedule-queries.mapMatch` |
| Public live cards show MM:SS remaining | MISSING | LiveMatchCard has LIVE/PAUSE badge only – **must reuse** `computeMatchCountdown`, no 2nd clock |
| Public overtime: `00:00` + „Spielende ausstehend“ | MISSING | Admin shows `+mm:ss` overtime; public display mode differs |
| Subtle progress bar on live card | MISSING | |
| Multi-field independent remaining | EXISTS (data) / MISSING (UI) | Each match has own timestamps; public cards need per-card clock |
| No auto-finish / no invent times | EXISTS | Documented in match-countdown; keep |
| serverNowIso for skew | EXISTS admin/helper / MISSING public | Helper queries expose `serverNowIso`; live page must pass ISO once |

## 3. Realtime / Refresh

| Requirement | Status | Location / Notes |
|---|---|---|
| Realtime + fallback poll | EXISTS | `LiveAutoRefresh.tsx` – one channel, 45s fallback |
| Clock must not re-render whole page each second | MISSING | Need isolated client clock subtree |
| No extra subscriptions for clock | EXISTS (infra) | Do not add; tick locally from anchors |

## 4. Live Display Polish

| Requirement | Status | Location / Notes |
|---|---|---|
| Goal highlight 600–1000ms on real score change | MISSING | |
| prefers-reduced-motion | MISSING | |
| Next matches logos/names/field/phase/planned kickoff | EXISTS | LiveMatchCard variant `next` |
| Predicted kickoff on delays | IMPROVE | `predictedKickoffAt` mapped; `time-predictions.ts` EXISTS for admin – public next cards do not surface predicted vs planned |
| No duplicate next/live cards | EXISTS | `selectPrimaryMatchMoment` / `selectOtherLiveMatches` / `selectNextMatches` |
| No stored kickoff mutation from public | EXISTS | Display-only |

## 5. Tournament Progress

| Requirement | Status | Location / Notes |
|---|---|---|
| Basic completed/total/% + live count | EXISTS | `tournament-progress.ts`, `LiveTournamentProgress.tsx` |
| Paused / pending categories + segmented bar | MISSING | live count currently includes paused; no pending/paused split |
| Optional planned/predicted end + delay | IMPROVE | Engine in `time-predictions.ts`; not wired to public progress |

## 6. Sponsors (Live)

| Requirement | Status | Location / Notes |
|---|---|---|
| Main + partners components | EXISTS | `TournamentSponsorSection.tsx` – „Präsentiert von“, Partner strip |
| Main ~50–70% larger hierarchy | IMPROVE | compact main `h-14` vs partners `h-11` – enlarge hierarchy |
| Generic (no KSK hardcode) | EXISTS | Data-driven |
| Missing/no sponsors | EXISTS | Conditional render |
| Mobile compact without hiding | IMPROVE | Hero compact strip; ensure partners remain visible |

## 7. PDF Polish

| Requirement | Status | Location / Notes |
|---|---|---|
| Central SchedulePdfDocument | EXISTS | `SchedulePdfDocument.tsx` + `pdf-layout.ts` + draft PDF |
| Club logo size | IMPROVE | Header logo 56px (print 42px) – bump +40–50% |
| Partner logos bottom | IMPROVE | Partners ~74×24 – bump +50–70% |
| Score / result boxes | IMPROVE | `.pdf-result-fields` present – enlarge slightly |
| Table headers / page breaks | IMPROVE | Existing print CSS; verify matrix |
| KO tree integrity | IMPROVE | Bracket render exists; add/confirm AF–Final/P3/refs checks in docs/tests |
| Format matrix generators/tests | EXISTS partial | `scripts/tests/*pdf*`, CL Release 6.1 fixtures, verify scripts |

## 8. Mobile-First

| Requirement | Status | Location / Notes |
|---|---|---|
| LiveMatchCard mobile stack | EXISTS | PROD-001 safe stack |
| 44px touch / safe areas / no H-scroll | IMPROVE | Sticky nav links py-2; overflow-x-auto on nav intentional; audit page |
| Sticky not covering content | IMPROVE | `scroll-mt-20` used; verify vs sticky height |
| Desktop not regressed | EXISTS baseline | Preserve desktop grid layouts |

## 9. Security / Scope

| Requirement | Status | Location / Notes |
|---|---|---|
| RLS / public write / helper tokens / unpublished | EXISTS | Reuse 7.1; do not weaken |
| Prefer no new migration | EXISTS | Clock fields already on matches |
| No schedule regen / result / sponsor assignment changes | CONSTRAINT | Display-only polish |

## 10. Tests (7.0 / 7.1)

| Area | Status | Notes |
|---|---|---|
| Countdown unit checks | EXISTS | `time-predictions-checks.ts` covers `computeMatchCountdown` |
| Release 7.1 unit suite | EXISTS | `test:release7-1-*` scripts in package.json |
| E2E control + result reset | EXISTS | `e2e/release-7-1-*.spec.ts` |
| Public live clock / progress / sponsors E2E | MISSING | Add 7.1.1 focused unit (+ E2E if isolated DB) |

## Implementation priority (do not reimplement EXISTS)

1. **B** Public LiveMatchClock (reuse computeMatchCountdown) + progress bar + states  
2. **C** Score highlight + predicted kickoff on next cards  
3. **D** Richer segmented progress (+ optional end forecast)  
4. **E** Sponsor size hierarchy  
5. **F** PDF logo/partner/score box polish + KO/list checks  
6. **G** Mobile touch/scroll-mt/safe-area pass  
7. **H** Isolated clock ticks; keep LiveAutoRefresh  
8. **I–K** Screenshots, tests, docs, draft PR push
