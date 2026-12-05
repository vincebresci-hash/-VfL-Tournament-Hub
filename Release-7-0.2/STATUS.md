# Release 7.0.2 – Team Identity Visual Consistency

Stand: 2026-12-05 · Branch `fix/release-7-0-2-team-identity-visual-consistency`  
Basis: produktives `origin/main` = `24123a905285bc1b99e1d6cb7292e28cf3a588b6` (Release 7.0.1 Merge)

## Scope

1. Phase 1 Datenkorrektur Normannia (produktiv, einmalig) — **DONE**
2. Phase 2 RLS/`club_public_identity` — **DONE (lokal/CI only)**
3. Phase 3 Team-Identity Write/Read-Härtung — **DONE**
4. Phase 4 Tournament-Card Uniformität — **DONE**
5. Phase 5 Regression — in Arbeit / CI
6. Phase 6 Runtime Logs — best effort
7. Phase 7 Draft-PR + Preview + Abschlussbericht

## Nicht im Scope / verboten

- Weitere produktive Daten-UPDATEs / Mass-Cleanup
- Prod-Migration apply / Deploy / Merge / Push main
- U14 Schedule-Änderungen
- Original-Grafik-Assets ändern
- Neue Keys / Restore / neues Supabase-Projekt
- Release-7.1-Naming

## Artefakte

| Datei | Inhalt |
| --- | --- |
| `DATA-CORRECTION-NORMANNIA.md` | Phase 1 |
| `SOFTWARE-FIX.md` | Phase 2 Code |
| `SECURITY.md` | RPC Security |
| `MIGRATION-ROLLBACK.md` | Apply/Rollback |
| `INCONSISTENT-DATA-READONLY.md` | Read-only Audit |
| `DESIGN.md` | Card 4:3 Entscheidung |
| `ABNAHME.md` | Abschluss / Checkliste |
