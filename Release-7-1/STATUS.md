# Release 7.1 – Status

Stand: 2026-12-06  
Branch: `feat/release-7-1-smart-tournament-control`  
Final HEAD: `aeae243`  
Basis: Prod 7.0.5 · Draft PR [#149](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149)  
Auftrag: Final Polish & Runtime Validation (Phases 1–8)  
CI Exact HEAD: **PENDING** nach Push `aeae243`  
Preview: https://vf-l-tournament-m6ydinz60-briefscan-s-projects.vercel.app (SSO; Preview ≈ Prod-DB)

## Ergebnis

- **A–L + P1–P9 + SMC:** erhalten
- **Phase 1 Meine Mannschaft:** Logos + Star + VfL-Highlight (navy/yellow) + Touch ≥44px; localStorage unverändert
- **Phase 2 Live-Priorität:** Progress → Current → Next → Meine Mannschaft → Results → Schedule → Tables → KO; Pause = „SPIEL PAUSIERT“ / Spielpause
- **Phase 3 Schnellsteuerung:** symmetrisch Home|Score|Away; Feld-Grid 1/2/3+
- **Phase 4 Visual:** Contracts + bestehende Screens; Capture 320/430 lokal **BLOCKED** (Playwright Chromium Install)
- **Phase 5 PG Runtime:** disposable PG17 **170/170 PASS** inkl. empty-field Lock (`…125000`)
- **Phase 6 PG-52:** Run A + Full-Reset + Run B **PASS** (integriert)
- **Phase 7 Playwright:** bestehende Suites + Schnellsteuerung/Favoriten-Smoke; CI nach HEAD
- **Phase 8 Docs:** dieses Update

## Verdikt

| Aktion | Status |
|--------|--------|
| Draft PR bleiben | **JA** |
| Technisches GO | **TECHNISCHER GO – FINALE OWNER-ABNAHME BEREIT** (nach CI Exact HEAD grün) |
| Merge / Prod-Migration / Prod-Deploy | **PRODUKTIONS-NO-GO** |

## Pflichtnachweise

- `npm run test:release7-1-all` PASS  
- `npm run test:release7-1-pg` **170/170 PASS** (Empty-Field + PG-52 A/Reset/B)  
- Offline CL-Sim 52 PASS  
- Migration `20261206125000_release_7_1_field_lock_empty.sql` lokal/CI only  
