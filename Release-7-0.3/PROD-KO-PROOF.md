# Release 7.0.3 – Prod KO Consistency (READ-ONLY)

**Keine Schreiboperation.** Daten via `npx supabase db query --remote --read-only`; Bewertung lokal mit `assessScheduleConsistency`.

## Ergebnis

| Turnier | ID | Alter KO-Check | Neuer KO-Check |
| --- | --- | ---: | ---: |
| U12 | `a6344690-3748-434a-9dfd-d2ebc6f235c8` | **8** | **0** |
| U14 | `82971268-89d3-4f5d-8542-b1c591aa89e3` | **4** | **0** |
| U15 | `0ef66a53-46e4-4bdc-a142-c50f81103f9d` | **4** | **0** |
| U16/U17 | `77199b57-7b98-402a-ae66-229a1f93dc76` | **4** | **0** |

False Positives: **8 / 4 / 4 / 4 → 0 / 0 / 0 / 0**.  
Weitere echte KO-Inkonsistenzen in diesen vier Turnieren: **keine**.

Maschineller Report: `PROD-KO-CONSISTENCY-COMPARE.json`  
Repro-Skript: `run-prod-consistency-compare.mjs` + `prod-fetch-matches.sql`
