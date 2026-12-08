# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  

**Exact HEAD:** `c78cf308809da3973eee7780f76395137aa394cc`  
**Immutable Preview:** https://vf-l-tournament-jfkn4i05n-briefscan-s-projects.vercel.app  
**Vercel Deployment:** `dpl_8p2hjZadkxLLWntJjSQZ7U4eqnsg` · READY  
**Feature-Freeze:** aktiv

## Gesamtstatus

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

Owner-Abnahmekorrekturen geliefert und auf Hotfix-Branch gepusht:
- Temporäre QR/Link-Abrufbarkeit 30 Minuten (AES-GCM HttpOnly Admin-Cookie, Multi-Entry, kein DB-Klartext)
- Mobile Feldbezeichnung auf dunklem Helfer-Header erzwungen hell
- Weitere-Spiele-Layout (Uhr inkl. „Uhr“, Logos/Namen/VS)

Session-Bind (`…190000`) und Extra-Time (`…200000`) bleiben applied; **keine neue produktive Migration**.

## CI Exact HEAD `c78cf30`

| Check | Run | Ergebnis |
|---|---|---|
| Typecheck/lint/build/CL | [48186190219](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48186190219) | PASS |
| Disposable PostgreSQL 17 | same | PASS |
| Inbox SQL | [48186190630](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48186190630) | PASS |
| E2E | [48186190287](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48186190287) | PASS |
| Vercel | `dpl_8p2hjZadkxLLWntJjSQZ7U4eqnsg` | READY |

## Migrationsstand (shared DB `ogopebvpojuvheimzged`)

| Migration | Status |
|---|---|
| `20261208160000` Reset | applied (unverändert) |
| `20261208190000` Session-Bind | applied (unverändert) |
| `20261208200000` Extra-Time | applied (unverändert) |

## Noch offen

- Owner-Browser-Abnahme (QR 30-Min-Reload, Kontrast, Weitere Spiele, Verlängerung/Zugang)
- Kein Merge / kein Prod-Deploy ohne finale Owner-Abnahme
