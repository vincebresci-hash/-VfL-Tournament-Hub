# Release 7.1.1 Hotfix – Abnahme

**RELEASE 7.1.1 HOTFIX – BLOCKED**

Vollständige Zugangsgültigkeit (Admin-Fenster = Session/Cookie/Countdown) ist ohne prepared Migration auf der shared DB nicht nachweisbar.  
App-seitige Teillieferung (Dark-Mode, Countdown-UI, Soft-Align, Mehrfach-Exchange-Hinweise) ist implementiert.  
PDF/Bambini/Turnierbilder Owner-PASS und Helfer-P0 bleiben erhalten. Reset-Migration `20261208160000` bleibt applied (nicht erneut).

Exact HEAD: *(nach Push/CI pin)*  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Immutable Preview: *(neu nach Push)*  
(Vercel SSO aktiv — nicht deaktiviert.)

## Owner-Abnahmen

| Thema | Status |
|---|---|
| Admin-PDF Exporte / Matrix 14/14 | **PASS** |
| Bambini-Workflow | **PASS** |
| Turnierbilder | **PASS** |
| Helfer-P0 Crash-Fix | **PASS** (technisch) |
| Public + Admin + Club Design (OS Dark) | **OWNER-PENDING** |
| Helfer Desktop Dark Kontrast | **OWNER-PENDING** (Fix shipped) |
| Helfer-Zugang 12h Gültigkeit + Mehrfachnutzung | **BLOCKED** → Freigabe prepared SQL |
| Gültigkeitsanzeige Countdown | **OWNER-PENDING** (UI shipped) |
| Spiel zurücksetzen | **OWNER-PENDING** (RPC ready; Prep `RESET-OWNER-ABNAHME-PREP.md`) |
| U7/U15 Fehlstarts | **OWNER-PENDING** (nicht auto-reset) |

## Owner-Testfokus (nach neuer Preview)

1. Helfer Desktop/Smartphone Light+Dark: Mannschaftsnamen/Überschriften lesbar.  
2. Admin: Zugang 12h erstellen → Link/QR mehrfach → Countdown = „gültig bis“.  
3. Nach Freigabe prepared Migration: Idle / Browser zu / Sperre / Reconnect innerhalb 12h.  
4. Reset nur auf isoliertem Testturnier; U7/U15 unangetastet.

## Gate-Checkliste

| Gate | Status |
|---|---|
| PDF 14/14 | **PASS** |
| Globale Design-Regression Fix | **PASS** |
| Reset-Migration verify (nicht re-apply) | **PASS** |
| Zugang Session↔Token Bindung auf shared DB | **BLOCKED** |
| CI Exact HEAD = Immutable Preview | **PENDING** |
| Owner Design + Zugang + Reset | **OWNER-PENDING** |

Kein Merge / kein Prod-Deploy / keine weiteren Migrationen ohne Freigabe / kein 7.1.2.

**STOP – ausdrückliche Owner-Abnahme / Migrations-Freigabe abwarten.**
