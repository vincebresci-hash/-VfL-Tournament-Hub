# Release 7.1 – Status

Stand: 2026-12-06  
Branch: `feat/release-7-1-smart-tournament-control`  
Basis: Prod 7.0.5 · Draft PR [#149](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149)  
Owner-Acceptance-Polish: P1–P9 (ersetzt frühere Teil-Polish-/Hint-Aufträge)

## Ergebnis

- **Phasen A–L:** DONE (Control HQ, Helper/Live, Zeit, Konflikte, Messages, Result-Reset, Quali, Live-Center, KO, Polish)
- **P1 Migration-UX:** DONE — zentrale Hint-Copy `Diese Funktion steht nach der nächsten Systemaktualisierung zur Verfügung.`
- **P2 Ergebnisverwaltung:** DONE — kompakte Desktop-Zeile (Zeit/Feld/Phase/Status-Badge + Logos + Scores)
- **P3 Qualifikation:** DONE — unverändert zentral (`live-qualification.ts`)
- **P4 KO-Labels:** DONE — `VF VF 1` → `VF 1`; Platz 3 vor Finale bleibt
- **P5 Live-Momente:** DONE — keine Doppelung „Nächstes Spiel“/„Nächste Spiele“; Pause-Zustand
- **P6 Public Live:** DONE — Technik-Phrasen entfernt; leere Sidebar-Sektionen ausgeblendet
- **P7 Runtime:** DONE — Baseline gehalten + 10 Full-Reset×Helper-Cases; lokal **PASS 163/163**
- **P8 Screenshots:** 6 Viewports verdrahtet (360–1920); Capture lokal wenn Chromium verfügbar / sonst CI
- **P9 Docs/CI:** Docs aktualisiert; CI Final HEAD nach Push

## Verdikt

| Aktion | Status |
|--------|--------|
| Draft PR bleiben | **JA** (`isDraft=true`) |
| Technisches GO Draft/Owner Preview | **TECHNISCHER GO – OWNER-ABNAHME BEREIT** (nach CI-Grün auf Exact HEAD) |
| Merge / Prod-Migration / Prod-Deploy | **PRODUKTIONS-NO-GO** bis Owner-Freigabe |

## 52-Spiele-Simulation

| Ebene | Ergebnis |
|-------|----------|
| Offline CL-Sim (`test:release7-1-cl-sim`) | **PASS** — 52 Spiele + Full-Reset-Baseline + Cascade + Re-Sim |
| Integrierter PG-52-Lauf | **nicht ausgeführt** — kein PASS beansprucht |

## Pflichtnachweise

- `npm run test:release7-1-{hq,result-reset,qualification,cl-sim,messages}` PASS  
- `npm run test:release7-1-pg` / `test:competition-postgres` → **TOTAL PASS 163 FAIL 0** (153 Baseline + 10 Full-Reset/Helper)  
- `tsc`/Lint/E2E → CI auf Exact HEAD  

## Nicht gestartet

- Release 7.2 / 7.3  
- Prod-Migration / Merge / Deploy  
