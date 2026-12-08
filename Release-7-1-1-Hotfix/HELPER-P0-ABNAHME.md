# Release 7.1.1 Hotfix – Helfer-P0 Abnahme

Legende: **PASS** · **FAIL** · **BLOCKED** · **NOT RUN** · **OWNER-PENDING**

## Verdict (aktuell)

**RELEASE 7.1.1 HOTFIX – TECHNISCHER NO-GO – P0 HELFER-ZUGANG**

| Gate | Status |
|---|---|
| Owner Desktop/Mobile Helfer-Zugang | **FAIL** („This page couldn’t load…“, Digest `333169255`) |
| Tatsächliches Owner-Deployment identifiziert | **PASS** · `jjtg2zabc` / `dpl_HJiLuSRQvbTDQimGgGhSzrnRm9T9` |
| Runtime-Ursache nachgewiesen | **PASS** (siehe Phase 1) |
| Fix + Browser-Nachweis gültiger Zugang | **IN PROGRESS** |
| Helfer-Owner-Abnahme | **FAIL** → erneut nach Fix |

Kein Merge · kein Prod-Deploy · keine Migration · keine produktiven Datenänderungen · kein Start 7.1.2.

## Phase 1 – Owner-Runtime (nachgewiesen)

### Deployment-Abweichung `55q23z2tc` → `jjtg2zabc`

| | Früher bereitgestellte Immutable | Tatsächlich vom Owner genutzt |
|---|---|---|
| URL-Bestandteil | `55q23z2tc` | `jjtg2zabc` (`vf-l-tournament-jjtg2zabc-…`) |
| Deployment ID | `dpl_CZ9rBbzA9FL4pLZy77rVDuj3La4A` | `dpl_HJiLuSRQvbTDQimGgGhSzrnRm9T9` |
| Commit | `5aa1bc0` (Build-Fix) | `c2d8618` (Docs-Tip, ~7 min vor Owner-Fail) |
| Environment | Preview | Preview |
| Branch | `fix/release-7-1-1-hotfix-bambini-pdf-modes` | gleich |
| Project | `vf-l-tournament-hub` | gleich |

Ursache der Abweichung: Branch-Alias `…-git-fix-release-3ca0e1-…` und neu erzeugte Helfer-Links zeigen auf den **aktuellen Tip**. Docs-Push `c2d8618` erzeugte neues Tip-Deployment `jjtg2zabc`; Owner hat Tip/Alias genutzt, nicht die ältere Immutable `55q23z2tc`.

### Error Digest `333169255`

Vercel Runtime Logs (`dpl_HJiLuSRQvbTDQimGgGhSzrnRm9T9`, Pfad `/helper/feld/97b198ef-…`):

```text
Error: Helfer-Externe konnten nicht geladen werden: permission denied for table tournament_external_teams
  digest: '333169255'

Error: Helfer-Bewerbungen konnten nicht geladen werden: permission denied for table applications
  digest: '721769344'
```

Ablauf bis zum Crash:

1. Helfer-Zugang erstellen + Link/QR → **OK** (Owner erreichte Feld-URL).
2. Token-Exchange + Session-Cookie → **OK** (sonst kein `/helper/feld/…` mit Session).
3. `resolve_helper_session` (service_role RPC) → **OK**.
4. `loadHelperFieldView` → service_role `.from("applications")` / `.from("tournament_external_teams")`.
5. `selectWithOptionalDisplayNameColumns` wirft bei Permission-Denied → **SSR Exception** → Error Boundary.

Kontext: Production-DB vergibt Table-SELECT auf Teilnehmer-Tabellen an `anon`/`authenticated`, nicht an `service_role`. Helfer-Mutationen laufen bewusst über SECURITY DEFINER RPCs; die Feld-Ansicht las fälschlich Tabellen mit service_role.

HTTP-401 gegen ungültigen Token bleibt gültig für Exchange-Key-Präsenz, **beweist aber keinen vollständigen gültigen Helfer-Pfad**.
