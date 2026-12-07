# Release 7.1.1 – TEST-REPORT

**Exact HEAD:** `26d1f7a5333aefe89b0c7fb9787a9ad96b47ac93`  
**Preflight:** `PRODUCTION-PREFLIGHT-7.1.1.md` · **BEREIT ZUR PRODUKTIONSFREIGABE**

## CI (Exact HEAD)

| Prüfung | Ergebnis | Run |
|---|---|---|
| Type/Lint/Build/CL | **PASS** | [47804417223](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47804417223) |
| Disposable PG17 | **PASS 170/170** · 90 Migrationen | same |
| Inbox SQL | **PASS** 18/18 · 7.1.1 apply ok | [47804417362](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47804417362) |
| E2E | **PASS** | [47804417197](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47804417197) |
| Vercel | **PASS** | tip Preview `l7bklsiyn` |

## Lokal (Preflight)

| Prüfung | Ergebnis |
|---|---|
| display-name + Bambini unit | **PASS** 8/8 |
| team-names | **PASS** 6/6 |
| live-display-name | **PASS** 1/1 |
| KO timetable | **PASS** 14/14 |
| PDF layout | **PASS** 11/11 |
| Prod migration dry-run | **PASS** (2 pending, not applied) |
| Prod schema probe | **PASS** (7.1.1 objects absent, expected) |

## Owner

| Prüfung | Ergebnis |
|---|---|
| PDF Preview | **PASS** |
| Mobile Preview | **PASS** |
| Namen/Bambini speichern Preview | **BLOCKED** (Migration) |

## Nach Freigabe / NOT RUN

Prod-Smoke Namen/Bambini · U13 Korrektur · Merge/Deploy.
