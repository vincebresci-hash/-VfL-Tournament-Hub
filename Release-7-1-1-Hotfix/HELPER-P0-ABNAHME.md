# Release 7.1.1 Hotfix – Helfer-P0 Abnahme

Legende: **PASS** · **FAIL** · **BLOCKED** · **NOT RUN** · **OWNER-PENDING**

## Verdict (aktuell)

**RELEASE 7.1.1 HOTFIX – TECHNISCHER NO-GO – P0 HELFER-ZUGANG**

| Gate | Status |
|---|---|
| Ursache nachgewiesen | **PASS** |
| Branch-Scope CLI technisch möglich | **PASS** (`vercel env add/list --environment preview --git-branch …`) |
| Branchspezifisches Preview-Secret hinterlegt | **OWNER-PENDING** (Dashboard, kein Production-Pull) |
| Fail-closed Issue/Renew | **PASS** (Code) |
| Admin-Hinweis Dienst nicht verfügbar | **PASS** (Code) |
| Immutable Preview mit Secret | **BLOCKED** bis Secret gesetzt + Redeploy |
| Helfer-Workflow / Security Tests | **NOT RUN** (wartet auf Preview-Secret) / CI-Unit lokal **PASS** |
| Helfer-Owner-Abnahme | **OWNER-PENDING** |

Kein Merge · kein Prod-Deploy · keine Migration · keine produktiven Datenänderungen.

## Root Cause

1. Admin-Issue nutzt `authenticated` + `issue_tournament_helper_token` (ohne Service-Role) → QR/Link erscheinen aktiv.  
2. Exchange/Resolve/Mutations brauchen `SUPABASE_SERVICE_ROLE_KEY` (GRANT nur `service_role`).  
3. Vercel: Key nur **Production**; Preview (allgemein) **ohne** Key.  
4. Owner auf Preview (nach SSO) → Exchange → „Der Helfer-Dienst ist derzeit nicht verfügbar.“  
5. Production-Exchange mit Fake-Token → **401** ungültig → Service-Role dort **wirksam**.

Shared DB: `NEXT_PUBLIC_SUPABASE_URL` Scope Preview+Production · Projekt `ogopebvpojuvheimzged`.

## Branch-Scope (Option A) – CLI-Nachweis

Installierte CLI: **Vercel 68.7.0**.

Bestätigt via `--help`:

```text
vercel env add <name> --environment preview --git-branch <BRANCH>
vercel env list --environment preview --git-branch <BRANCH>
```

Verifikation vor Secret-Set (exit 0):

```text
vercel env list --environment preview --git-branch fix/release-7-1-1-hotfix-bambini-pdf-modes
→ No Environment Variables found   (noch kein branchspezifischer SERVICE_ROLE)

vercel env ls | SERVICE_ROLE
→ nur Production
```

**Falls Branch-Beschränkung im Dashboard nicht wählbar wäre → STOP (kein Fallback auf globale Preview).**  
CLI-seitig ist Branch-Scope verfügbar und genehmigt.

## Dashboard-Anleitung (bevorzugt – kein Production-Pull)

Keine CLI-`env pull` sämtlicher Production-Secrets. Einzelnen Schlüssel im Dashboard setzen:

1. Vercel → Projekt `vf-l-tournament-hub` → **Settings** → **Environment Variables**.  
2. **Add** / vorhandene Production-`SUPABASE_SERVICE_ROLE_KEY` **nicht** ändern.  
3. Neue Variable: Name `SUPABASE_SERVICE_ROLE_KEY`  
   - Environment: **Preview**  
   - **Git Branch**: genau `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
   - Type: **Sensitive / Secret**  
   - Wert: derselbe Production-Service-Role-Wert (manuell aus bestehendem Secret-Store / Vercel Production UI „Reveal“ nur lokal sichtbar, nicht committen).  
4. Speichern.  
5. Verifizieren (CLI, keine Werte):

```bash
vercel env list --environment preview --git-branch fix/release-7-1-1-hotfix-bambini-pdf-modes
# muss SUPABASE_SERVICE_ROLE_KEY listen (Hidden)

vercel env ls
# Production-SERVICE_ROLE unverändert; kein unscoped Preview-SERVICE_ROLE
```

6. Hotfix-Branch **neu deployen** (leerer Commit oder Redeploy des Tip-Deployments), damit Build die Variable erhält.  
7. Nach Abnahme: branchspezifische Variable **entfernen** + privilegierte Preview-Deployments stilllegen (siehe unten).

## Fail-closed (implementiert)

- `isHelperServiceConfigured()` prüft nur Präsenz von `SUPABASE_SERVICE_ROLE_KEY` (nie Wert loggen).  
- `issueHelperTokenAction` / `renewHelperTokenAction` brechen ohne Key ab → kein scheinbarer Zugang.  
- Admin-Panel: Banner `data-helper-service-unavailable`, Create/Renew disabled.  
- Widerruf bleibt möglich (kein Exchange nötig).

## Owner-Test (nach Secret + Redeploy) – isoliertes Testturnier

Schreibend **nur** autorisiertes Testturnier. Keine Prod-Turnier-Schreibtests ohne Freigabe.

1. Preview-Admin → Steuerung → Helfer-Zugänge.  
2. Kein Unavailable-Banner.  
3. Zugang erstellen → Link/QR.  
4. Separater Browser (ohne Admin) → Link öffnen → Feld-Board.  
5. Start / Pause / Fortsetzen / Ende (nicht Bambini: Zwischenstand).  
6. Live-Ansicht synchron.  
7. Widerruf → Link tot.  
8. Bambini-Testturnier: Steuerung ohne Scoring.

**Keine vollständigen Tokens** in Docs/CI/Chat.

## Secret-Entfernung nach Abnahme (vorbereitet)

| Schritt | Aktion |
|---|---|
| 1 | `vercel env remove SUPABASE_SERVICE_ROLE_KEY --environment preview --git-branch fix/release-7-1-1-hotfix-bambini-pdf-modes` (oder Dashboard Delete) |
| 2 | `vercel env list --environment preview --git-branch …` → leer bzgl. SERVICE_ROLE |
| 3 | Production-SERVICE_ROLE unverändert lassen |
| 4 | Alte Preview-Deployments mit privilegiertem Key nicht länger als Abnahme-Nachweis nutzen; Alias/Docs auf Post-Removal-Stand |

## Nächste technische Schritte (nach Dashboard-Secret)

1. Tip pushen / Redeploy Hotfix-Branch.  
2. Immutable Preview + Exchange-Probe (Fake-Token → 401 App-JSON, nicht „nicht verfügbar“).  
3. CI vollständig.  
4. Docs/Preflight aktualisieren → **TECHNISCHER GO – HELFER-OWNER-ABNAHME AUSSTEHEND**.

## Constraints

Keine globale Preview-Freigabe · kein Production-Env-Change · kein Merge · kein Prod-Deploy · keine Migration · kein Docker-Restore · kein 7.1.2.
