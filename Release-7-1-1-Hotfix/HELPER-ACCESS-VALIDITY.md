# Release 7.1.1 Hotfix – Helfer-Zugang Gültigkeit / Wiederverwendung

**Stand:** 2026-12-08  
**Acceptance code HEAD:** `ea72938` · Preview `dpl_3Tc67PrC3ukts1Wyz2uWWLcZ5ww6` / `hnv6l42tc`  
**Status Zugangsgültigkeit (vollständig):** **BLOCKED** – separate Owner-Freigabe für prepared Migration erforderlich  
**App-seitige Teillieferung:** shipped (Cookie-Fenster, Countdown-UI, Soft-Align ohne SSR-Cookie-Write, Mehrfach-Exchange-Copy)

---

## Nachgewiesene Ursache (Code + DB)

1. **`exchange_tournament_helper_token`** setzt `tournament_helper_sessions.expires_at = now() + TTL` mit RPC-Clamp **300…86400**, **unabhängig** von `tournament_helper_tokens.expires_at` (Admin-Fenster).
2. Die App hat die Cookie-`maxAge` zusätzlich auf ein kürzeres Fenster begrenzt → Cookie kann vor dem Admin-Fenster sterben.
3. Der Klartext-Token ist **kein** Einmal-Token (kein Consume-Flag). Nach erfolgreichem Exchange wird `?token=` aus der URL entfernt. Geht das HttpOnly-Cookie verloren (Preview-Domain-Wechsel, Browser-Daten, anderes Gerät ohne Link), wirkt der Zugang „einmalig“ / „abgelaufen“, obwohl das Token noch gültig ist.
4. **`service_role`** hat EXECUTE auf die Helper-RPCs, aber **keine** Tabellen-`SELECT`/`UPDATE`-Grants auf `tournament_helper_tokens` / `tournament_helper_sessions`. App-seitiges Align per PostgREST-`UPDATE` kann die Session-Zeile daher **nicht** zuverlässig auf `token.expires_at` binden.
5. Countdown braucht absolute Token-Zeitstempel. Ohne Tabellen-SELECT oder RPC-Felder `token_expires_at` / `token_created_at` fällt die UI auf Session-`expires_at` zurück (kann vom Admin-Fenster abweichen).

## Gewünschtes Verhalten (Soll)

- Admin-gewählte Absolute Ablaufzeit ist verbindlich (Beispiel 18:30 + 12h → 06:30).
- Link/QR innerhalb des Fensters **mehrfach** nutzbar; Idle, Browser-Neustart, Sperre, Reconnect, Zweitgerät mit demselben Link.
- Keine automatische Verlängerung durch Aktivität.
- Serverseitige Ablehnung nach Ablauf/Widerruf/Erneuerung.

## App-Fix (ohne weitere produktive Migration)

| Maßnahme | Datei |
|---|---|
| Cookie-`maxAge` = verbleibendes Token-/Session-Fenster (max. 72h) | `exchange/route.ts`, `helper-access-lifetime.ts` |
| Soft-Align Session→Token wenn SELECT/UPDATE möglich | `helper-session-align.ts`, `helper-field-queries.ts` |
| Countdown + Urgency + Progress + Offline | `HelperAccessValidity.tsx` |
| Schreibsperre bei Ablauf ohne Spiel-Auto-Ende | `HelperFieldBoard.tsx` |
| Admin: Dauer/Erstellt/Ablauf/Verbleibend + Mehrfachnutzungs-Hinweis | `HelperTokenPanel.tsx` |
| Hilfe-FAB nicht auf `/helper` | `help-chat-paths.ts` |

## Prepared Migration (NICHT angewendet)

Datei: `Release-7-1-1-Hotfix/PREPARED-20261208190000_helper_token_session_bind.sql`  
**Nicht** unter `supabase/migrations/` (kein Auto-Apply).

Inhalt:
- `session.expires_at := token.expires_at` beim Exchange
- `token_created_at` / `token_expires_at` in Exchange- + Resolve-Payload
- minimale `service_role` SELECT/UPDATE-Grants für optionales App-Align
- weiterhin EXECUTE nur `service_role`

**Shared Preview≡Production-DB** → Apply = produktive Schemaänderung → **nur mit neuer Owner-Freigabe**.

## Sicherheitswirkung der prepared Migration

- Keine anon/authenticated Schreibpfade neu.
- SECURITY DEFINER + `search_path=public` unverändert.
- Abgelaufene/widerrufene Tokens weiter abgelehnt.
- Session endet spätestens am Token-Ende (nie länger).
- Keine Klartext-Tokens in DB/Logs.

## Verifikation (bisher)

| Check | Ergebnis |
|---|---|
| Reset-Migration `20261208160000` local=remote | **PASS** (nicht erneut angewendet) |
| PG17 disposable contract suite | **PASS** 173/173 |
| Helper token contract + lifetime unit | **PASS** |
| Vollständige Token-Fenster-Bindung auf shared DB | **BLOCKED** (prepared pending Freigabe) |
| Browser-E2E Zugang 12h Idle / Multi-Device | **OWNER-PENDING** nach Preview + ggf. Migration |

## Owner-Nächster Schritt

1. Prepared SQL reviewen.
2. Bei Freigabe: Backup → Apply nur diese Function/Grant-Änderung → App-HEAD unverändert nutzen (bereits `token_expires_at`-ready).
3. Isolierter Zugangstest (12h gewählt, Link mehrfach, Idle, Countdown = Admin-Ablauf).
