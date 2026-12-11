# Release 7.1.1 Hotfix – PDF-Abnahmematrix

Legende: **PASS** · **FAIL** · **BLOCKED** · **NOT RUN** · **OWNER-PENDING**

## Owner-Abnahme (Admin-PDF-Exporte)

| Turnier | Seiten | Owner |
|---|---:|---|
| U9 Attinger Cup – vormittags | 2 | **PASS** |
| U9 Attinger Cup – nachmittags | 2 | **PASS** |
| U10 Next Generation Cup | 3 | **PASS** |
| U15 Next Generation Cup | 2 | **PASS** |
| U13 Next Generation Cup | 3 | **PASS** |
| U8 Elektro-Service Schulz Cup | 2 | **PASS** |

**PDF-Owner-Abnahme: 6/6 PASS**

Freigegebene Architektur unverändert: Bambini · Jeder-gegen-jeden · Klassische Gruppen+KO · Champions League · gemeinsames VfL-Design · eigenständige Layoutstrategie je Modus · dynamische Seitenplanung. Keine weiteren PDF-Optimierungen ohne konkreten Fehler. Turnierbilder ≠ PDF-Sponsorenlogos.

## Synthetische Matrix (Chromium, visuell je Seite)

Artefakte: `Release-7-1-1-Hotfix/artifacts/pdf/` · `artifacts/pdf-pages/*-pN.png` · `matrix-summary.json`  
Erneuter Lauf nach Turnierbild-Integration: **PASS** (14/14).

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

## Produktive Turniere (Admin-Fidelity + Owner)

| Turnier | ID | Gespeicherter Modus | Soll | Fidelity | Owner |
|---|---|---|---|---|---|
| U15 NGC | `0ef66a53-…` | champions-league | 2 | PASS | **PASS** |
| U13 NGC | `23050efa-…` | champions-league | 3 | PASS | **PASS** |
| U10 NGC | `308f82ec-…` | CL Top16 / 3 Felder | 3 | PASS | **PASS** |
| U9 Attinger vormittags | `5ab1c30f-…` | null → groups via Topology | 2 | PASS | **PASS** |
| U9 Attinger nachmittags | `d56fa99c-…` | null · gleiche Topology | 2 | PASS | **PASS** |
| U8 Schulz vormittags | `64711cf5-…` | null → groups | 2 | PASS | **PASS** |

## Code-Stand (PDF)

`SchedulePdfDocument` honoriert `plan.secondaryPageStartsAt` auch ohne KO (Round-Robin). Layoutstrategien unverändert durch Turnierbild-Integration.
