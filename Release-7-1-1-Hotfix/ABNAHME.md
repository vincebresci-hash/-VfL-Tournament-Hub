# Release 7.1.1 Hotfix – Abnahme

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – OWNER-ABNAHME AUSSTEHEND**

Exact HEAD: `dd8cb2253f63211e27c07720a8ce822ddb6cc754`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Immutable Preview (Branch): https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app  
(Vercel SSO kann Preview schützen — Auth nicht deaktivieren. Neuer SHA-Deploy folgt dem Push.)

## Direkte Admin-Testlinks (Preview-Basis)

Basis: `https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app`

| Zweck | Pfad |
|---|---|
| U15 Spielplan / PDF | `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan` · `…/spielplan/pdf` |
| U13 Spielplan / PDF | `/admin/turniere/23050efa-5b9a-442b-bd73-5210c696beb4/spielplan` · `…/spielplan/pdf` |
| U10 Spielplan / PDF | `/admin/turniere/308f82ec-7443-4979-9736-162ce2bf2007/spielplan` · `…/spielplan/pdf` |
| U9 Attinger vormittags PDF | `/admin/turniere/5ab1c30f-b7e8-4087-bd64-0b1ba6917960/spielplan/pdf` |
| U9 Attinger nachmittags PDF | `/admin/turniere/d56fa99c-6032-4af2-87e5-e1d24a206b56/spielplan/pdf` |
| U8 Schulz vormittags PDF | `/admin/turniere/64711cf5-f026-43a5-bd8c-d4b9cbe88e8d/spielplan/pdf` |
| Live U15 / U13 / U10 | `/live/0ef66a53-…` · `/live/23050efa-…` · `/live/308f82ec-…` |
| Bambini | Admin → Seed-/Testturnier → Wettbewerbsmodus Bambini → Vorschau → Übernehmen · Live ohne Scores |

## Gate-Checkliste

| # | Voraussetzung | Status |
|---|---|---|
| 1 | Bambini-Workflow funktionsfähig | PASS (Unit + CI E2E) |
| 2 | Bambini ohne Wertung abgesichert | PASS (Priority-2) |
| 3–6 | PDF-Konzepte 4 Modi | PASS |
| 7 | Klein/mittel/groß je Modus | PASS (14 Matrix-Fälle, visuell) |
| 8 | Turniere inventarisiert | PASS Public REST; Applications/Sponsoren BLOCKED |
| 9 | U9/U10/U15 behoben | PASS Fidelity (U9=2, U10=3, U15=2) |
| 10 | U13 = 3 Seiten | PASS |
| 11 | Referenzkonfigurationen | PASS Matrix + Fidelity |
| 12 | Keine 7.1.1-Regression U8/U13/U15 | PASS |
| 13 | Vollständige CI | PENDING HEAD `dd8cb22` |
| 14 | Immutable Preview | PASS Branch-URL |
| 15 | Docs + visuelle Nachweise | PASS; Owner Reexport OWNER-PENDING |

Kein Merge / kein Prod-Deploy / keine Prod-Migration / keine Änderung bestehender Turnierdaten / kein Start 7.1.2 ohne separate Owner-Freigabe.
