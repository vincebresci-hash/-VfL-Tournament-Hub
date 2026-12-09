# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  

**Exact HEAD:** `c7b23553e09e874fe6b652e135ef71a12f1bb77b`  
**Immutable Preview:** https://vf-l-tournament-l0czm7v0v-briefscan-s-projects.vercel.app  
**Vercel Deployment:** `dpl_GoiUbBt5Nqr89k9GP6aeqQN2tspz` · READY  
**Feature-Freeze:** aktiv

## Gesamtstatus

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

KO-Owner-Prüfung umgesetzt (ohne neue Migration / ohne Auto-Änderung bestehender Turniere):
- Admin Spielparameter: Verlängerung konfigurierbar (leer = direkt Elfmeter)
- Helfer: ET zuerst, dann Elfmeter; Pause bei 00:00 ausgeblendet
- Zuletzt beendet: offizielles Ergebnis inkl. n.E.; Bambini ohne Ergebnis

Siehe `KO-EXTRA-TIME-OWNER-CHECK.md`.

## CI Exact HEAD `c7b2355`

| Check | Run | Ergebnis |
|---|---|---|
| Typecheck/lint/build/CL | [48269759468](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48269759468) | PASS |
| Disposable PostgreSQL 17 | same | PASS |
| Inbox SQL | [48269759503](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48269759503) | PASS |
| E2E | [48269760082](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48269760082) | PASS |
| Vercel | `dpl_GoiUbBt5Nqr89k9GP6aeqQN2tspz` | READY |

## Migrationsstand (shared DB `ogopebvpojuvheimzged`)

| Migration | Status |
|---|---|
| `20261208160000` Reset | applied (unverändert) |
| `20261208190000` Session-Bind | applied (unverändert) |
| `20261208200000` Extra-Time | applied (unverändert) |

## Noch offen

- Owner-Browser-Abnahme KO-Flow / Visuals
- Kein Merge / kein Prod-Deploy
