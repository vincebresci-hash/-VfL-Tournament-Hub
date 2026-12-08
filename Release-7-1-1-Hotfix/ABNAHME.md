# Release 7.1.1 Hotfix – Abnahme

**RELEASE 7.1.1 HOTFIX – BLOCKED – ZUSÄTZLICHE MIGRATIONSFREIGABE ERFORDERLICH**

Vollständige Zugangsgültigkeit (Admin-Fenster = Session/Cookie/Countdown) ist ohne prepared Migration auf der shared DB nicht nachweisbar.  
App-seitige Lieferung (Dark-Mode Isolation, Countdown-UI, Soft-Align ohne SSR-Cookie-Write, Mehrfach-Exchange, 00:00-Entscheidung, Weitere Spiele, Feldfortschritt, Kontrast) ist implementiert; CI am Exact HEAD **grün**.  
PDF/Bambini/Turnierbilder Owner-PASS und Helfer-P0 bleiben erhalten. Reset-Migration `20261208160000` bleibt applied (nicht erneut).  
Feature-Freeze: keine weiteren Features außerhalb dieses Umfangs.

Exact HEAD: `470cc471815e52a2ace3de204f40faeb6b90e702`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151 (Draft, MERGEABLE)  
Immutable Preview: https://vf-l-tournament-3is1u5sq1-briefscan-s-projects.vercel.app  
Vercel Deployment: `dpl_5kpKtKdgin8rjQH265hR4RoFTDEW` · Commit `470cc47` · Preview Ready  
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
| Helfer Desktop Dark / Mobile Kontrast | **OWNER-PENDING** (Fix shipped) |
| Helfer-Zugang 12h Gültigkeit + Mehrfachnutzung | **BLOCKED** → Freigabe prepared SQL |
| Gültigkeitsanzeige Countdown | **OWNER-PENDING** (UI shipped) |
| Spieluhr 00:00 + Entscheidung | **OWNER-PENDING** (UI shipped) |
| Weitere Spiele / Feldfortschritt / Layout | **OWNER-PENDING** (UI shipped) |
| Spiel zurücksetzen | **OWNER-PENDING** (RPC ready; Prep `RESET-OWNER-ABNAHME-PREP.md`) |
| U7/U15 Fehlstarts | **OWNER-PENDING** (nicht auto-reset) |
| Formale Verlängerung | **OPEN** (keine Architektur) |

## Owner-Testanleitung (Preview `3is1u5sq1` / HEAD `470cc47`)

1. Helfer Desktop + Smartphone, Light + Dark: Feldüberschrift weiß, Reset lesbar, Mannschaftsnamen/Spielstand.  
2. Admin Steuerung: Zugang 12h erstellen → Link/QR mehrfach öffnen → Countdown sichtbar.  
3. Nach Freigabe prepared Migration: Idle / Browser zu / Sperre / Reconnect innerhalb 12h; Countdown = „gültig bis“.  
4. Laufendes Spiel bis 00:00: Uhr stoppt, Entscheidungspanel, kein Auto-Start nächstes Spiel.  
5. „Weitere Spiele“ (4 + Expand), Feldfortschritt, Zuletzt beendet.  
6. Reset nur isoliertes Testturnier; U7/U15 unangetastet.  
7. Public/Admin/Club bei OS Dark unverändert hell.

## Gate-Checkliste

| Gate | Status |
|---|---|
| PDF 14/14 | **PASS** |
| Globale Design-Regression Fix | **PASS** |
| Reset-Migration verify (nicht re-apply) | **PASS** |
| Zugang Session↔Token Bindung auf shared DB | **BLOCKED** |
| CI Exact HEAD = Immutable Preview | **PASS** `470cc47` = `dpl_5kpKtKdgin8rjQH265hR4RoFTDEW` |
| Owner Design + Zugang + Reset + 00:00 UI | **OWNER-PENDING** |

Kein Merge / kein Prod-Deploy / keine weiteren Migrationen ohne Freigabe / kein 7.1.2.

**STOP – ausdrückliche Owner-Abnahme / Migrations-Freigabe abwarten.**
