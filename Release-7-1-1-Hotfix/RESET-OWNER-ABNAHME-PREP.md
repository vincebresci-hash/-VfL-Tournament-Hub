# Release 7.1.1 Hotfix – Reset-Owner-Abnahme (Vorbereitung)

**Stand nach Migrations-Apply** · Migration `20261208160000` remote **present**  
**Keine automatischen Resets der produktiven U7/U15-Live-Spiele.**

Legende: **PASS** · **FAIL** · **BLOCKED** · **NOT RUN** · **OWNER-PENDING**

## Technische Vorbedingungen

| Check | Status |
|---|---|
| RPC `helper_reset_live_match_to_unplayed` installed | **PASS** |
| EXECUTE anon/authenticated | **denied** |
| EXECUTE service_role | **granted** |
| SECURITY DEFINER + `search_path=public` | **PASS** |
| Anon probe | `42501` permission denied (erwartet; vorher PGRST202) |
| PG17 Vertragstests (pre-apply suite) | **PASS** 173/0 inkl. Helper-Reset |
| U7/U15 Live unverändert belassen | **PASS** (nicht auto-reset) |

## Owner-Checkliste (isolierte Testdaten)

Schreibaktionen **nur** auf isoliertem Testturnier / Testfeld – nicht auf Turniertag-Produktionsspiele außer der separaten U7/U15-Korrektur.

### A) Helfer-Reset

1. Gültigen Helfer-Token für Testfeld öffnen → Live starten → optional pausieren → Interim-Score → **Spiel zurücksetzen**.
2. Erwartung: `scheduled`, Scores leer, Pairing/Schedule/Feld gleich, Feld frei, kein Auto-Start, Uhr zurück, Audit `helper.reset.live_match`.
3. Live-Sync / Public Live: Match nicht mehr live.

### B) Admin-Reset

1. Completed Testmatch → Admin „Ergebnis zurücksetzen“ → `reset_match_result_to_unplayed`.
2. Erwartung: ungespielt; Pairing/Schedule erhalten; Standings aktualisiert.

### C) Bambini

1. Bambini-Feld: Start → Reset ohne Scoring-UI.
2. Erwartung: Reset möglich; keine Tor-Buttons; Schedule erhalten.

### D) Vier Wettbewerbsmodi (Stichprobe)

| Modus | Aktion | Owner |
|---|---|---|
| Bambini | Live → Reset | OWNER-PENDING |
| Round-Robin | Live → Reset | OWNER-PENDING |
| Classic / Gruppen | Live → Reset | OWNER-PENDING |
| Champions League | Live Liga-Match → Reset (keine KO-Slots clear) | OWNER-PENDING |

### E) Live-Synchronisierung & Spieluhr

1. Während Live: Countdown/Progress auf Helfer + ggf. Public Live.
2. Nach Reset: Uhr/Progress weg; Status scheduled.

### F) Sicherheits- / Negativtests

| Case | Erwartung | Owner |
|---|---|---|
| Completed via Helfer-Reset | denied | OWNER-PENDING |
| Scheduled via Helfer-Reset | denied | OWNER-PENDING |
| Fremdes Feld | Field scope violation | OWNER-PENDING |
| Revoked/expired Token | Session/Token invalid | OWNER-PENDING |
| Stale `row_version` (parallel Finish) | conflict | OWNER-PENDING |

## Separate Owner-Korrektur: U7 / U15 Fehlstarts

**Nicht in dieser Phase ausgeführt.** Fingerprint nach Migration-Apply (unverändert):

| Turnier | Match | Status | rv | Hinweis |
|---|---|---|---|---|
| U7 vormittags Feld 1 | `5203f734-e53a-4ef7-88e3-5bb29112068a` | live/paused 0:0 | 3 | Schedule 2026-12-29 |
| U15 KSK Feld 1 | `f7b57dbf-ff25-47b1-842d-630951805aab` | live/paused 0:0 | 29 | Schedule 2026-12-27 |

**Empfohlene Korrektur (nach Owner-OK, separat):** Preview-Helfer-Reset auf dem jeweiligen Feld **oder** Admin-Reset. Danach Fingerprint erneut lesen.

## Constraints

Kein Merge · kein Prod-Deploy · keine weiteren Migrationen · keine sonstigen produktiven Datenänderungen · kein 7.1.2.
