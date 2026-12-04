# Release 7.0 – Status

Stand: 2026-12-04

## Ergebnis

- Branch: `feat/release-7-0-smart-live-qr-sponsors`
- Finaler Code-HEAD: `66a8992cf1ea0dca0fc8610b9dd3c8458d2536aa`
- PR [#141](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/141) bleibt `OPEN` und `Draft`.
- Technischer Release Candidate: **GO**.
- Produktionsausführung: **NO-GO**, bis ein manueller Backup-/Restore-Nachweis,
  eine ausdrückliche Freigabe und die geordnete Anwendung der beiden ausstehenden
  Migrationen vorliegen.
- Kein Merge, kein produktives Deployment und keine produktive Mutation wurden
  ausgeführt.

## Finale Korrekturen

- Match-Mutationen und Turnierabschluss synchronisieren auf derselben
  `tournaments`-Elternzeile. Der Trigger sperrt OLD und NEW bei UPDATE in
  deterministischer Reihenfolge mit `FOR UPDATE`; INSERT, UPDATE und DELETE sind
  getrennt behandelt.
- Drei echte Zwei-Sitzungs-Tests unter `READ COMMITTED` belegen Mutation→Abschluss,
  Abschluss→Mutation und die Verschiebung aus einem abgeschlossenen Turnier.
  Jeder Test beobachtet den Lock-Wait und prüft anschließend die committed Daten.
- Mehrseiten-PDF: kompakter, dynamischer K.-o.-Baum, sichere lange Teamnamen und
  klare Abschlussplatzierungen mit Siegerkennzeichnung.
- A4/A3: größere decodierbare QR-Codes und dauerhafte Scan-Anleitung anstelle
  schnell veraltender Spielinformationen.
- Mobile Live-Seite: Hilfe-Widget liegt nicht mehr über Favoriten oder Inhalten.

## Final bestätigte Gates auf Code-HEAD

- Quality/Node/Build/PG17: [47321483122](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47321483122) — success.
- Browser/E2E/PDF/QR: [47321483077](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47321483077) — success.
- PR Quality/PG17: [47321493166](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47321493166) — success.
- PR Inbox-SQL: [47321493154](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47321493154) — success.
- PG17: PostgreSQL 17.12, 79 Migrationen, `91 PASS / 0 FAIL / 0 BLOCKED`.
- TypeScript, Build, relevante Node-Verträge, Migration-Kompatibilität,
  Playwright, Realtime/Reconnect/Polling, PDF-Seitenzahl und QR-Decode: PASS.
- `npm audit` und `npm audit --omit=dev`: jeweils 0 Befunde.
- Artefakt `release70-e2e-artifacts`: ID `15834870785`, 27.872.748 Bytes,
  SHA-256 `da2537d7535f742999b30020b341b147ea6aec586db804f2df24b510c86815e8`.

## Produktions-Preflight

- Supabase-Projekt gesund, PostgreSQL 17.6, Standardisolation `READ COMMITTED`.
- Produktionsstand endet bei Migration `20261201120000`; genau die beiden
  Release-7-Migrationen sind ausstehend.
- RLS ist auf den relevanten Tabellen aktiv; erwartete Schema-Voraussetzungen
  und Storage-Buckets/Policies sind vorhanden.
- Vercel-Produktion ist READY auf Release 6.2.1 (`3ee4074`); Release-7-Preview
  ist READY exakt auf `66a8992`.
- Read-only-Smoke auf `/`, `/turniere`, `/admin/login`, `/live` und einer
  Turnierdetailseite: HTTP 200.
- Blocker und Restrisiken stehen in `PRODUCTION-PREFLIGHT.md`; der genaue,
  noch nicht ausgeführte Ablauf steht in `DEPLOYMENT-RUNBOOK.md`.
