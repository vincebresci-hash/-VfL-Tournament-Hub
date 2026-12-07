# Release 7.1.1 Hotfix – PDF-Abnahmematrix (Arbeitsstand)

Legende: **PASS** · **FAIL** · **BLOCKED** · **NOT RUN** · **OWNER-PENDING**

## Öffentliche Turnierliste (lesend, `/turniere`)

Erfasst u. a.: U7–U17 Cups, Sommercups 2027, Sommerspieltage, Juniorinnen, Quali NLZ, Next Generation Cups (U10–U16/U17), Attinger Cup U9, Elektro-Service Schulz U8, Küchen Schüler U7.

Vollständige SQL-Inventur (gespeicherter Modus, Spiele, Felder) lokal **BLOCKED** (keine Service-Role/DB-URL in `.env.local`).

## Bekannte Referenz-IDs (aus Release 7.1.1)

| Turnier | ID | Soll-Seiten | Owner Ist (vor Hotfix) | Status |
|---|---|---|---|---|
| U8 nachmittags (klassisch) | `64711cf5-…` | 2 | 3 | OWNER-PENDING (Fix: groups secondary pack) |
| U13 NGC (CL Top16) | `23050efa-…` | 3 | 3 | PASS erhalten — Regressionsschutz |
| U15 NGC (CL Top8) | `0ef66a53-…` | 2 | 3 (Gesamttabelle isoliert) | Fix: secondary@standings — OWNER-PENDING Reexport |
| U9 / U10 | TBD per Inventar | modusabhängig | Owner FAIL gemeldet | NOT RUN (Inventar/Fidelity) |

## Mode-Matrix (technisch)

| Modus | Klein | Mittel | Groß | Unit-Planner | Fidelity | Owner |
|---|---|---|---|---|---|---|
| Bambini | NOT RUN | NOT RUN | NOT RUN | PARTIAL | NOT RUN | OWNER-PENDING |
| Round-robin | NOT RUN | Unit-Band | NOT RUN | PARTIAL | NOT RUN | OWNER-PENDING |
| Groups+KO | U8-Ref | — | — | PASS planner | NOT RUN hotfix | OWNER-PENDING |
| Champions League | 10 Top4/8 | U15 | U13 | PASS planner | NOT RUN hotfix | OWNER-PENDING |

Wird nach Fidelity-/Matrix-Lauf und CI aktualisiert.
