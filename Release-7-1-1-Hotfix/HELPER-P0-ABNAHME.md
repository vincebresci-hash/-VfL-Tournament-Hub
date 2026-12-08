# Release 7.1.1 Hotfix – Helfer-P0 Abnahme

Legende: **PASS** · **FAIL** · **BLOCKED** · **NOT RUN** · **OWNER-PENDING**

## Verdict (aktuell)

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – HELFER-OWNER-ABNAHME AUSSTEHEND**

(Vorheriger Owner-Lauf: **FAIL** · Digest `333169255` · behoben; erneute Owner-Abnahme erforderlich.)

| Gate | Status |
|---|---|
| Owner Desktop/Mobile (erster Lauf) | **FAIL** → behoben |
| Runtime-Ursache nachgewiesen | **PASS** |
| Fix ohne Security-Lockerung / ohne Migration | **PASS** |
| Public-Grant-Nachweis (Owner-Feld) | **PASS** (anon: Feld/Turnier/Matches/Roster/Externe) |
| Preview Feld-SSR ohne Session | **PASS** (200 „Zugang abgelaufen“, kein Digest) |
| Browser-E2E gültiger Helfer (CI, isolierte Seeds, Desktop/Tablet/Mobile) | **PASS** (`Release 7.1 Smart Tournament Control`) |
| CI am Exact HEAD `2208ebb` | **PASS** |
| Helfer-Owner-Abnahme (zweiter Lauf) | **OWNER-PENDING** |

Kein Merge · kein Prod-Deploy · keine Migration · keine produktiven Datenänderungen · kein Start 7.1.2.

## Phase 1 – Owner-Runtime (nachgewiesen)

### Deployment-Abweichung `55q23z2tc` → `jjtg2zabc`

| | Früher bereitgestellte Immutable | Tatsächlich vom Owner genutzt |
|---|---|---|
| URL-Bestandteil | `55q23z2tc` | `jjtg2zabc` |
| Deployment ID | `dpl_CZ9rBbzA9FL4pLZy77rVDuj3La4A` | `dpl_HJiLuSRQvbTDQimGgGhSzrnRm9T9` |
| Commit | `5aa1bc0` | `c2d8618` (Docs-Tip) |
| Environment / Branch / Project | Preview · Hotfix-Branch · `vf-l-tournament-hub` | gleich |

Branch-Alias / neu erzeugte Links folgen dem Tip. Docs-Push erzeugte `jjtg2zabc`; Owner nutzte Tip, nicht die ältere Immutable.

### Error Digest `333169255`

Runtime Logs `dpl_HJiLuSRQvbTDQimGgGhSzrnRm9T9`, Pfad `/helper/feld/97b198ef-…` (U15 Feld 1):

```text
Error: Helfer-Externe konnten nicht geladen werden: permission denied for table tournament_external_teams
  digest: '333169255'
Error: Helfer-Bewerbungen konnten nicht geladen werden: permission denied for table applications
  digest: '721769344'
```

Ablauf: Issue → Exchange → Session → `resolve_helper_session` OK → `loadHelperFieldView` via **service_role SELECT** auf `applications` / `tournament_external_teams` → Throw in `selectWithOptionalDisplayNameColumns` → SSR Error Boundary.

Production-GRANTs: Table-SELECT / `tournament_public_roster` für `anon`/`authenticated`, nicht für `service_role`. Helfer-Mutationen bleiben SECURITY DEFINER RPCs.

## Fix (Code)

- Session resolve: weiter `service_role` + `resolve_helper_session`.
- Feldansicht: **public** `createClient()` + `tournament_public_roster` + externe Teams.
- Kein service_role Table-SELECT auf Teilnehmer-Tabellen.
- Label-Fehler fail-soft (kein SSR-Crash).
- Live-Messages: service_role wenn möglich, sonst public/audience=public.

Commits: `4d56b02` (Fix) · `2208ebb` (Guard-Assertion / Exact HEAD).

## Neue Immutable Preview (ID-verifiziert)

| Feld | Wert |
|---|---|
| Exact HEAD | `2208ebb3cffd9c54fe4aedb62c5be76cfcedceb6` |
| Deployment ID | `dpl_QF6GuynT15odrP9Zs7yMp6mqVA9A` |
| URL | https://vf-l-tournament-2unik3rcu-briefscan-s-projects.vercel.app |
| Branch alias | https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app |
| Environment | Preview |
| Branch | `fix/release-7-1-1-hotfix-bambini-pdf-modes` |

## Owner-Retest (zweite Abnahme)

**Bevorzugt isoliertes Testturnier** für alle Schreibaktionen (Start/Pause/Ergebnis/Widerruf). Der erste Fail lag auf U15 Feld 1 (`97b198ef-…`); bitte dort keine weiteren Wertungs-Schreibtests.

1. SSO → Admin → Steuerung → Helfer-Zugänge.  
2. Kein Unavailable-Banner.  
3. Zugang erstellen → Link + QR.  
4. Separater Browser / Smartphone → Link/QR öffnen.  
5. Feldboard vollständig (kein „This page couldn’t load“, kein Digest).  
6. Start / Pause / Fortsetzen / Ende · Zwischenstand · Live sync · Reload.  
7. Fremdes Feld blockiert / redirect.  
8. Widerruf → Link tot.  
9. Optional Bambini-Testturnier: Steuerung ohne Scoring.

### Direkte Links (Tip `2208ebb`)

Basis: `https://vf-l-tournament-2unik3rcu-briefscan-s-projects.vercel.app`  
Admin-Steuerung (Beispiel U15, nur Lesen/Issue falls nötig): `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/steuerung`  
**Schreibende Helfer-Tests: isoliertes Testturnier wählen.**

## Secret-Entfernung nach finaler Abnahme

Branch-scoped Preview-`SUPABASE_SERVICE_ROLE_KEY` entfernen; Production unverändert.

## Constraints

Keine globale Preview-Freigabe · kein Production-Env-Change · kein Merge · kein Prod-Deploy · keine Migration · Vercel SSO an · kein 7.1.2.
