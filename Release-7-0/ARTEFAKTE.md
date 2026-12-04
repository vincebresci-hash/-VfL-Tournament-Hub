# Release 7.0 – Artefaktindex

Stand: 2026-12-04 · Code-HEAD `66a8992`

GitHub-Actions-Artefakt `release70-e2e-artifacts`, ID `15834870785`, Lauf
[47321483077](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47321483077),
27.872.748 Bytes, SHA-256
`da2537d7535f742999b30020b341b147ea6aec586db804f2df24b510c86815e8`.

```powershell
gh run download 47321483077 --name release70-e2e-artifacts
```

## Kernevidenz

- `pdf-renders/11-multipage-schedule-1.png` und `-2.png`: tatsächliche beiden
  PDF-Seiten mit Spielplan, K.-o.-Baum und Abschlussplatzierungen.
- `pdf-renders/12-a4-poster.png`, `13-a3-poster.png`: druckgerenderte Poster.
- `metrics/17-pdf-page-counts.json`: alle Seitenzahlverträge PASS.
- `metrics/17-pdf-qr-decode.json`: QR-Decode aus allen echten PDF-Renders PASS.
- `metrics/*realtime.json`, `*polling-fallback.json`: Realtime, Reconnect und
  Polling-Fallback-Messwerte.
- `screenshots/06-team-favorites-mobile.png`: mobile Favoriten ohne Überdeckung.
- `screenshots/full-01-before-start.png` bis `full-09-completed-tournament.png`:
  kompletter 30-Spiel-Lifecycle.
- `screenshots/full-D1-completed-protected.png` bis `full-D6-recompleted.png`:
  Schutz, Reopen, erneute Bearbeitung und erneuter Abschluss.
- `playwright-report/` und `test-results/`: ausführbarer Browsernachweis.

## Datenbanknachweis

Der separate Lauf [47321483122](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47321483122)
enthält PostgreSQL 17.12, 79 angewandte Migrationen und 91/0 Verträge. Die drei
Completed-Lock-Race-Fälle protokollieren jeweils Blocker-/Waiter-PID,
Transaktionsreihenfolge und committed Endzustand.
