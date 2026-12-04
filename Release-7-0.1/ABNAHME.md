# Release 7.0.1 – Final Acceptance & Quality Gate

Stand: 2026-12-05 · Branch `fix/release-7-0-1-production-feedback` · PR [#143](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/143) (Draft)

## Verdict

**Technischer Zwischenstand nach finaler Abnahmearbeit:** Pflicht-Node-Regressionen für 7.0.1 sind lokal grün. Vollständige Browser-E2E, Inbox SQL und Vercel Preview werden über die bestehenden GitHub-/Vercel-Gates am finalen Commit nachgezogen. **Kein Produktions-GO** ohne ausdrückliche Freigabe.

## Fehlerursachen

1. **Mannschaftsidentität (Normannia):** Bei gesetzter `club_id` wurden weiterhin denormalisierte `applications.club_name` / `team_name` (z. B. „VfL Kirchheim 3“) für Display und Same-Club-Nummerierung verwendet. Korrektes Logo/`club_id` reichten nicht; der Anzeigename kollidierte mit echten Kirchheim-Teams.
2. **Schedule-Consistency:** Admin-Diagnose verglich `application:…`-Participant-IDs mit nackten Match-UUIDs → falsche Orphan/Missing-Warnungen. Zusätzlich: U14-Istzustand 11 Teams / 20 Ligaspielen (10 Teams geplant), FSV Waiblingen fehlend.
3. **KSK-Darstellung:** Quadratische KSK-WebPs wurden wie 16:9-Fotos mit `object-cover` beschnitten.
4. **Sponsoren / Live / QR / PDF:** Darstellung und Labeling (CL Ligaphase, displayName, QR-Kontrast, KO-Pagination) laut Production-Feedback unscharf bzw. irreführend.

## Implementierte Korrekturen

- Canonical `clubs.name` (+ Logo) in `tournament-participants-queries.ts` bei vorhandener `club_id`
- `assessScheduleConsistency` mappt Match-UUIDs auf Participant-IDs
- KSK: `object-contain` + Square-/4:3-Frames; Sponsoren/Live/QR/PDF-Feinschliff (Commit `c4cb06a` + Folgekorr.)
- Isolierter U14-Korrekturvorschlag (Minimal-Edge-Swap vs. Voll-Regen) ohne Prod-Mutation
- CI/E2E: Workflows auf 7.0.1-Branch, Inbox `workflow_dispatch`, neue Regressionen + Browser-Abnahme-Spec

## Tests (lokal, vor Push)

| Suite | Ergebnis |
| --- | --- |
| Normannia identity | 4/4 pass |
| Schedule consistency | 3/3 pass |
| Live displayName | 1/1 pass |
| U14 correction proposal | 2/2 pass |
| Team display-name | 6/6 pass |
| TypeScript (`tsc --noEmit`) | pass |

CI-Run-Links, E2E-Artifact-Links und Preview-URL werden nach dem finalen Push ergänzt bzw. stehen in PR #143 Checks.

## Migrationen

`git diff 3843f22...HEAD -- supabase/migrations` enthält **keine neuen** 7.0.1-Migrationen (nur bereits produktive R7.0-Dateien im Branch-Verlauf). **Keine Migration für 7.0.1.**

## Vorgeschlagene manuelle Datenkorrekturen (nur Dokumentation – nicht ausführen)

### Normannia / weitere betroffene Mannschaften

- **Ursache Anzeige:** gespeicherte `club_name`/`team_name` ≠ `clubs.name` bei korrekter `club_id`.
- **App-Fix:** reicht für Anzeige, wenn `club_id` korrekt ist.
- **Optionale DB-Bereinigung (manuell, nach Freigabe):** betroffene Application-Zeilen lesen; `club_name`/`team_name` auf kanonischen Vereinsnamen setzen. Exakte Prod-UUIDs nur nach erneutem Read-only-Lookup zum Freigabezeitpunkt eintragen.
- Weitere Kandidaten: alle Accepted-Applications mit `club_id` gesetzt und `club_name` ≠ `clubs.name` (lesend identifizieren).

### U14 Spielplan

Siehe `U14-CORRECTION-PROPOSAL.json`.

- **Nicht ausreichend:** nur zwei Spiele mit FSV Waiblingen ergänzen.
- **Minimal-Patch:** 2 bestehende Paarungen entfernen (4 Endpunkte) + 4 Waiblingen-Paarungen → 22 Spiele, Grad 4.
- **Voll-Regen:** wenn entfernte Kanten bereits Ergebnisse haben oder Zeitplan-Reparatur scheitert.
- Anschließend Top-8 KO (8 Spiele) konsistent halten; Gesamttabelle neu ableiten.

## Rollback (verifiziert)

| Rolle | Referenz |
| --- | --- |
| Aktueller produktiver App-Stand | Release **7.0** Commit `3843f22c5fb5e76d2f5fe6bf4a12e8e1a52aadf8` |
| Production Deployment | **`8297886925`** (environment Production, sha = `3843f22…`) |
| App-Rollback-Kandidat für 7.0.1 | **dieselbe** 7.0-Referenz (`3843f22` / `8297886925`) |
| Veraltet / falsch für 7.0.1 | `b23828b` (Release 6.2.2) |

## Artefakte

- Unit: Normannia-, Consistency-, U14-Proposal-Tests
- Browser (CI Release 7.0 E2E): `e2e/screenshots/r701-*`, `e2e/qr-artifacts/`, `e2e/pdfs/r701-*`, bestehende R7 PDF/QR-Decodes
- Proposal: `Release-7-0.1/U14-CORRECTION-PROPOSAL.json`

## Sicherheit / Grenzen

Keine produktiven Datenänderungen, keine Migrationen, kein Restore, keine neuen Keys/Projekte, kein Main-Push, kein PR-Merge, kein Produktionsdeployment. PR bleibt Draft. Release 7.1 nicht begonnen.
