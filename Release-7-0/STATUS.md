# Release 7.0 – Status

Stand: 2026-12-02

## Aktueller Stand

- Branch: `feat/release-7-0-smart-live-qr-sponsors`
- Finaler technischer HEAD: `4a9934c`
- Technische CI-Abnahme abgeschlossen; persönliche visuelle Freigabe offen.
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
- Vollständiger 30-Spiele-Browserlauf und 14 finale visuelle Artefaktgruppen.
- Dependency-Audit: 0 Produktions- und 0 Gesamtbefunde.
- PG17-Verträge: 78 PASS; Migration und Release-6-Kompatibilität bestätigt.

## Finale CI

- Quality/PG17: [46921932636](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46921932636) — success
- Realtime/E2E/Artefakte: [46922062442](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46922062442) — success
- Artefaktpaket: [release70-e2e-artifacts #15630705533](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/46922062442/artifacts/15630705533)
- Artefakte und Messwerte: siehe `ABNAHME.md`.

## Separater Security-Hotfix 6.2.1

PR [#140](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/140) ist
tatsächlich gemergt (`3ee4074`, 2026-12-02 13:59:49 UTC). Alle PR-Checks waren
grün; die drei Produktions-Smoke-URLs antworteten am 2026-12-02 erneut mit 200.
Dieser Status ändert keine Release-7-Freigabe.

## Nächster menschlicher Schritt

Artefaktpaket aus `ABNAHME.md` persönlich prüfen. Erst danach separat über Merge,
Deployment und produktive Migration entscheiden.
