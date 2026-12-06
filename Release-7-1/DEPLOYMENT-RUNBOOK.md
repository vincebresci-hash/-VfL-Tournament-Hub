# Release 7.1 – Deployment Runbook

Stand: 2026-03-05  
**Status: GESPERRT** — kein Prod-Deploy ohne explizite Freigabe

## Umgebungen

| Env | Zweck | Migrationen |
|-----|-------|-------------|
| Local | Dev | Apply erlaubt |
| CI / Preview | Verifikation | Apply auf isolierte Test-DB |
| Production `ogopebvpojuvheimzged` | Live | **Nur nach Freigabe** |

## Vercel

- Bestehendes Projekt wiederverwenden (kein neues)
- Preview-Deploy über Draft PR
- Production: manueller Promote **nach** Freigabe + Migration-Freigabe
- `NEXT_PUBLIC_SITE_URL` bleibt Produktions-Origin für QR

## Deploy-Reihenfolge (nach Freigabe)

1. Preflight: Backup/Snapshot bestätigt (analog 7.0)
2. Additive Migrationen in Reihenfolge `2026120612*` anwenden
3. RPC Grants verifizieren
4. Realtime Publication Membership prüfen
5. App-Deploy Production
6. Smoke: HQ, Helper Exchange, Live Interim, Message public filter
7. Rollback-Plan bereithalten (`MIGRATION-ROLLBACK.md`)

## Feature Soft-Disable (ohne DB-Drop)

- Admin-Nav-Link zur Steuerung ausblenden / Flag
- Helper Exchange Route 503/410
- Interim-Spalten ignorieren (UI liest Official)

## Verboten ohne Freigabe

- `supabase db push` gegen Prod
- Merge + Auto-Prod
- Spielplan-Regen auf Prod-Turnieren
- Score-Änderungen an Prod-Matches zu Testzwecken
- DB Restore auf Prod
