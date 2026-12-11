# Release 7.1.1 Hotfix – Production Preflight

Stand: 2026-12-11 · **RELEASE GO** · kein Merge/Deploy ohne Owner-Freigabe

## Verdict

**RELEASE GO – FINALE OWNER-FREIGABE AUSSTEHEND**

## Exact Acceptance Pins

- Exact Release / Acceptance Code: `348309441f30e2bca87286bec3d145dad0ea14f5` (`3483094`)
- Docs tip last ChatGPT-verified: `cf75604`
- Immutable Preview: `https://vf-l-tournament-9nw4eqzjc-briefscan-s-projects.vercel.app`
- Preview Deployment-ID: `8467840674`
- Current Production SHA: `537ea3ea1abdee26f2ac870dba4abebe2d0cbd8b` (`537ea3e`)
- Current Production Deployment-ID: `8346678852`
- CI: CL / inbox / PG17 / E2E / Vercel **PASS**
- Remote tip: `20261210150000` · `ogopebvpojuvheimzged`
- PDF 14/14 · Mobile DOM 24/24 · Owner visual 8/8

## Productive data (read-only)

- Inventory: `artifacts/release-gate-match-inventory.json`
- Live count **0** · U13 trio **reset PASS** · U8 **4/4** · U14 **8/8**
- **No resets / no data changes performed**

## Backup / rollback

- Dump: `release-7-1-1-hotfix-multi-field-mig-202612101516380.dump`
- SHA-256 `BAA402C75740F5A50E163712A8A23A6D40EE5D2A273A6DCC05B7AA8822D916BC` · `pg_restore -l` TABLE DATA 46
- App rollback target: Production `537ea3e` / `8346678852`
- DB rollback: isolation-only restore; no auto-migrate on deploy

## Freigabegrenzen

Kein Merge · kein Prod-Deploy · keine Migration · keine Datenänderungen · keine Auto-Resets · kein 7.1.2+

Full report: `FINAL-RELEASE-GATE.md`

