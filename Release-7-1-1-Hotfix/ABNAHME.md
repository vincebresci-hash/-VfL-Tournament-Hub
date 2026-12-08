# Release 7.1.1 Hotfix – Abnahme

**RELEASE 7.1.1 HOTFIX – BLOCKED – ZUSÄTZLICHE MIGRATIONSFREIGABE ERFORDERLICH**

Session-Bind auf shared DB **applied**. Gesamtturnierfortschritt **shipped**.  
Formale Verlängerung: App **gated** + Prepared SQL; Apply **nicht** freigegeben → kein vollständiger technischer GO.  
PDF/Bambini/Bilder Owner-PASS und Helfer-P0 erhalten. Feature-Freeze aktiv.

Exact HEAD: *(nach CI-grünem Push hier pinnen)*  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151 (Draft)  
Immutable Preview: *(nach Deploy)*  

## Owner-Abnahmen

| Thema | Status |
|---|---|
| PDF 14/14 · Bambini · Turnierbilder | **PASS** |
| Helfer-P0 / Design-Isolation | **PASS** (technisch) |
| Session-Bind Schema | **PASS** applied |
| Helfer-Zugang Browser 12h / Multi-Device | **OWNER-PENDING** |
| Gesamtturnierfortschritt UI | **OWNER-PENDING** |
| Formale Verlängerung produktiv | **BLOCKED** (Freigabe `…200000`) |
| U7/U15 Fehlstarts | **OWNER-PENDING** (nicht auto-reset) |

## Gate-Checkliste

| Gate | Status |
|---|---|
| Session-Bind Apply + Verify | **PASS** |
| Reset-Migration unverändert | **PASS** |
| Extra-Time Apply | **BLOCKED** |
| CI = Immutable Preview = HEAD | **PENDING** Push |
| Owner Browser-Abnahme | **OWNER-PENDING** |

Kein Merge / kein Prod-Deploy / kein Extra-Time Apply / kein 7.1.2.

**STOP – Extra-Time-Freigabe bzw. finale Owner-Abnahme abwarten.**
