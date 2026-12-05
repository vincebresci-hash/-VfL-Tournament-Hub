# Release 7.1 – Technisches GO / NO-GO

Stand: 2026-12-05  
Branch: `feat/release-7-1-smart-tournament-control`  
Phase: F (Abnahme)

## Verdikt

| Aktion | Votum |
|--------|-------|
| **Draft PR + Vercel/Owner Preview** (Preview-/Wegwerf-Daten) | **GO (technisch)** |
| **Merge nach `main`** | **NO-GO** ohne ausdrückliche Owner-Freigabe |
| **Produktive Migration** (`ogopebvpojuvheimzged`, 4× `20261206…`) | **NO-GO** ohne ausdrückliche Owner-Freigabe |
| **Produktions-Deploy** | **NO-GO** ohne ausdrückliche Owner-Freigabe |

Es ist keine Freigabe für Merge, Prod-Migration oder Prod-Deploy erteilt. Dieses Dokument ist eine **technische** Empfehlung, keine Owner-Entscheidung.

## Begründung GO (Draft/Owner Preview)

- `tsc` 0 Fehler, `lint` 0 Fehler, `build` grün (Platzhalter-Env).
- Alle 7.1-Suiten (hq, live, helper, time, conflicts, messages) und die neue Phase-F-Simulation grün.
- Regression 6.x / 7.0.x / CL grün (release7, design, 7.0.4, 7.0.5, nav, schedule-consistency, live-display-name, cl-public + 11 weitere CL-Suiten).
- CL-18-Team / 3-Feld-Simulation (offline, rein): HQ-Modell, Zeitprognose mit Knock-on nur auf dem verspäteten Feld, Konflikterkennung, Interim ≠ Official, Bambini ohne Scoring, Zielgruppen-Isolation der Nachrichten, klassisch + Bambini-Fixture.
- Concurrency-Vertrag (Quelltext) für `finish_live_match_result` und `helper_finish_match`: Row-Lock, idempotenter `completed`-Pfad, `row_version`-Konflikt (`40001`), CAS-Update.
- Keine Service-Role-Strings im Client-Bundle.
- Keine Prod-Änderung, keine angewendete Migration, kein Push/Merge durch diese Phase.

## Begründung NO-GO (Merge / Prod)

Folgendes ist **nicht** nachgewiesen und darf nicht als PASS gelten:

1. **PostgreSQL/RLS nie ausgeführt.** Die vier Migrationen (`…120000_match_live_control`, `…120500_control_audit`, `…121000_helper_tokens`, `…122000_live_messages`) wurden gegen keine Datenbank angewendet. Syntaxfehler, Policy-Lücken, Grant-Fehler, Trigger- und Realtime-Publication-Verhalten sind ungeprüft.
2. **Echte Concurrency ungeprüft.** Der Doppel-Finish/`row_version`-Vertrag ist nur als SQL-Quelltext geprüft, nicht mit zwei parallelen Sessions.
3. **Keine E2E-Läufe.** Kein Playwright-Lauf gegen einen Supabase-Stack; für 7.1 existiert noch keine E2E-Spec, und der CI-Workflow `release-7-e2e.yml` führt den 7.1-Branch nicht.
4. **Authentifizierte Routen nicht als echte Routen gesehen.** `/admin/turniere/[id]/steuerung`, `/helper/feld/[fieldId]`, `/live/[publicId]` wurden nur über die echten Komponenten mit synthetischen Daten aufgenommen; die Admin-Panels (Zeit, Assistent, Nachrichten, Helfer-Token) sind nicht visuell abgenommen.
5. ~~Kein Vercel Preview / keine CI~~ → **erledigt auf Draft PR #149 @ `4316c6a`** (alle Checks grün inkl. e2e mit lokalen Migrationen). Prod-Schema-Apply bleibt gesperrt.
6. **Prod-Migrations-Apply** auf `ogopebvpojuvheimzged` ist weiterhin **nicht** getestet (nur disposable CI-Stack).

## Bedingungen für eine spätere Freigabeempfehlung

1. Draft PR; CI-Workflow um den 7.1-Branch + 7.1-Migrationen erweitern (Wegwerf-Supabase-Stack, PG17 laut `supabase/config.toml`).
2. Auf dem Wegwerf-Stack: alle vier Migrationen anwenden, RLS-/Grant-Tests (Anon darf keine Matches/Tokens/Nicht-öffentlichen Nachrichten schreiben oder lesen), Token-Lebenszyklus (issue → exchange → revoke/renew/disable-all → Reopen), zwei-Session-Test für `helper_finish_match` / `finish_live_match_result`.
3. Playwright-DTM-Spec für Control HQ, Helferfluss, Live-Seite (Zwischenstand vs. offiziell), Nachrichten-Isolation; echte Screenshots der authentifizierten Routen.
4. Vercel Preview + Owner Preview mit synthetischen/Preview-Daten; Owner-Abnahme.
5. Schriftliche Owner-Freigabe für Merge, dann separat für Prod-Migration, dann für Prod-Deploy (Rollback laut `MIGRATION-ROLLBACK.md` bereit).

## Empfohlener Text (kurz)

> **Technisches Votum Release 7.1 (Phase F): GO für Draft Preview / Owner Preview. NO-GO für Merge, Prod-Migration und Prod-Deploy ohne ausdrückliche Owner-Freigabe.** Alle lokalen Gates (tsc, lint, build, 7.1-Suiten, Regression, CL-18/3-Feld-Simulation, Concurrency-Quelltextvertrag) sind grün. PostgreSQL/RLS, echte Concurrency, Playwright-E2E, Vercel Preview und CI auf Final HEAD sind **nicht** gelaufen (Docker/Supabase-Stack nicht verfügbar) und bleiben vor jeder Produktionsfreigabe nachzuholen.
