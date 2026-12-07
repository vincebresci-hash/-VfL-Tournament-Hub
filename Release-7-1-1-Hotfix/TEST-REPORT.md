# Release 7.1.1 Hotfix – Testbericht

Exact HEAD: `857cd6abecf1aa9b6a930254557eff3d7ebc600c`  
Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Immutable Preview: https://vf-l-tournament-85wkswpf9-briefscan-s-projects.vercel.app  

| Prüfung | Ergebnis |
|---|---|
| PDF Owner Admin-Exporte 6/6 | **PASS** |
| Bambini Owner-Workflow | **PASS** |
| Turnierbilder Owner visuell (3 Cups inkl. VM/NM) | **PASS** |
| PDF-Matrix 14 Fälle | PASS |
| Admin-Fidelity U8/U9/U10/U13/U15 | PASS (2/2/3/3/2) |
| Bambini Unit + Priority-2 + E2E | PASS |
| Sponsor-Cup Image Unit | PASS |
| CI Type/Lint/Build + PG17 | **PASS** [47928929345](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47928929345) |
| Inbox SQL | **PASS** [47928929348](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47928929348) |
| Playwright E2E | **PASS** [47928929657](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47928929657) |
| Vercel Preview | **PASS** `dpl_DNWEUVvmvgUvxvGkCpDsWLYGdJh4` |
| Prod Inventar (CLI read-only) | PASS · 0 Live-Spiele · 559 Matches · 25 aktive Turniere |
| E2E volle Live-Steuerung | NOT RUN (Seed); Priority-2 PASS |
| Unauth. Preview WebP | BLOCKED (SSO) |

## Verdict

**BEREIT ZUR PRODUKTIONSFREIGABE** — alle Owner-Abnahmen PASS; verbleibende Lücken (SSO-Asset-HEAD, E2E Live-Steuerung Seed, PITR aus) sind transparent und nicht rolloutreifend.
