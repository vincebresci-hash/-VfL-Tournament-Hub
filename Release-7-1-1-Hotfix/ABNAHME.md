# Release 7.1.1 Hotfix – Abnahme

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

Session-Bind und Extra-Time Migrationen sind angewendet und verifiziert.  
Owner-Abnahmekorrekturen (QR 30 Min, Kontrast, Weitere Spiele) sind im Code.  
Feature-Freeze bleibt aktiv. **Keine neue produktive Migration.**

Exact HEAD: *(nach grünem CI)*  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151 (Draft)  
Immutable Preview: *(nach Vercel-Deploy)*

## Owner-Abnahmen

| Thema | Status |
|---|---|
| PDF 14/14 · Bambini · Turnierbilder | PASS |
| Session-Bind Schema | PASS |
| Extra-Time Schema + RPC + Sicherheit | PASS |
| Admin QR/Link 30 Min Reload-Abruf | PASS (technik) · OWNER-PENDING Browser |
| Mobile Feldkontrast Light-Mode | PASS (technik) · OWNER-PENDING Browser |
| Weitere Spiele Layout | PASS (technik) · OWNER-PENDING Browser |
| Helfer-Zugang Browser 12h / Multi-Device | OWNER-PENDING |
| Verlängerung-Ende-zu-Ende im Browser | OWNER-PENDING |
| U7/U15 unverändert | PASS (lesend verifiziert, nicht reset) |

## Gate-Checkliste

| Gate | Status |
|---|---|
| Session-Bind Apply + Verify | PASS |
| Extra-Time Apply + Verify | PASS |
| Keine weitere Prod-Migration | PASS |
| PG17 contracts 205/205 | PASS (vorheriger Stand; unverändert) |
| Helper reveal + Kontrast contracts | PASS lokal |
| CI = Preview = HEAD | OPEN → nach Push |
| Owner Browser-Abnahme | OWNER-PENDING |

**STOP – finale Owner-Abnahme abwarten. Kein Merge / kein Prod-Deploy.**
