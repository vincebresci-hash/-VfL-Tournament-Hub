# Release 7.1.1 Hotfix – Abnahme

**TECHNISCHER TEIL-GO – OWNER-ABNAHME / FREIGABEN AUSSTEHEND**

Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`

| Gate | Status |
|---|---|
| P0 Live-Prognose | PASS (technik) |
| Partner-/Sponsoren + Logo-Display | PASS (technik) · JAKO-DB-URL unverändert |
| U14 Spielreihenfolge (Anzeige) | PASS (technik) |
| U14 KO-Datums-Korrektur (8 Zeilen) | PASS · `U14-SCHEDULE-DATA-CORRECTION.md` |
| U8 Nachmittag KO RCA | PASS · Korrekturvorschlag bereit · **keine Mutation** |
| Systemweite Schedule-Audit | PASS (read-only) · U8 P0 + U10 Hinweis |
| Multi-Field Helper Code | PASS (lokal/CI) · Remote-Migration **STOP** |
| PDF 14/14 | PASS (Prior) |
| Owner-Browser | OWNER-PENDING |

**STOP.** Kein Merge, kein Prod-Deploy, kein Remote-Migration-Apply, keine U8-Datenkorrektur ohne Freigabe.
