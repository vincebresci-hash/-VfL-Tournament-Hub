# Release 7.0 – Security

Stand: 2026-12-04 · Code-HEAD `66a8992cf1ea0dca0fc8610b9dd3c8458d2536aa`

## Ergebnis

Der Release Candidate ist in isolierten Umgebungen sicherheitstechnisch geprüft.
Release 7 wurde weder produktiv migriert noch deployed oder gemergt.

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

Der PG17-Harness verwendet unabhängige PostgreSQL-Sitzungen, eine kontrollierte
Transaktionsreihenfolge, `pg_blocking_pids()` und eine Prüfung des committed
Endzustands:

1. Mutation zuerst: Score `4:0` committed, Abschluss wartet und committed danach.
2. Abschluss zuerst: spätes UPDATE wartet, wird mit `23514` abgewiesen; Score
   bleibt `2:1`.
3. OLD-Elternschutz: Verschiebung aus dem abgeschlossenen in ein aktives Turnier
   wartet, wird mit `23514` abgewiesen; Quell- und Zielbestand bleiben korrekt.

Finaler PG17-Lauf: PostgreSQL 17.12, 79 Migrationen,
`91 PASS / 0 FAIL / 0 BLOCKED / 0 SKIPPED`.

## RLS, RBAC und öffentliche Daten

- Sponsor-RPC: `SECURITY DEFINER`, fester `search_path`, RBAC
  `tournaments.manage`, atomarer Replace-Set unter Elternzeilensperre.
- `/live/[publicId]`, QR und Poster verlangen `live_published_at IS NOT NULL`
  und ein nicht archiviertes Turnier.
- Realtime publiziert nur Turniere und Matches; interne Admin- und
  personenbezogene Tabellen werden nicht hinzugefügt.
- Der read-only Produktionscheck bestätigt aktiviertes RLS auf
  `tournaments`, `tournament_matches`, `partners` und `tournament_partners`.
- Partnerlogos erlauben PNG/JPEG/WebP bis 2 MiB; SVG bleibt gesperrt.

## Dependencies und Gates

- Next.js / `eslint-config-next`: 16.4.6; Node 24.
- `npm audit`: 0 Befunde; `npm audit --omit=dev`: 0 Befunde.
- TypeScript, ESLint (0 Fehler; eine bekannte unbenutzte Konstante), Build,
  Node-Verträge, PG17, Inbox-SQL und relevante Browser-E2E: PASS.
- CI: [Quality/PG17](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47321483122),
  [Browser/E2E](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47321483077).

## Produktionsbefunde und Restrisiken

- Produktion nutzt PostgreSQL 17.6; Supabase empfiehlt inzwischen einen neueren
  17.x-Patchstand. Kein Upgrade wurde im Rahmen dieses Releases ausgeführt.
- Supabase meldet bestehende Advisor-Hinweise: anon/authenticated aufrufbare
  `SECURITY DEFINER`-Funktionen, deaktivierter Leaked-Password-Schutz,
  RLS-Initplan-/Policy-Performancehinweise und veränderliche `search_path` bei
  Bestandsfunktionen. Diese Altbefunde wurden nicht mutiert und sind separat zu
  triagieren.
- Im Vercel-Produktionslog besteht ein einzelner, releasefremder Fehler
  `permission denied for table secure_access_tokens` beim Widerruf eines
  Bewerbungstokens. Vor Produktionsfreigabe fachlich prüfen.
- Das Supabase-Projekt läuft im Free-Tarif. Ein tatsächlich vorhandener,
  wiederherstellbarer Backup-Punkt konnte read-only nicht nachgewiesen werden;
  ein manueller logischer Dump plus Restore-Prüfung ist Freigabevoraussetzung.
  Datenbankbackups decken Storage-Objekte nicht ab.

Details: `PRODUCTION-PREFLIGHT.md` und `DEPLOYMENT-RUNBOOK.md`.
