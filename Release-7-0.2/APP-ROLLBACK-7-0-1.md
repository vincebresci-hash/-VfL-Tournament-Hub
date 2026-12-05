# App-Rollback Notes → Release 7.0.1 (`24123a9`)

**Status:** dokumentiert, **nicht ausgeführt**.  
Ziel-SHA: `24123a905285bc1b99e1d6cb7292e28cf3a588b6` (aktueller `main` / Production).  
Prod-URL: https://vf-l-tournament-hub.vercel.app

## Wann

Nur wenn nach Merge/Deploy von Release 7.0.2 ein App-Regress vorliegt und der Owner Rollback freigibt.

## Schritte (nicht ausführen ohne Freigabe)

1. **Vercel Production** auf das Deployment zu Commit `24123a9` zurücksetzen  
   (Dashboard → Project `vf-l-tournament-hub` → Deployments → Production-Deployment von `24123a9` → Promote / Rollback).  
   Alternativ: Revert-PR / `git revert` der Merge-Commits von PR #144 auf `main` und normalen Production-Deploy abwarten.
2. **Smoke** auf Production: `/`, `/turniere`, ein KSK-Detail, U12 Roster/Live.
3. **DB:** App-Rollback allein lässt Migrationen stehen. Falls auch DB zurück soll:
   - `DROP FUNCTION IF EXISTS public.club_public_identity(uuid[]);`
   - `Release-7-0.2/ROLLBACK-create_club_applications.sql` anwenden (Live-Dump inkl. Grants).
4. **Nicht** rückgängig machen: Normannia-Datenkorrektur, U14-Schedule, produktive Image-Pfade.

## Hinweise

- Vercel CLI war in der Preflight-Session **logged out**; Rollback über GitHub Deployments / Vercel Dashboard.
- Vorheriges erfolgreiches Production-Deployment: GitHub Deployment `8300723454`, SHA `24123a9`, `2026-12-05T00:10:53Z`, state `success`.
