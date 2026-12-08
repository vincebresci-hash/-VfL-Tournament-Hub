# Release 7.1.1 Hotfix – Helfer-Zugang Gültigkeit / Wiederverwendung

**Stand:** 2026-12-08  
**Acceptance code HEAD:** *(nach Push in ABNAHME)*  
**Status Zugangsgültigkeit (Schema):** **PASS** – Session-Bind `20261208190000` **applied** auf shared DB  
**Status Browser-Abnahme:** **OWNER-PENDING** (Preview nach Deploy)  
**App-seitige Lieferung:** shipped (Cookie-Fenster, Countdown-UI, Soft-Align ohne SSR-Cookie-Write, Mehrfach-Exchange-Copy)

---

## Nachgewiesene Ursache (Code + DB)

1. **`exchange_tournament_helper_token`** setzt `tournament_helper_sessions.expires_at = now() + TTL` mit RPC-Clamp **300…86400**, **unabhängig** von `tournament_helper_tokens.expires_at` (Admin-Fenster).
2. Die App hat die Cookie-`maxAge` zusätzlich auf ein kürzeres Fenster begrenzt → Cookie kann vor dem Admin-Fenster sterben.
3. Der Klartext-Token ist **kein** Einmal-Token (kein Consume-Flag). Nach erfolgreichem Exchange wird `?token=` aus der URL entfernt. Geht das HttpOnly-Cookie verloren (Preview-Domain-Wechsel, Browser-Daten, anderes Gerät ohne Link), wirkt der Zugang „einmalig“ / „abgelaufen“, obwohl das Token noch gültig ist.
4. **`service_role`** hat EXECUTE auf die Helper-RPCs, aber **keine** Tabellen-`SELECT`/`UPDATE`-Grants auf `tournament_helper_tokens` / `tournament_helper_sessions`. App-seitiges Align per PostgREST-`UPDATE` kann die Session-Zeile daher **nicht** zuverlässig auf `token.expires_at` binden.
5. Countdown braucht absolute Token-Zeitstempel. Ohne RPC-Felder `token_expires_at` / `token_created_at` fällt die UI auf Session-`expires_at` zurück (kann vom Admin-Fenster abweichen).

## Gewünschtes Verhalten (Soll)

- Admin-gewählte Absolute Ablaufzeit ist verbindlich (Beispiel 18:30 + 12h → 06:30).
- Link/QR innerhalb des Fensters **mehrfach** nutzbar; Idle, Browser-Neustart, Sperre, Reconnect, Zweitgerät mit demselben Link.
- Keine automatische Verlängerung durch Aktivität oder Re-Exchange.
- Serverseitige Ablehnung nach Ablauf/Widerruf/Erneuerung.

## App-Fix (ohne weitere produktive Migration)

| Maßnahme | Datei |
|---|---|
| Cookie-`maxAge` = verbleibendes Token-/Session-Fenster (max. 72h) | `exchange/route.ts`, `helper-access-lifetime.ts` |
| Soft-Align Session→Token wenn SELECT/UPDATE möglich | `helper-session-align.ts`, `helper-field-queries.ts` |
| Countdown + Urgency + Progress + Offline | `HelperAccessValidity.tsx` |
| Schreibsperre bei Ablauf ohne Spiel-Auto-Ende | `HelperFieldBoard.tsx` |
| Admin: Dauer/Erstellt/Ablauf/Verbleibend + Mehrfachnutzungs-Hinweis | `HelperTokenPanel.tsx` |
| Admin: 30-Minuten QR/Link-Wiederanzeige (AES-GCM HttpOnly Cookie, absolut) | `helper-token-reveal.ts`, `HelperTokenPanel.tsx` |
| Hilfe-FAB nicht auf `/helper` | `help-chat-paths.ts` |
| Cookie-Refresh nur in Exchange-Route (kein SSR `cookies().set`) | `ea72938` |

## Temporäre Admin-QR-Anzeige (ohne Migration)

- Nach Erstellen/Erneuern: QR + Link **30 Minuten** erneut abrufbar (absolute Frist, Reload verlängert nicht).
- Speicherort: versiegeltes **HttpOnly**-Cookie `vfl_helper_token_reveal` (AES-256-GCM), gebunden an Admin-`userId`, `path=/admin`.
- **Kein** Klartext in DB, **kein** Browser-Storage, **keine** Session-Bind-/Token-Ablauf-Änderung.
- Ausblenden widerruft den Zugang nicht; Widerruf/Erneuern/Logout invalidieren die Abrufmöglichkeit sofort.
- Helfer-Gültigkeit (6/12/24/48 h bzw. Admin-Fenster) bleibt unabhängig.

## Session-Bind Migration (**APPLIED**)

Datei: `supabase/migrations/20261208190000_helper_token_session_bind.sql`  
(Quelle/Kopie: `PREPARED-20261208190000_helper_token_session_bind.sql`)  
Apply-Log: `SESSION-BIND-MIGRATION-APPLY.md`

Inhalt (RPC-only):
- `session.expires_at := token.expires_at` beim Exchange
- `token_created_at` / `token_expires_at` in Exchange- + Resolve-Payload
- **Keine** pauschalen `service_role` Tabellen-SELECT/UPDATE-Grants
- EXECUTE nur `service_role`

Remote tip: `20261208190000`.

## Sicherheitswirkung der prepared Migration

- Keine anon/authenticated Schreibpfade neu.
- SECURITY DEFINER + `search_path=public` unverändert.
- Abgelaufene/widerrufene Tokens weiter abgelehnt.
- Session endet spätestens am Token-Ende (nie länger); Re-Exchange verlängert nicht.
- Keine Klartext-Tokens in DB/Logs.

## Verifikation (bisher)

| Check | Ergebnis |
|---|---|
| Reset-Migration `20261208160000` local=remote | **PASS** (nicht erneut angewendet) |
| PG17 disposable contract suite inkl. Session-Bind | **PASS** 205/205 |
| Helper token contract + lifetime unit | **PASS** |
| Vollständige Token-Fenster-Bindung auf shared DB | **PASS** (applied + body verify) |
| Browser-E2E Zugang 12h Idle / Multi-Device | **OWNER-PENDING** auf Immutable Preview |

## Owner-Nächster Schritt

1. Preview: Zugang 12h erstellen → Link/QR mehrfach → Idle/Sperre/Reconnect → Countdown = Admin-Ablauf.  
2. Separat: Extra-Time Freigabe prüfen (`EXTRA-TIME-MIGRATIONS-PREFLIGHT.md`) falls Verlängerung produktiv nötig.

