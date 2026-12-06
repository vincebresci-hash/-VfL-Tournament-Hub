# Release 7.1 – Architektur

Stand: 2026-03-05

## Systemgrenzen

Release 7.1 bleibt im bestehenden Next.js-16 / Supabase-Stack. Kein zweites Backend, kein neues Projekt, keine Presence-/Broadcast-Dienste, keine bezahlten KI-APIs. Alle neuen Writes laufen über Server Actions und SECURITY DEFINER RPCs mit AuthZ.

## Control HQ (Phase A)

Route: `/admin/turniere/[id]/steuerung`

- Server-Rendering der Turnier-Projektion (Matches, Felder, Lifecycle, Helper-Status, Messages-Summary)
- Client: Realtime-Channel (Reuse-Muster von `LiveAutoRefresh`) auf `tournament_matches` + neue Control-Tabellen wo nötig; 45s Polling-Fallback; Connection-Status sichtbar
- Responsive: Desktop Feld-Raster, Tablet komprimiert, Mobile Feld-Listen/Karten
- VfL Design System (`brand-yellow` / `brand-blue` / navy / surface)

## Helper-Zugang (Phase B)

```
QR/Link (plaintext einmal) → POST /api/helper/exchange
  → Cookie HttpOnly Secure SameSite=Lax (Session-ID)
  → Redirect /helper/field/[fieldId] (Token aus URL strippen)
  → RPCs mit Session-Hash + Rate-Limit + CSRF
```

- DB speichert nur `token_hash` (SHA-256 hex, 64)
- Feld-Scope: Helper sieht/steuert nur Matches seines `field_id`
- Permissions: Start/Pause/Resume/Finish + Interim-Score + Feld-Messages lesen/senden; **keine** Schedule-Edits, keine anderen Felder, keine Admin-RPCs
- Auto-Lock bei Tournament `completed` / archive; Reopen reaktiviert **nicht** revoked Tokens

## Live-Scoring

Statusmaschine (erweitert, CHECK bleibt kompatibel):

```
scheduled → live → completed
         ↘ cancelled
live: pause/resume (paused_at gesetzt, Status bleibt live)
```

Admin und Helper schreiben dieselben Spalten. Admin-RPCs (`admin_start_match`,
`admin_pause_resume_match`, `admin_set_live_score`, `finish_live_match_result`)
und Helper-RPCs teilen die atomare Guard
`assert_field_has_no_other_live_match` (max. ein live/pausiertes Spiel pro Feld).
Next-Startable-Auswahl ist reine TypeScript-Logik (`next-startable-match.ts`);
kein Auto-Start nach Uhrzeit. Schnellsteuerung auf `/ergebnisse` reused
`buildControlHqModel` — keine zweite Statusverwaltung.

| Ebene | Spalten | Verwendung |
|-------|---------|------------|
| Interim | `live_home_score`, `live_away_score`, `live_home_penalties`, `live_away_penalties` | Public Live-Anzeige; **nie** Standings/KO |
| Official | `home_score`, `away_score`, `home_penalties`, `away_penalties`, `decided_by` | Nur nach Finish-RPC; bestehende CL/Table-Logik |
| Zeit | `actual_started_at`, `actual_ended_at`, `paused_at`, `pause_total_seconds` | Countdown / Predictions |
| Concurrency | `row_version` integer | Optimistic lock |

Finish: atomare RPC (Interim → Official, status=completed, KO-Propagation reuse bestehender Pfade wo möglich, Idempotenz-Key). Bambini: nur Status/Zeit/Helper/Messages — **kein** Scoring.

## Zeitmanagement (Phase C)

- `scheduled_at` = Originalplan (immutable durch Smart-Time; Admin-Shift nur Confirm)
- `predicted_kickoff_at` = abgeleitet aus Delays/Knock-on (Europe/Berlin Display)
- Countdown aus Server-Timestamps; **kein** Auto-Finish
- Knock-on berechnet predicted End; nie auto-move von live/completed Matches

## Konflikte + Assistant (Phase D)

- Pure TypeScript Rule Engine (`src/lib/control/conflicts/*`)
- Severity: critical | warning | hint
- Propose → Preview Impact → Confirm → Revalidate → Apply (atomic) → Audit
- Verboten via Assistant: Pairings ändern, Official Results setzen, Completed Matches mutieren

## Live-Messages (Phase E)

Tabelle `tournament_live_messages` mit `audience` ∈ {`public`,`helpers`,`fields`} und optional `field_id`.

- Public APIs/Realtime: nur `audience=public` + published + not withdrawn/expired
- Helper: public + helpers + field-scoped
- Admin: alle
- Auto-Drafts bei Delays (nicht auto-publish)
- sanitize-html / safe text; Pin + Expiry + History
- Struktur vorbereitet für Arena 7.2 (Surface-Flags), **ohne** TV-Mode

## Realtime

Bestehende Publication erweitern (additiv):

- `tournament_matches` (bereits)
- `tournaments` (bereits)
- `tournament_live_messages` (neu, RLS filtert Audience)
- Optional: Helper-Token-Metadaten nur Admin-Channel (kein Anon)

Polling-Fallback bleibt verbindlich.

## AuthZ-Matrix (Kurz)

| Aktion | Admin RBAC | Helper Session |
|--------|------------|----------------|
| HQ lesen | schedule.view / tournaments.view | — |
| Token issue/revoke | results.manage oder schedule.manage | — |
| Interim score | results.manage | field-scoped session |
| Finish official | results.manage | field-scoped session |
| Schedule shift apply | schedule.manage | — |
| Assistant apply | schedule.manage | — |
| Message publish | tournaments.manage / schedule.manage | draft field msg only |

Completed-Tournament-Trigger gilt für alle neuen Match-Mutationspfade.

## Betriebsgrenze

Free-Tier-schonend: ein gefilterter Channel pro sichtbarem HQ/Live/Helper-Tab; kein Presence; Polling nur bei nicht-SUBSCRIBED.
