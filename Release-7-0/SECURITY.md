# Release 7.0 – Security

Stand: 2026-12-04

## Ergebnis

Release 7.0 ist technisch in isolierten Umgebungen geprüft. Es wurde keine
Release-7-Produktivmigration und kein Release-7-Deployment ausgeführt.

## Dependencies

- Next.js und `eslint-config-next`: 16.4.6
- `mailparser`: 3.9.43
- `sanitize-html`: 2.18.1
- `npm audit --omit=dev`: 0 Befunde
- `npm audit`: 0 Befunde
- kein `npm audit fix --force`, keine Downgrades

## Sponsor-RPC und Schema

`set_tournament_sponsor_assignments(uuid, jsonb)` ist `SECURITY DEFINER`, setzt
einen festen `search_path`, verlangt `tournaments.manage`, sperrt die Turnierzeile
mit `FOR UPDATE` und ersetzt die Konfiguration atomar. `PUBLIC` und `anon` haben
kein EXECUTE; `authenticated` nur zusammen mit der internen RBAC-Prüfung.

Der isolierte PG17-Vertrag bestätigte unter anderem:

- höchstens einen Hauptsponsor und keine doppelten Zuordnungen;
- Ablehnung unbekannter bzw. unzulässig neuer inaktiver Partner;
- Reihenfolge und Sichtbarkeit je Ausgabe;
- vollständigen Rollback bei ungültigem Payload;
- Rückwärtskompatibilität bestehender Release-6-Zeilen;
- portable Migration mit und ohne Supabase-Realtime-Publication.

Gesamtergebnis des PG17-Harness: 91 PASS, 0 FAIL. Darin enthalten sind acht
sequenzielle Verträge und drei echte Mehrsitzungs-Verträge für den
race-sicheren Completed-Tournament-Lock. Darin enthalten sind außerdem zwei
zusätzliche Persistenzverträge für U16/U17-Turniere und -Bewerbungen.

## Schutz abgeschlossener Turniere (Phase D)

Zweischichtige Absicherung gegen Änderungen an abgeschlossenen Turnieren:

- **App-Ebene:** `requireEditableTournament` / `tournamentCompetitionEditLock`
  weist alle Wettbewerbs-Mutationen (Gruppen, Spielplan, Spiele, Ergebnisse,
  K.-o.) ab, solange `status = 'completed'` (oder archiviert). Server-erzwungen,
  nicht nur über deaktivierte Buttons; die Admin-Oberfläche zeigt zusätzlich
  einen Sperrhinweis und setzt die Ergebniseingabe read-only.
- **DB-Ebene (race-sicher):** additiver BEFORE-INSERT/UPDATE/DELETE-Trigger
  `reject_completed_tournament_match_mutation` auf `tournament_matches`
  (SECURITY DEFINER, fester `search_path`). Er sperrt die betroffenen OLD- und
  NEW-Elternzeilen in deterministischer UUID-Reihenfolge mit `FOR UPDATE` und
  prüft den Status unter derselben Sperre. Der Abschluss aktualisiert dieselbe
  `tournaments`-Zeile und nimmt damit eine konfliktfähige Zeilensperre. Unter
  explizitem `READ COMMITTED` entscheidet so die Commit-Reihenfolge: Mutation
  zuerst → Abschluss wartet; Abschluss zuerst → Mutation wartet, liest danach
  den neuen Status und endet mit `23514`. Wiedereröffnung
  (`status -> active`) stellt die Bearbeitbarkeit wieder her.
- Isolierter PG17-Vertrag (91/0): aktiv erlaubt; abgeschlossen weist
  UPDATE/INSERT/DELETE ab; OLD und NEW verhindern Verschiebungen aus bzw. in
  abgeschlossene Turniere; gespeicherte Daten bleiben erhalten; Reopen erlaubt
  erneut. Drei unabhängige Zwei-Sitzungs-Fälle verlangen zusätzlich einen
  beobachteten `Lock`-Wait mit konkreter `pg_blocking_pids()`-PID und prüfen den
  committed Datenstand nach jedem Fall.

## P0-Finalkorrektur und CI-Nachweis (2026-12-04)

- Security-Code-HEAD: `45e43a557251f94b7b0c9bd3f80d962e883e125d`.
- Quality, Node, Build und PG17:
  [GitHub Actions 47312729167](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47312729167) — success.
- Lokale Supabase-/Inbox-SQL-Integration:
  [GitHub Actions 47312729121](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47312729121) — success.
- Relevante Browser-E2E, 30-Spiele-Lauf und PDF-/QR-Prüfung:
  [GitHub Actions 47312720284](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47312720284) — success.
- PR #141 blieb offen und Draft; Vercel-Check success. Keine produktive
  Migration, kein Merge und kein Deployment wurden ausgeführt.

## Publish-Gate und öffentliche Daten

- `/live/[publicId]`, QR und Poster setzen `live_published_at IS NOT NULL` und ein
  nicht archiviertes Turnier voraus.
- Browser-E2E: anonymer Entwurf 404, nach Veröffentlichung erreichbar, nach
  Zurückziehen erneut 404.
- Realtime verwendet Postgres Changes unter den bestehenden SELECT-RLS-Policies.
- Interne Admin- oder personenbezogene Tabellen werden nicht publiziert.

## Realtime und Ressourcen

- ein WebSocket und ein gefilterter Channel pro sichtbarer laufender Live-Seite;
- keine Presence- oder Broadcast-Nachrichten;
- kein periodisches Polling während `SUBSCRIBED`;
- Polling nur bei Fehler, alle 45 Sekunden;
- kein Polling bei verborgenem Tab, Offline oder abgeschlossenem Turnier;
- Channel-Cleanup bei Effektende und Neuaufbau nach Online-Rückkehr;
- keine CI-/`NODE_ENV`-Abzweigung im Anwendungscode.

Free-Tarif (offizielle Supabase-Dokumentation am 2026-12-02): 200 gleichzeitige
Verbindungen, 100 Nachrichten/s und 2 Mio. Realtime-Nachrichten/Monat. Ein
Postgres-Change zählt pro empfangendem Client. Deshalb ist die Lösung für typische
Vereinsturniere geeignet; bei großen Publikumszahlen sind Reports und Limits vorab
zu prüfen.

- https://supabase.com/docs/guides/realtime/limits
- https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages

## Logos und Storage

Der `partner-logos`-Bucket erlaubt PNG/JPEG/WebP bis 2 MiB; SVG bleibt gesperrt.
Schreibzugriffe verlangen `partners.manage`. Externe Logo-URLs werden nicht
serverseitig abgerufen und müssen absolute HTTP(S)-URLs mit gültigem Host sein.

Die finalen Artefakte nutzen das originale lokale VfL-Wappen. Echte
Produktions-Sponsorenlogos waren nicht in der isolierten Umgebung vorhanden.

## Security-Hotfix 6.2.1 / PR #140

- PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/140
- tatsächlicher Status: `MERGED`
- Merge: `3ee4074bee255dbf7b57cd8b312878ffa70c6727`
- Merge-Zeit: 2026-12-02 13:59:49 UTC
- PR-Checks: PG17, Inbox SQL, Type/Lint/Build/Node und Vercel jeweils erfolgreich
- Produktionsbericht: `PRODUCTION-RELEASE-6-2-1.md`
- erneuter Read-only-Smoke am 2026-12-03:
  `/`, `/turniere`, `/admin/login` jeweils HTTP 200

Der Hotfix enthielt nur Dependency-Änderungen und keine Migration. Sein
Produktionsstatus erteilt keine Freigabe für Release 7.0.

## Nicht ausgeführt

- keine produktive Release-7-Migration;
- kein Release-7-Deployment;
- kein Release-7-Merge nach `main`;
- keine Runtime-Log-Prüfung über eine authentifizierte Vercel-API;
- kein autorisierter lesender Zugriff auf das produktive Supabase-Projekt
  `ogopebvpojuvheimzged` aus dieser Umgebung (nur lokale Konfiguration
  `vfl-tournament-hub-local`); produktiver Migrationsstand, Realtime-Publication
  und produktive Umgebungsvariablen wurden nicht direkt ausgelesen.
