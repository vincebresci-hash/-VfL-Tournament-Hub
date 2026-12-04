# Release 7.0 – Security

Stand: 2026-12-04 · Token-Fix-HEAD `43f62f767b0787cd874b92fdd341a9d915238f14` ·
Race-Nachweis unverändert auf `66a8992cf1ea0dca0fc8610b9dd3c8458d2536aa`

## Ergebnis

Der Release Candidate ist in isolierten Umgebungen sicherheitstechnisch geprüft.
Der Token-P0-Fix ist auf dem Branch committet und CI-grün. Release 7 wurde weder
produktiv migriert noch nach `main` gemergt noch auf Vercel-Produktion deployed.

## Token-P0 (`secure_access_tokens`)

Ursache in Produktion `3ee4074`: Der Annahme-Mail-Pfad aktualisierte
`secure_access_tokens` direkt über den Cookie-Client. Session-Rollen haben kein
Tabellen-UPDATE; PostgreSQL antwortet mit SQLSTATE `42501`.

Fix in `43f62f7`:

- Aufruf der bereits produktiven SECURITY-DEFINER-Funktion
  `rotate_participation_cancellation_token`
- Keine neuen Tabellenrechte, keine neue Migration
- RBAC bleibt `cancellations.manage` oder `applications.decide`
- Atomar: aktive Tokens revoked, neuer Hash inserted
- RPC-Fehler → keine Teilnahme-URL → keine Annahme-Mail mit totgeborenem Link
- Gast-Recovery unverändert über `revoke_secure_access_token_by_hash` / Service Role

Produktionsprobe (Publishable Key): die Funktion existiert und verweigert `anon`
mit `permission denied for function rotate_participation_cancellation_token`.

Status: Code produktionsbereit. Produktion führt den Fix noch nicht aus.

## Race-sicherer Schutz abgeschlossener Turniere

Der BEFORE-Trigger `reject_completed_tournament_match_mutation` schützt
`tournament_matches` unabhängig von App, Rolle und Schreibpfad:

- INSERT sperrt und prüft die NEW-Elternzeile.
- DELETE sperrt und prüft die OLD-Elternzeile.
- UPDATE sperrt und prüft OLD und NEW; bei einer Verschiebung werden beide
  Eltern-UUIDs deterministisch sortiert, um die Sperrreihenfolge festzulegen.
- Die Elternzeilen werden mit `SELECT ... FOR UPDATE` gesperrt. Der bestehende
  Lifecycle-Abschluss aktualisiert dieselbe `tournaments`-Zeile und konkurriert
  deshalb mit genau derselben Zeilensperre.
- Unter dem produktiv verwendeten `READ COMMITTED` entscheidet die
  Commit-Reihenfolge: Mutation zuerst lässt den Abschluss warten; Abschluss
  zuerst lässt die Mutation warten, danach sieht sie `completed` und wird mit
  SQLSTATE `23514` abgewiesen.

Finaler PG17-Lauf lokal nach dem Token-Fix: PostgreSQL 17.11, 79 Migrationen,
inkl. neuer Rotate-Verträge (`function grants and body`, `rbac deny`,
`atomic replace of active token`) — Suite PASS.

## RLS, RBAC und öffentliche Daten

- Sponsor-RPC: `SECURITY DEFINER`, fester `search_path`, RBAC
  `tournaments.manage`, atomarer Replace-Set unter Elternzeilensperre.
- `/live/[publicId]`, QR und Poster verlangen `live_published_at IS NOT NULL`
  und ein nicht archiviertes Turnier.
- Realtime publiziert nur Turniere und Matches; interne Admin- und
  personenbezogene Tabellen werden nicht hinzugefügt.
- Partnerlogos erlauben PNG/JPEG/WebP bis 2 MiB; SVG bleibt gesperrt.

## Dependencies und Gates auf Token-Fix-HEAD

- Next.js / `eslint-config-next`: 16.4.6.
- TypeScript, ESLint der geänderten Dateien, Production Build: PASS.
- `npm run test:secure-access-token`: 2/2 PASS.
- Release-7 Node, CL Advanced, Navigation, KO, PDF, Migration-Compat R6: PASS.
- CI: [Quality/PG17 47394669818](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47394669818),
  [Inbox SQL 47394669362](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47394669362),
  [E2E 47394659715](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47394659715).

## Produktionsbefunde und Restrisiken

- Token-Fehler in der laufenden Produktion bis zum App-Rollout von `43f62f7`
  weiterhin vorhanden.
- Manueller DB-Dump/Restore und die 9 privaten Inbox-Anhänge fehlen weiterhin.
- Die Match-Zählung 299 vs. 249 bleibt ungeklärt; Restore-Basis ist 249.
- Produktion nutzt PostgreSQL 17.6; kein Upgrade in diesem Release.
- Bestehende Supabase-Advisor-Hinweise wurden nicht mutiert.

Details: `PRODUCTION-PREFLIGHT.md` und `DEPLOYMENT-RUNBOOK.md`.
