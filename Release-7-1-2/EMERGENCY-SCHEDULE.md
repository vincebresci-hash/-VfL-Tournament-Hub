# Emergency Schedule Management (P1)

Stand: 2026-12-26

Admin-only. Preview → confirm → persist. Frozen matches stay.

| Action | Behavior |
|---|---|
| Mannschaftsersatz | Open matches + group membership; no payment/result/PII transfer |
| Spiel verschieben | Field/time of one open match |
| Felder tauschen | Two open matches |
| Freie Fenster | Read-only gaps |
| Teiloptimierung | Optimizer only on selected open matches; others treated as fixed |

Apply uses sequential admin updates with restore-on-failure. No new DB RPC. Full optimizer apply stays disabled.

UI: Spielplan → **Notfall-Spielplan**.
