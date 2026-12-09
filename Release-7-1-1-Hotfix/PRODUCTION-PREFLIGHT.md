# Release 7.1.1 Hotfix – Production Preflight

Stand: 2026-12-09 · kein Merge · kein Prod-Deploy

## Verdict

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

Exact HEAD: `c7b23553e09e874fe6b652e135ef71a12f1bb77b`  
Preview: https://vf-l-tournament-l0czm7v0v-briefscan-s-projects.vercel.app  
Deployment: `dpl_GoiUbBt5Nqr89k9GP6aeqQN2tspz` · READY

## Migrationen (unverändert)

| Migration | Status |
|---|---|
| `…160000` Reset | applied |
| `…190000` Session-Bind | applied |
| `…200000` Extra-Time | applied |

Keine weitere produktive Migration. Keine pauschale Änderung bestehender Turnierregeln (`extra_time_minutes` bleibt NULL bis Admin speichert).

## KO-Wiring (Hotfix)

- Admin: Spielparameter „Verlängerung (K.-o., Minuten)“
- Helfer: ET-first UX; Pause bei Expiry ausgeblendet; Zuletzt beendet mit `n.E.`
