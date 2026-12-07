# Release 7.1.1 – TEST-REPORT

**Exact HEAD:** `d0ca75b0f68e529275ed08f33802a5e5288407db`

## CI (GitHub Actions am Exact HEAD)

| Prüfung | Ergebnis | Run |
|---|---|---|
| Type check, lint, build and Node CL tests | **PASS** | [47798552024](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47798552024) |
| Disposable PostgreSQL 17 | **PASS** | same |
| Inbox SQL Integration | **PASS** | [47798552128](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47798552128) |
| Release 7.0 E2E | **PASS** (1× Flake reopen → Re-Run PASS) | [47798551976](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47798551976) |
| Vercel Preview | **PASS** | Deployment `3a9iE5rviiZnCND4oBwwxZ6mbAjc` |

## Lokal

| Prüfung | Ergebnis |
|---|---|
| `tsc --noEmit` | **PASS** |
| Lint (0 errors) | **PASS** |
| Production Build | **PASS** |
| `npm run test:cl-ko-timetable` (14) | **PASS** |
| PDF-Matrix 9/9 | **PASS** |
| Admin-Fidelity U13/U8/U15 | **PASS** 3/2/2 |

## Nicht ausgeführt / offen

| Prüfung | Status |
|---|---|
| Owner-Reexport U8/U13/U15 | **NOT RUN** (Owner) |
| Mobile Android Owner | **NOT RUN** |
| U13 produktive Feldkorrektur | **NOT RUN** (Freigabe) |
| Preview-Migration Speichern | **BLOCKED** |
