# Release 7.1.1 Hotfix – Abnahme

**RELEASE 7.1.1 HOTFIX – BLOCKED**

Vollständige Zugangsgültigkeit (Admin-Fenster = Session/Cookie/Countdown) ist ohne prepared Migration auf der shared DB nicht nachweisbar.  
App-seitige Teillieferung (Dark-Mode, Countdown-UI, Soft-Align ohne SSR-Cookie-Write, Mehrfach-Exchange-Hinweise) ist implementiert und CI-grün.  
PDF/Bambini/Turnierbilder Owner-PASS und Helfer-P0 bleiben erhalten. Reset-Migration `20261208160000` bleibt applied (nicht erneut).

Exact HEAD: `ea72938d936c43ddbb7d049eb5ad1087c60656f4`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151 (Draft, MERGEABLE)  
Immutable Preview: https://vf-l-tournament-hnv6l42tc-briefscan-s-projects.vercel.app  
Vercel Deployment: `dpl_3Tc67PrC3ukts1Wyz2uWWLcZ5ww6` · Commit `ea72938` · Preview Ready  
Preview (Branch alias): https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app  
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

## Owner-Testanleitung (Preview `hnv6l42tc` / HEAD `ea72938`)

1. Helfer Desktop + Smartphone, Light + Dark: Mannschaftsnamen, Überschriften, Spielstand lesbar.  
2. Admin Steuerung: Zugang 12h erstellen → Link/QR mehrfach öffnen → Countdown sichtbar.  
3. Nach Freigabe prepared Migration: Idle / Browser zu / Sperre / Reconnect innerhalb 12h; Countdown = „gültig bis“.  
4. Reset nur isoliertes Testturnier; U7/U15 unangetastet.  
5. Public/Admin/Club bei OS Dark unverändert hell.

## Gate-Checkliste

| Gate | Status |
|---|---|
| PDF 14/14 | **PASS** |
| Globale Design-Regression Fix | **PASS** |
| Reset-Migration verify (nicht re-apply) | **PASS** |
| Zugang Session↔Token Bindung auf shared DB | **BLOCKED** |
| CI Exact HEAD = Immutable Preview | **PASS** `ea72938` = `dpl_3Tc67PrC3ukts1Wyz2uWWLcZ5ww6` |
| Owner Design + Zugang + Reset | **OWNER-PENDING** |

Kein Merge / kein Prod-Deploy / keine weiteren Migrationen ohne Freigabe / kein 7.1.2.

**STOP – ausdrückliche Owner-Abnahme / Migrations-Freigabe abwarten.**
