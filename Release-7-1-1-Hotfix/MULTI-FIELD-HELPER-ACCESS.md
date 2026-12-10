# Multi-Field Helper Access – Feature Spec & Status

Stand: 2026-12-10 · Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes` · PR #151  
Security: `MULTI-FIELD-HELPER-SECURITY.md`  
Migration: `supabase/migrations/20261210150000_helper_multi_field_access.sql`  
Prepared: `PREPARED-20261210150000_helper_multi_field_access.sql`

**Code:** implemented in branch · **Remote migration:** **NOT applied** (STOP / separate Freigabe)  
Shared DB Preview≡Production — ohne Apply bleibt Preview auf Single-Field-RPC; App fällt für Single-Field zurück.

---

## Admin UI (Helfer-Zugänge)

- Multi-Select (Checkboxen) über konfigurierte Felder
- „Alle auswählen“ / „Auswahl löschen“
- ≥1 Feld Pflicht
- Freie Bezeichnung
- Gültigkeit: **1h / 6h / 12h / 24h**
- Genau **ein** Link + **ein** QR pro Zugang
- Overlapping grants erlaubt
- Bestehende Zugänge werden nicht deaktiviert/gelöscht

Beispiele: A=Feld1, B=Feld2, C=Feld3, D=1+2, E=1+2+3

---

## Helper UI

| Grants | UI |
|---|---|
| 1 Feld | unverändert, kein Picker |
| ≥2 Felder | kompakter `HelperFieldSwitcher` oben mit echten Feldnamen |

- Wechsel = Navigation `/helper/feld/{id}` · **kein** Re-Exchange · Session/`expires_at` unverändert
- Feld-scoped Reload: aktives Spiel, Uhr, Stand, nächste/weitere, zuletzt beendet, Fortschritt, Controls, Live
- Turnier-Gesamtfortschritt bleibt cross-field
- Wechsel stoppt/resettet **kein** laufendes Spiel
- Optional Live/Pause-Badge am Picker

---

## Server enforcement

- Join `tournament_helper_token_fields`
- Issue: `issue_tournament_helper_token_multi(... p_field_ids uuid[])`; Single-Field-Wrapper bleibt
- Resolve/Exchange: `field_id` + `field_ids[]`
- Mutationen: Membership `helper_ctx_allows_field`
- Revoke Token → alle Felder; keine Auto-Rechte für spätere Felder

---

## Tests (lokal/CI)

- `helper-multi-field-checks.ts` · `release_7_1_1_helper_multi_field.sql`
- Disposable PG17 suite inkl. Multi-Field (subagent: 259 pass)
- `test:release7-1-all` inkl. Helper-Token-Tests

---

## Freigabe-Offen

1. Separate Owner-Freigabe für **produktiven** Migration-Apply (`…150000`)
2. Danach Preview-Abnahme Multi-Field (2/3 Felder, Switch bei Live, unauthorized field)
3. Kein Merge / kein Prod-Deploy in diesem Schritt
