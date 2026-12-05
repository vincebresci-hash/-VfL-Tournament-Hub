# Release 7.1 – Abnahme

Stand: 2026-03-05  
Freigabestatus: **NO-GO (Entwicklung)** — Draft PR / Owner Preview ausstehend

## Scope

SMART TOURNAMENT CONTROL Phasen A–F. **Nicht** im Scope: Arena/TV (7.2), Release 7.3, Prod-Migration, Prod-Deploy, Merge ohne Freigabe.

## Checkliste (wird in Phase F befüllt)

### Funktional

- [ ] Control HQ Metriken + Feldübersicht (alle Felder)
- [ ] Desktop / Tablet / Mobile
- [ ] Realtime + Connection-Status + Polling-Fallback
- [ ] Helper QR Issue/Print/Revoke/Renew/Disable-all
- [ ] Session Exchange + URL-Strip + Cookie-Sicherheit
- [ ] Live Scoring Start/Pause/Resume/Finish
- [ ] Interim auf Public Live; Official erst nach Finish
- [ ] Bambini ohne Scoring/Tabellen/KO
- [ ] Zeitmanagement planned/predicted/actual + Confirm-only shifts
- [ ] Konflikt-Assistent Propose/Preview/Confirm/Audit
- [ ] Live Messages Audiences ohne Leak

### Security

- [ ] Hash-only Tokens
- [ ] Kein Anon-Write Matches
- [ ] Kein Service-Role Browser
- [ ] Completed Locks
- [ ] Revoked bleibt revoked nach Reopen
- [ ] Message Audience Isolation

### Technisch

- [ ] tsc / lint / build
- [ ] Unit + PG/RLS + Concurrency
- [ ] Playwright DTM
- [ ] CL 18-Team 3-Feld E2E Sim
- [ ] Regression 6.x / 7.0.x
- [ ] Echte Browser-Screenshots
- [ ] Migration + Rollback Docs aktuell
- [ ] Vercel Preview
- [ ] CI grün auf Final HEAD

## Noch gesperrt

- Merge nach `main`
- Produktive Migrationen auf `ogopebvpojuvheimzged`
- Produktion-Deploy
- Owner-Freigabe Produktion

## Artefakte

- PR: TBD
- CI: TBD
- Preview: TBD
- Screenshots: `Release-7-1/screens/` (Phase F)

## Technisches GO/NO-GO

**NO-GO** — Release noch in Docs/Startphase.
