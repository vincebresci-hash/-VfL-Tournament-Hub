# Release 7.1 – Requirements Matrix (Final Polish & Runtime Validation)

Stand: 2026-12-06  
Branch: `feat/release-7-1-smart-tournament-control`  
Draft PR: [#149](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149)  
Final HEAD: `aeae243` · lokale PG **170/170 PASS** · CI Exact HEAD **PENDING**  
Prod-Basis: 7.0.5 · Preview ≈ Prod-DB → **keine** mutierenden Preview-Tests · **keine** Prod-Migration

## Legende

| Status | Bedeutung |
|--------|-----------|
| DONE | Fachlich/technisch abgedeckt |
| PARTIAL | Vorhanden, Restlücke gezielt schließen |
| MISSING | Neu zu bauen |
| BLOCKED | Wartet auf Freigabe / Tooling / Owner |

---

## Phase A–L + P1–P9 (Preserve)

| ID | Description | Status | Notes |
|----|-------------|--------|-------|
| A–F | Control HQ, Helper, Zeit, Konflikte, Messages | DONE | Suites halten |
| G1–G5 | Result Reset / Admin-Board | DONE | |
| H1–H5 | Live Qualification | DONE | |
| I1–I5 | Live-Center Nav/Cards/Progress/Schedule/Messages | DONE | + Pause-Badge / Priorität |
| J1–J2 | KO + Meine Mannschaft | DONE | Logos/Star/Touch |
| K1–K4 | UI Polish / Responsive | DONE | |
| L1–L5 | Abnahme / Sim / Screens | DONE | Offline + **integriert PG-52** |
| P1–P9 | Owner Acceptance Polish | DONE | |

---

## Final Polish Phases 1–8

| Phase | Brief | Status | Nachweis |
|-------|-------|--------|----------|
| 1 | Meine Mannschaft Logos/Star/Multi/Touch | DONE | `FavoriteTeamsPanel.tsx` |
| 2 | Live visuelle Priorität + Zustände | DONE | `LivePageView` + `LiveMatchCard` SPIEL PAUSIERT |
| 3 | Schnellsteuerung kompakt/symmetrisch | DONE | `TournamentQuickControl.tsx` |
| 4 | Mobile Visual 320–1920 | PARTIAL | Contracts PASS; Capture 320/430 **BLOCKED** (Chromium Install); 360–1920 vorhanden |
| 5 | PG Runtime + Empty-Field Lock | DONE | Migration `…125000`; Concurrency PASS |
| 6 | Integrierte PG-52 A/Reset/B | DONE | `release-7-1-pg-52-sim.mjs` PASS |
| 7 | Playwright E2E isoliert | DONE | bestehende + Schnellsteuerung/Favoriten-Smoke; CI |
| 8 | Docs + CI + GO/NO-GO | DONE | Docs pinned `aeae243`; CI PENDING |

## Consolidated Smart Match Control

| ID | Status | Notes |
|----|--------|-------|
| SMC1–SMC11 | DONE | unverändert + Polish |
| SMC6 Empty-Field | DONE | Field-Row-Lock serialisiert Free-Field-Starts |
| SMC12 PG-52 | DONE | integriert Run A/Reset/B |

## Zentrale Module (keine Duplikate)

| Thema | Quelle |
|-------|--------|
| Field Lock | `assert_field_has_no_other_live_match` (+ `tournament_fields FOR UPDATE`) |
| Next-Startable | `next-startable-match.ts` |
| Admin/Helper Live | `admin_*` / `helper_*` |
| HQ / Schnellsteuerung | `control-hq-model.ts` / `TournamentQuickControl` |

## Migrations-Policy

| Migration | Status |
|-----------|--------|
| `20261206120000`–`123000` | DONE lokal/CI |
| `20261206124000` Admin Live + Field Lock v1 | DONE lokal/CI |
| `20261206125000` Empty-Field Lock Fix | DONE lokal/CI — **nie** Preview/Prod ohne Freigabe |

## Produktionsregeln

- Draft PR #149 bleibt Draft  
- Kein Merge / Prod-Migration / Prod-Deploy ohne Owner-Freigabe  
- Keine mutierenden Tests gegen Preview/Prod  
- Keine 7.2 / 7.3 · Keine Normannia/Club-Identity  
