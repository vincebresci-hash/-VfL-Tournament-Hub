# Release 7.1.1 Hotfix – Abnahme

**Status: TECHNISCHER NO-GO (noch offen)** — CI E2E ausstehend, Bambini-E2E NOT RUN, Owner Admin-PDF OWNER-PENDING.

Exact HEAD: `1c4d3a4`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Preview: https://vf-l-tournament-3ptou7piq-briefscan-s-projects.vercel.app  
(Vercel SSO kann Preview schützen — Auth nicht deaktivieren.)

## Direkte Testlinks (Preview; SSO möglich)

Basis: `https://vf-l-tournament-3ptou7piq-briefscan-s-projects.vercel.app`

| Zweck | Pfad |
|---|---|
| U15 Spielplan / PDF | `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan` · `…/spielplan/pdf` |
| U13 Spielplan / PDF | `/admin/turniere/23050efa-5b9a-442b-bd73-5210c696beb4/spielplan` · `…/spielplan/pdf` |
| U8 PDF | `/admin/turniere/64711cf5-f026-43a5-bd8c-d4b9cbe88e8d/spielplan/pdf` |
| Live U15 / U13 | `/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d` · `/live/23050efa-5b9a-442b-bd73-5210c696beb4` |
| Bambini-Konfiguration | Admin → geeignetes Turnier ohne Ergebnisse → Wettbewerbsmodus Bambini |

## Gate-Checkliste

| # | Voraussetzung | Status |
|---|---|---|
| 1 | Bambini-Workflow funktionsfähig | PASS code; E2E NOT RUN |
| 2 | Bambini ohne Wertung abgesichert | PASS guards EXIST |
| 3–6 | PDF-Konzepte 4 Modi | PASS synthetisch; Owner PENDING |
| 7 | Klein/mittel/groß je Modus | PARTIAL Matrix |
| 8 | Alle Turniere inventarisiert | PARTIAL (öffentlich); SQL BLOCKED |
| 9 | U9/U10/U15 behoben | U15 technisch PASS; U9/U10 NOT RUN |
| 10 | U13 = 3 Seiten | PASS fidelity |
| 11 | Referenzkonfigurationen | PASS Matrix |
| 12 | Keine 7.1.1-Regression | PARTIAL |
| 13 | Vollständige CI | PARTIAL (Type/Lint/Build/PG PASS; E2E pending) |
| 14 | Immutable Preview | PASS (Vercel) |
| 15 | Docs + visuelle Nachweise | PARTIAL |

Kein Merge / kein Prod-Deploy ohne neue Owner-Freigabe.
