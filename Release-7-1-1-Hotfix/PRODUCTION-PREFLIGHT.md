# Release 7.1.1 Hotfix – Production Preflight

Stand: 2026-12-10 · kein Merge · kein Prod-Deploy · keine Remote-Migration ohne Freigabe

## Verdict

**TECHNISCHER GO (Teil) – OWNER-ABNAHME AUSSTEHEND**  
Offen: U8 KO-Datenkorrektur (Freigabe), Multi-Field Helper Migration-Apply (Freigabe), Browser-Abnahme.

## Dieser Stand (Delta)

- U14: Anzeige Liga→KO + produktive 8-Zeilen-Datums-Korrektur (`U14-SCHEDULE-DATA-CORRECTION.md`) — **erhalten**
- U8 Nachmittag: RCA + Korrekturvorschlag dokumentiert — **keine** produktive Mutation (`U8-SCHEDULE-ORDER-REGRESSION.md`)
- Systemweite Schedule-Audit: 25 Turniere, 2 Flags (`SYSTEMWIDE-SCHEDULE-DATA-AUDIT.md`)
- Multi-Field Helper: Code + lokale Migration `20261210150000` — **Remote tip unverändert `20261208200000`**
- Partnerlogo Display-Remaps / JAKO-DB-URL unverändert
- Keine Schedule-Regeneration · keine Paarungs-Writes · keine Logo-Storage-Writes

## Migrationen (Remote)

| Migration | Remote |
|---|---|
| `…160000` / `…190000` / `…200000` | applied |
| `20261210150000_helper_multi_field_access` | **local only · NOT applied** |

## Freigabegrenzen

Kein Merge · kein Prod-Deploy · kein Remote-`db push` für Multi-Field ohne separate Freigabe · keine U8/U10-Datenkorrektur ohne Freigabe · Owner-Abnahme abwarten.
