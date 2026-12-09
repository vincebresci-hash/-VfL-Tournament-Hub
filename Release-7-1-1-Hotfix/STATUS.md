# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  

**Exact HEAD:** `6cbaf4437bcb4086fad1606922b65d7dea5abb45`  
**Immutable Preview:** https://vf-l-tournament-8c2evn27m-briefscan-s-projects.vercel.app  
**Vercel Deployment:** `dpl_EE5ZAsJdptgZSHaNUpjg7wXVgfJp` · READY  
**Feature-Freeze:** aktiv

## Gesamtstatus

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

CI-Port-Fix (`54322 address already in use`) geliefert; KO-Konfiguration unverändert.

## CI Exact HEAD `6cbaf44`

| Check | Run | Ergebnis |
|---|---|---|
| Typecheck/lint/build/CL | [48277796432](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48277796432) | PASS |
| Disposable PostgreSQL 17 | same | PASS |
| Inbox SQL | [48277796129](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48277796129) | PASS |
| E2E (PR) | [48277796047](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48277796047) | PASS |
| E2E (push) | [48277780025](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48277780025) | PASS |
| Vercel | `dpl_EE5ZAsJdptgZSHaNUpjg7wXVgfJp` | READY |

Vorheriger Fehler: E2E `48271572129` (Port 54322) – behoben via `scripts/ci/start-local-supabase.sh` (Cleanup + Retries). Siehe `CI-SUPABASE-PORT-FIX.md`.

## Migrationsstand

| Migration | Status |
|---|---|
| `…160000` / `…190000` / `…200000` | applied (unverändert) |

## Noch offen

- Owner-Browser-Abnahme  
- Kein Merge / kein Prod-Deploy
