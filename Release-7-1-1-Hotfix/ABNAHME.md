# Release 7.1.1 Hotfix – Abnahme

**RELEASE 7.1.1 HOTFIX – BLOCKED – ZUSÄTZLICHE MIGRATIONSFREIGABE ERFORDERLICH**

Session-Bind **applied**. Gesamtturnierfortschritt **shipped**. Formale Verlängerung App gated / Prepared **nicht** applied.  
CI am Exact HEAD **grün**. Feature-Freeze aktiv.

Exact HEAD: `3f0324e9d292014f01c5f1042adc667c07713477`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151 (Draft, MERGEABLE)  
Immutable Preview: https://vf-l-tournament-1bju5et1v-briefscan-s-projects.vercel.app  
Vercel Deployment: `dpl_AuVP7gPkyfKFuLxVwUwyChaP1JUb` · Commit `3f0324e` · READY  
Branch alias: https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app  

## Owner-Abnahmen

| Thema | Status |
|---|---|
| PDF 14/14 · Bambini · Turnierbilder | **PASS** |
| Session-Bind Schema | **PASS** applied |
| Helfer-Zugang Browser 12h / Multi-Device | **OWNER-PENDING** |
| Gesamtturnierfortschritt UI | **OWNER-PENDING** |
| Formale Verlängerung produktiv | **BLOCKED** (`…200000`) |
| U7/U15 | **OWNER-PENDING** (nicht auto-reset) |

## Owner-Testanleitung (Preview `1bju5et1v` / HEAD `3f0324e`)

1. Helfer Light/Dark: Feld weiß, Reset lesbar, Countdown, Mein Spielfeld + Gesamtturnier.  
2. Zugang 12h: Link/QR mehrfach, Idle/Sperre/Reconnect → Countdown = Admin-Ablauf.  
3. 00:00 Entscheidung; Verlängerung-Button nur wenn `extra_time_minutes` gesetzt (nach Freigabe).  
4. Reset nur Testturnier; U7/U15 unangetastet.  

## Gate-Checkliste

| Gate | Status |
|---|---|
| Session-Bind Apply + Verify | **PASS** |
| CI = Preview = HEAD | **PASS** `3f0324e` = `dpl_AuVP7gPkyfKFuLxVwUwyChaP1JUb` |
| Extra-Time Apply | **BLOCKED** |
| Owner Browser-Abnahme | **OWNER-PENDING** |

**STOP – Extra-Time-Freigabe bzw. finale Owner-Abnahme abwarten.**
