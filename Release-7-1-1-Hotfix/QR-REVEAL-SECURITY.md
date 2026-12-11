# Admin QR/Link – 30-Minuten-Abruf (Sicherheitsbewertung)

**HEAD:** `c78cf308809da3973eee7780f76395137aa394cc`  
**Migration:** keine  
**Neue Production-Secrets:** keine

## Mechanismus

1. Issue/Renew erzeugt Klartext einmal und speichert nur `token_hash` in der DB.
2. Derselbe Klartext wird AES-256-GCM-versiegelt in HttpOnly-Cookie `vfl_helper_token_reveal` (`path=/admin`, SameSite=Lax, Secure in Production) abgelegt.
3. Cookie-Payload enthält `userId` + Entry-Liste (tokenId, fieldId, label, plaintext, absolute `revealExpiresAt`).
4. Schlüsselmaterial: vorhandenes `SUPABASE_SERVICE_ROLE_KEY` (optional Override `HELPER_TOKEN_REVEAL_SECRET` – nicht neu gesetzt).
5. `revealHelperTokenAccessAction` prüft erneut RBAC (`results.manage`/`schedule.manage`), User-Bindung, absolute Frist und DB-Status (nicht widerrufen, nicht abgelaufen).
6. Widerruf/Erneuern/Alle deaktivieren/Logout entfernen betroffene Entries bzw. das Cookie.

## Automatisierte Nachweise

| Test | Ergebnis |
|---|---|
| Absolute 30-Min MM:SS Countdown | PASS (`release-7-1-helper-tokens.test.mjs`) |
| Multi-Entry Upsert ohne Geschwister-Verlust | PASS |
| Expiry-Prune ohne Token-Neuanlage | PASS |
| AES-Seal enthält keinen Klartext; Wrong-Key → null | PASS |
| 8 Entries unter Soft-Cookie-Budget (3500 B) | PASS |
| Contract: HttpOnly `/admin`, logout clear, no web storage | PASS |
| E2E Issue zeigt Reveal-Countdown | PASS (CI run 48186190287) |

## Explizit unverändert

- Session-Bind RPCs / Token-Ablaufzeiten
- Helper Exchange / Session-Cookie-Logik
- Keine Klartext-Spalte in DB
