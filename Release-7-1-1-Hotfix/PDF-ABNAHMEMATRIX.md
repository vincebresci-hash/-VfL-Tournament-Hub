# Release 7.1.1 Hotfix – PDF-Abnahmematrix

Legende: **PASS** · **FAIL** · **BLOCKED** · **NOT RUN** · **OWNER-PENDING**

## Synthetische Matrix (Chromium, visuell je Seite)

Artefakte: `Release-7-1-1-Hotfix/artifacts/pdf/` · `artifacts/pdf-pages/*-pN.png` · `matrix-summary.json`  
Jeder Fall prüft Seitenband **und** Modus-Abschnitte (Bambini ohne Tabellen/KO; RR mit Gesamttabelle ohne KO; Groups mit Gruppen+Endrunde; CL mit Liga+Tabelle+KO) plus gemeinsames VfL-Chrome.

| Fall | Modus | Größe | Soll | Ist | Visuell | Ergebnis |
|---|---|---|---|---|---|---|
| bambini-small | Bambini | klein | 1 | 1 | schedule-only | PASS |
| bambini-medium | Bambini | mittel | 1 | 1 | schedule-only | PASS |
| bambini-large | Bambini | groß | 1–2 | 1 | schedule-only | PASS |
| round-robin-small | RR | klein | 1–2 | 1 | schedule+table | PASS |
| round-robin-medium | RR | mittel | 2 | 2 | secondary@standings | PASS |
| round-robin-large | RR | groß | 2–3 | 3 | secondary@standings | PASS |
| classic-2-groups | Groups+KO | klein | 2 | 2 | schedule \| tables+KO | PASS |
| classic-u8-10-1-ko4 | Groups+KO | mittel | 2 | 2 | schedule \| tables+KO | PASS |
| classic-large-16-2-ko8 | Groups+KO | groß | 2–3 | 3 | schedule \| tables+KO | PASS |
| cl-10-1-top4 | CL | klein | 2 | 2 | liga \| table+KO | PASS |
| cl-11-1-top8-u15 | CL | mittel | 2 | 2 | secondary@standings | PASS |
| cl-16-2-top8 | CL | mittel-multi | 2–3 | 3 | multi-field | PASS |
| cl-18-3-x5-top16 | CL | groß | 3 | 3 | tertiary bracket | PASS |
| cl-18-3-x8-top16 | CL | groß denser | 3–4 | 3 | tertiary band | PASS |

Layoutstrategien sind modusgebunden (`bambini` / `round-robin` / `groups` / `cl-*`) und teilen VfL-Header, Sponsorleiste, Result-Boxes und Print-CSS.

## Produktive Turniere (Admin-Fidelity = gleicher Print-CSS-Pfad)

| Turnier | ID | Gespeicherter Modus | Soll | Hotfix Fidelity | Owner Reexport |
|---|---|---|---|---|---|
| U15 NGC | `0ef66a53-…` | champions-league | 2 | **PASS** 2 | OWNER-PENDING |
| U13 NGC | `23050efa-…` | champions-league | 3 | **PASS** 3 | OWNER-PENDING |
| U10 NGC | `308f82ec-…` | champions-league Top16 / 3 Felder | 3 | **PASS** 3 (`u10-admin-fidelity`) | OWNER-PENDING |
| U9 Attinger vormittags | `5ab1c30f-…` | **null** → layout groups via Topology | 2 | **PASS** 2 (`u9-admin-fidelity`) | OWNER-PENDING |
| U9 Attinger nachmittags | `d56fa99c-…` | **null** · gleiche Topology | 2 | PASS (gleiche Strategie; Artefakt vormittags) | OWNER-PENDING |
| U8 Schulz vormittags | `64711cf5-…` | null → groups | 2 | **PASS** 2 | OWNER-PENDING |

Fidelity-Artefakte: `artifacts/admin-fidelity/u9-*`, `u10-*`, `u8-*`, `u13-*`, `u15-*`.

## Code-Fix in diesem Stand

`SchedulePdfDocument` honoriert `plan.secondaryPageStartsAt` auch ohne KO (Round-Robin-Gesamttabelle auf Seite 2) — Matrix und Admin-Pfad synchron.
