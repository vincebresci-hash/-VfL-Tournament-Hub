# Release 7.1.1 Hotfix – Helfer-P0 Abnahme

Legende: **PASS** · **FAIL** · **BLOCKED** · **NOT RUN** · **OWNER-PENDING**

## Verdict (aktuell)

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – HELFER-OWNER-ABNAHME AUSSTEHEND**

| Gate | Status |
|---|---|
| Ursache nachgewiesen | **PASS** |
| Branch-Scope CLI technisch möglich | **PASS** (`vercel env add/list --environment preview --git-branch …`) |
| Branchspezifisches Preview-Secret hinterlegt | **PASS** (nur `Preview (fix/release-7-1-1-hotfix-bambini-pdf-modes)` + unverändertes Production; kein unscoped Preview) |
| Fail-closed Issue/Renew | **PASS** (Code; Sync-Readiness außerhalb `"use server"`) |
| Admin-Hinweis Dienst nicht verfügbar | **PASS** (Code) |
| Immutable Preview mit Secret | **PASS** · `dpl_CZ9rBbzA9FL4pLZy77rVDuj3La4A` · Commit `5aa1bc0` · Preview Ready |
| Exchange-Readiness-Probe | **PASS** · Fake/unknown Token → App-JSON 401 „ungültig…“ (nicht 503 „nicht verfügbar“) |
| Helfer-Unit/Security (lokal/CI) | **PASS** (`test:release7-1-helper` + CI E2E Helper) |
| Vollständige CI am `5aa1bc0` | **PASS** |
| Helfer-Workflow Owner (isoliertes Testturnier) | **OWNER-PENDING** |
| Helfer-Owner-Abnahme | **OWNER-PENDING** |

Kein Merge · kein Prod-Deploy · keine Migration · keine produktiven Datenänderungen · kein Start 7.1.2.

## Identifizierte Hotfix-Preview (kein Regex-First-URL)

Ermittlung per `vercel ls … --meta githubCommitSha=<Exact HEAD>`, danach `vercel inspect` der konkreten Deployment-ID:

| Feld | Wert |
|---|---|
| Project | `vf-l-tournament-hub` (`briefscan-s-projects`) |
| Deployment ID | `dpl_CZ9rBbzA9FL4pLZy77rVDuj3La4A` |
| Environment | **Preview** (`target=preview`) |
| Branch | `fix/release-7-1-1-hotfix-bambini-pdf-modes` |
| Commit | `5aa1bc030267d3438769116c9591613b67258ba9` (`5aa1bc0`) |
| Status | Ready |
| Immutable URL | https://vf-l-tournament-55q23z2tc-briefscan-s-projects.vercel.app |
| Branch alias | https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app |

Vorgänger Exact HEAD `ffe5670` (`dpl_GmpuJ3PQddpNZCM5vjckbf2N7RzT`) war eindeutig Hotfix-Preview, aber **Build Error** (Turbopack: Sync-Export in `"use server"`). Fix-Commit `5aa1bc0` verschiebt Readiness nach `src/lib/control/helper-service-config.ts`.

## Root Cause

1. Admin-Issue nutzt `authenticated` + `issue_tournament_helper_token` (ohne Service-Role) → QR/Link erscheinen aktiv.  
2. Exchange/Resolve/Mutations brauchen `SUPABASE_SERVICE_ROLE_KEY` (GRANT nur `service_role`).  
3. Vercel: Key nur **Production**; Preview (allgemein) **ohne** Key.  
4. Owner auf Preview (nach SSO) → Exchange → „Der Helfer-Dienst ist derzeit nicht verfügbar.“  
5. Production-Exchange mit Fake-Token → **401** ungültig → Service-Role dort **wirksam**.

Shared DB: `NEXT_PUBLIC_SUPABASE_URL` Scope Preview+Production · Projekt `ogopebvpojuvheimzged`.

## Branch-Scope (Option A) – verifiziert

```text
vercel env ls | SERVICE_ROLE
→ SUPABASE_SERVICE_ROLE_KEY  Preview (fix/release-7-1-1-hotfix-bambini-pdf-modes)
→ SUPABASE_SERVICE_ROLE_KEY  Production
→ kein unscoped Preview-SERVICE_ROLE
```

## Fail-closed (implementiert)

- `isHelperServiceConfigured()` in `helper-service-config.ts` prüft nur Präsenz (nie Wert loggen).  
- `issueHelperTokenAction` / `renewHelperTokenAction` brechen ohne Key ab → kein scheinbarer Zugang.  
- Admin-Panel: Banner `data-helper-service-unavailable`, Create/Renew disabled.  
- Widerruf bleibt möglich (kein Exchange nötig).

## Owner-Test (isoliertes Testturnier)

Schreibend **nur** autorisiertes Testturnier. Keine Prod-Turnier-Schreibtests ohne Freigabe.

1. Preview-Admin (SSO) → Steuerung → Helfer-Zugänge.  
2. Kein Unavailable-Banner.  
3. Zugang erstellen → Link/QR.  
4. Separater Browser (ohne Admin) → Link öffnen → Feld-Board.  
5. Start / Pause / Fortsetzen / Ende (nicht Bambini: Zwischenstand).  
6. Live-Ansicht synchron.  
7. Widerruf → Link tot.  
8. Bambini-Testturnier: Steuerung ohne Scoring.

**Keine vollständigen Tokens** in Docs/CI/Chat.

### Owner-Links (aktueller Tip)

Basis (immutable `5aa1bc0`): `https://vf-l-tournament-55q23z2tc-briefscan-s-projects.vercel.app`  
Steuerung: `/admin/turniere/<testturnier-id>/steuerung` (nur isoliertes Testturnier)

## Secret-Entfernung nach Abnahme (vorbereitet)

| Schritt | Aktion |
|---|---|
| 1 | `vercel env remove SUPABASE_SERVICE_ROLE_KEY --environment preview --git-branch fix/release-7-1-1-hotfix-bambini-pdf-modes` (oder Dashboard Delete) |
| 2 | `vercel env list --environment preview --git-branch …` → leer bzgl. SERVICE_ROLE |
| 3 | Production-SERVICE_ROLE unverändert lassen |
| 4 | Alte Preview-Deployments mit privilegiertem Key nicht länger als Abnahme-Nachweis nutzen; Alias/Docs auf Post-Removal-Stand |

## Constraints

Keine globale Preview-Freigabe · kein Production-Env-Change · kein Merge · kein Prod-Deploy · keine Migration · kein Docker-Restore · kein 7.1.2 · Vercel SSO nicht deaktivieren.
