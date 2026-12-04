# Release 7.0 – Status

Stand: 2026-12-04

## Aktueller Stand

- Branch: `feat/release-7-0-smart-live-qr-sponsors`
- Finaler Security-Code-HEAD: `45e43a5` (alle CI-Gates grün).
- Race-sichere DB-Absicherung abgeschlossener Turniere (Trigger + PG17 91/0) und
  Browser-Endnachweis Schutz→Wiedereröffnung→Abschluss (Screenshots D1–D6).
  Zwei additive Migrationen ausstehend. Artefaktindex: `Release-7-0/ARTEFAKTE.md`.
- P0-Finalkorrektur: Match-Mutationen sperren OLD/NEW-Elternzeilen mit
  `FOR UPDATE`; Abschluss und Mutation synchronisieren auf derselben
  `tournaments`-Zeile. Drei echte Zwei-Sitzungsfälle unter explizitem
  `READ COMMITTED` belegen beide Reihenfolgen und die Verschiebung aus einem
  abgeschlossenen Turnier; Lock-Wait + Blocker-PID und finaler Datenstand werden
  jeweils geprüft.
- Enthält zusätzlich zur 7.0-Basis: KSK-Grafik-Refresh U7–U17 (`685c8ff`),
  U16/U17-Ursachenfix (`330cd97`), Schutz abgeschlossener Turniere
  (`b43c1bb` Server-Guard + `aa77337` UI) und PDF-Erweiterungen
  (`ee02cfa` Elfmeter `1:1 (4:3 n.E.)`, `ff420f1` Abschlussplatzierungen).
- PDF-Erweiterungen visuell am gerenderten Preview bestätigt.
- Offen: Phase E1 (mobile Navigation) und E2 (Bewerbungsstatus-Konsistenz).
- Kein Release-7-Merge, kein Release-7-Deployment, keine produktive Migration.

## Abgeschlossen

- Stabile, explizit veröffentlichte Live-Route `/live/[publicId]`.
- Echte gefilterte Supabase-Postgres-Changes-Verbindung mit getrenntem
  45-Sekunden-Polling-Fallback und automatischer Wiederverbindung.
- Kein Polling bei funktionierendem Realtime, verstecktem/offline Tab oder
  abgeschlossenem Turnier.
- Hauptsponsor, Partnerreihenfolge und Sichtbarkeit je Live/Public/PDF/Poster.
- Favoriten, Live-Tabelle, grafischer K.-o.-Baum, QR-Downloads, A4/A3-Poster und
  sponsorengebrandete Spielplan-PDFs.
- Vollständiger 30-Spiele-Browserlauf und 26 finale visuelle Artefaktgruppen.
- Dependency-Audit: 0 Produktions- und 0 Gesamtbefunde.
- U16/U17 systemweit sowie erweiterbare Turnierbild-Auswahl; KSK-Grafiken exakt
  U7–U17 (elf Grafiken, Refresh-Commit `685c8ff`; U17 mit akzeptierter
  „U16/U17“-Beschriftung), bestehende Standardbilder U7–U15 bytegenau unverändert.
- A4/A3 vollflächig überarbeitet; Hilfewidget ausgeschlossen; Hauptsponsor
  prominent, ohne missbräuchliche Nutzung des VfL-Wappens als Sponsor.
- PG17-Verträge: 91 PASS (inkl. 8 sequenzieller und 3 echter paralleler
  Verträge für den race-sicheren Completed-Tournament-Lock);
  Migration und Release-6-Kompatibilität bestätigt.

## Finale P0-CI (Code-HEAD `45e43a5`)

- Quality/Node/Build + PG17 (PR): [47312729167](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47312729167) — success.
- Quality/Node/Build + PG17 (Push): [47312720333](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47312720333) — success.
- Inbox-SQL: [47312729121](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47312729121) — success.
- Browser/Artefakte: [47312720284](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47312720284) — success.
- Artefakt `release70-e2e-artifacts`: ID `15829142968`, 27.121.104 Bytes,
  SHA-256 `fbd7437e9039a2690b9f5fbb79ffb35663ca14b5b1fe169da147e176d8572f76`.
- PR #141 ist weiterhin `OPEN` und `Draft`; Vercel success.
- Kein Merge, kein Deployment und keine produktive Migration.

## Historische Basis-CI (HEAD `7883956`)

- Quality/PG17 (push): [46993858908](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46993858908) — success
- Realtime/E2E/Artefakte (push): [46993858830](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46993858830) — success
- Inbox-SQL-Integration (PR #141): [46993865532](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46993865532) — success
- Alle PR-#141-Checks (PG17, Inbox SQL, Type/Lint/Build/Node, Vercel-Preview) grün.
- Die früheren Läufe 46992027532/46992027409 (`4e43619`) sind historisch und
  wurden durch die Läufe am finalen HEAD ersetzt.
- Realtime-Messwerte (Lauf 46993858830): Desktop `2294 ms`, Mobil `2773 ms`,
  Polling-Fallback `44732 ms` (Intervall `45000 ms`), Reconnect Desktop `53 ms`,
  Mobil `62 ms`, je 2 WebSocket-Verbindungen und 1 zusätzlicher `phx_join`.
- Artefakt `release70-e2e-artifacts`, ID `15666927774`; Pfade und PDF-/QR-Belege:
  siehe `ABNAHME.md`.

## Separater Security-Hotfix 6.2.1

PR [#140](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/140) ist
tatsächlich gemergt (`3ee4074`, 2026-12-02 13:59:49 UTC). Alle PR-Checks waren
grün; die drei Produktions-Smoke-URLs antworteten nach der Abschlussarbeit am
2026-12-02 erneut mit HTTP 200.
Dieser Status ändert keine Release-7-Freigabe.

## Nächster menschlicher Schritt

Artefaktpaket aus `ABNAHME.md` persönlich prüfen. Erst danach separat über Merge,
Deployment und produktive Migration entscheiden.
