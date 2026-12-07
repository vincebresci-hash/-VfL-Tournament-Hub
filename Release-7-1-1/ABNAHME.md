# Release 7.1.1 – ABNAHME

## Verdict

**TECHNISCHER GO: WIDERRUFEN**  
**Mobile-Owner-Abnahme: FAIL** bis reale Android-Prüfung auf neuem Preview  
**PDF U15 Owner-Gate: PASS** (unverändert)  
**PDF U8: TECHNISCH PASS** (Matrix + Admin-Fidelity = 2 Seiten) — Owner-Reexport ausstehend  

Draft PR #150 bleibt Draft. **Kein** Merge · **keine** Prod-Freigabe · **STOP** · **kein** Start 7.1.2.

## PDF-Fix (dieses Tip)

Klassische Gruppenturniere öffnen die Sekundärseite bei den Tabellen (`secondaryPageStartsAt=standings`) und packen Tabellen + Endrunde + Partner (`packSecondaryPage`). U15-CL-Pfad unverändert (`packPrimaryPage`).

Nachweise: `Release-7-1-1/PDF-ABNAHME.md`, Matrix `classic-u8-10-1-ko4`, `artifacts/admin-fidelity/u8-admin-fidelity.pdf`.

## Mobile (seit `2ca12ea`, erhalten)

- `.vflko-wrap` Containment + interner Scroll
- Live-Shell / Side-by-Side-Cards / Progress / Sponsoren
- Preview-Badge

## Owner: Tip Preview prüfen

Nach Deploy (Exact HEAD + Immutable URL in `STATUS.md`):

1. **U8 klassischer PDF-Export** (Admin-Login):  
   `{immutable}/admin/turniere/64711cf5-f026-43a5-bd8c-d4b9cbe88e8d/spielplan/pdf`  
   Soll: exakt **2** Seiten (S1 Teilnehmer+20 Spiele · S2 Tabellen A|B + Endrunde + KO + Partner)
2. **U15 Champions-League-PDF**:  
   `{immutable}/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan/pdf`  
   Soll: exakt **2** Seiten (Regression)
3. **U15 mobile Live**:  
   `{immutable}/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d`

Mobile-Owner bleibt **FAIL** bis Android-PASS.

## Constraints
No merge, no prod, Normannia OOS, no 7.1.2/7.2/7.3, no premature GO.
