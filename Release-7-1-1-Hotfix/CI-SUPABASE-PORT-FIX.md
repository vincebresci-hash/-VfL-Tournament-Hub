# CI – Local Supabase Port-Konflikt (54322)

## Symptom

E2E-Lauf `48271572129` (HEAD `a2902e2`) scheiterte bei `supabase start`:

`failed to bind host port for 0.0.0.0:54322 … address already in use`

## Ursache

- Jobs laufen auf **getrennten** GitHub-hosted Runners (kein Shared-Port zwischen E2E und Inbox).
- Champions League Tests nutzen **Disposable PostgreSQL**, nicht Port 54322.
- Der Fehler ist ein **transienter Docker-Host-Port-Race** während des Stack-Starts auf dem E2E-Runner (Partial-Start / Bind-Race), nicht die produktive DB.

## Fix

- `scripts/ci/start-local-supabase.sh`: Cleanup → `supabase start` mit bis zu 3 Retries
- E2E + Inbox SQL Workflows nutzen dieses Script
- Hotfix-Branch in E2E-Push-Trigger aufgenommen
- Keine Prod-DB, keine Secrets, keine Migration

## Unverändert

- KO-/Extra-Time-App-Logik
- Isolation: nur `vfl-tournament-hub-local` / localhost 54321–54322
