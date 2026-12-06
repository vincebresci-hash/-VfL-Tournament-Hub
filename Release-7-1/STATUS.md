# Release 7.1 – Status

Stand: 2026-12-06  
Branch: `feat/release-7-1-smart-tournament-control`  
Final HEAD: `6279c2a`  
Basis: Prod 7.0.5 · Draft PR [#149](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149)  
Auftrag: CONSOLIDATED Final Owner Acceptance — Smart Match Control & Live-Center + Mobile First  
CI Exact HEAD: **PASS** (tsc/lint/build, disposable PG17, inbox SQL, E2E ×2, Vercel Preview)  
Preview: https://vf-l-tournament-m6ydinz60-briefscan-s-projects.vercel.app (SSO; Preview ≈ Prod-DB)

## Ergebnis

- **A–L + P1–P9:** erhalten (nicht neu gebaut)
- **SMC2 Schnellsteuerung:** DONE — oberhalb der Ergebnisliste, reused `buildControlHqModel`
- **SMC3 Admin Live-Steuerung:** DONE — Start/Pause/Resume/Zwischenstand/Beenden in Schnellsteuerung + Ergebniszeilen
- **SMC5/SMC6 Next-Startable + Field Lock:** DONE — zentrale Logik + atomare SQL-Guard für Admin und Helper
- **SMC7 Live-Center Kickoff-Label:** DONE — „Kommende Partien ab …“ aus nächstem offenen Spiel
- **SMC11 Mobile First:** DONE — Capture-Viewports 320/360/390/430/768/1024/1440/1920; Touch-Ziele ≥44px in Schnellsteuerung
- **SMC12 PG-52:** weiterhin **nicht ausgeführt** — kein PASS beansprucht

## Verdikt

| Aktion | Status |
|--------|--------|
| Draft PR bleiben | **JA** |
| Technisches GO Draft/Owner Preview | **TECHNISCHER GO – OWNER-ABNAHME BEREIT** (CI Exact HEAD `6279c2a` grün) |
| Merge / Prod-Migration / Prod-Deploy | **PRODUKTIONS-NO-GO** |

## Pflichtnachweise

- `npm run test:release7-1-all` inkl. `next-startable` PASS  
- `tsc --noEmit` PASS  
- PG Baseline / Full-Reset×Helper: lokal **163/163** (vorangegangener Lauf)  
- Offline CL-Sim 52 PASS  
- CI Exact HEAD nach Push  
