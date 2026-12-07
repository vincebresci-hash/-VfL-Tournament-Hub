# Release 7.1.1 Hotfix – PDF-Abnahmematrix

Legende: **PASS** · **FAIL** · **BLOCKED** · **NOT RUN** · **OWNER-PENDING**

## Synthetische Matrix (Chromium, Hotfix HEAD)

Artefakte: `Release-7-1-1-Hotfix/artifacts/pdf/` · Summary: `matrix-summary.json`

| Fall | Modus | Soll | Ist | Ergebnis |
|---|---|---|---|---|
| bambini | Bambini | 1 | 1 | PASS |
| round-robin-small | RR | 1–2 | 1 | PASS |
| round-robin-medium | RR | 2–3 | 2 | PASS |
| classic-2-groups | Groups+KO | 2 | 2 | PASS |
| classic-u8-10-1-ko4 | Groups+KO | 2 | 2 | PASS |
| cl-10-1-top4 | CL | 2 | 2 | PASS |
| cl-10-1-top8 | CL | 2 | 2 | PASS |
| cl-11-1-top8-u15 | CL | 2 | 2 | PASS (secondary@standings) |
| cl-16-2-top8 | CL | 2–3 | 3 | PASS |
| cl-18-3-x5-top16 | CL | 3 | 3 | PASS (U13-Ref) |
| cl-18-3-x8-top16 | CL | 3–4 | 3 | PASS |

## Produktive Turniere

| Turnier | Wettbewerbsmodus | Soll-Seiten | Ist (Owner vor Hotfix) | Hotfix Fidelity | Owner Reexport |
|---|---|---|---|---|---|
| U15 NGC | champions-league | 2 | 3 FAIL | PASS 2 (fidelity) | OWNER-PENDING |
| U13 NGC | champions-league | 3 | 3 PASS | PASS 3 (fidelity) | OWNER-PENDING |
| U10 NGC | champions-league | modusabhängig | Owner FAIL gemeldet | NOT RUN | OWNER-PENDING |
| U9 Attinger | (öffentlich unklar; SQL BLOCKED) | modusabhängig | Owner FAIL gemeldet | NOT RUN | OWNER-PENDING |
| U8 nachmittags | groups-knockout | 2 | 3 | PASS 2 (fidelity) | OWNER-PENDING |

Hinweis: Synthetische Matrix ≠ Owner Admin `window.print()`. Admin-Fidelity und Owner-Reexport bleiben verbindlich.
