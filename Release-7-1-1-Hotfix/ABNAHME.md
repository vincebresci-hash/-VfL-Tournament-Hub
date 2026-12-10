# Release 7.1.1 Hotfix – Abnahme

**TECHNISCHER TEIL-GO – OWNER-ABNAHME / FREIGABEN AUSSTEHEND**

Exact Acceptance Code HEAD: `d958891a464ae9af9bdfa031911ff524922e274f`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Immutable Preview: https://vf-l-tournament-949y88bc2-briefscan-s-projects.vercel.app  
Vercel: `Hnw7qfgTDkVWV6PEGJWRkRS349NX` · READY

| Gate | Status |
|---|---|
| P0 Live-Prognose | PASS (technik) |
| Partner-/Sponsoren + Logo-Display | PASS (technik) · JAKO-DB-URL unverändert |
| U14 Spielreihenfolge (Anzeige) | PASS (technik) |
| U14 KO-Datums-Korrektur (8 Zeilen) | PASS · `U14-SCHEDULE-DATA-CORRECTION.md` |
| U8 Nachmittag KO RCA | PASS · Korrekturvorschlag bereit · **keine Mutation** |
| Systemweite Schedule-Audit | PASS (read-only) · U8 P0 + U10 Hinweis |
| Multi-Field Helper Code | PASS (CI) · Remote-Migration **STOP** |
| PDF 14/14 | PASS (Prior) |
| CI @ `d958891` | PASS (typecheck/lint/build/CL/PG17/inbox/E2E/Vercel) |
| Owner-Browser | OWNER-PENDING |

**STOP.** Kein Merge, kein Prod-Deploy, kein Remote-Migration-Apply, keine U8-Datenkorrektur ohne Freigabe.
