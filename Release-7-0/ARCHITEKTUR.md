# Release 7.0 – Zielarchitektur

## Öffentliche Identität und Freigabe

- Canonical Live-URL: `/live/{tournament.id}`. Die UUID ist bereits stabil und unabhängig von Umbenennungen.
- `live_published_at timestamptz NULL` ist das ausdrückliche Freigabe-Gate. `NULL` bedeutet Entwurf/kein öffentlicher Live- oder QR-Zugriff.
- Bestehende `/turniere/[slug]`-URLs und der Marketingstatus bleiben unverändert.
- Ein gespeicherter Spielplan ist zusätzliche Voraussetzung für QR-/Exportaktionen; die Freigabe allein erzeugt keine erfundenen Inhalte.

## Sponsorenmodell

`partners` bleibt die zentrale Stammdatentabelle und erhält nur den optionalen Beschreibungstext. `tournament_partners` wird additiv erweitert:

- `role`: `main` oder `partner`
- `sort_order`: turnierlokale Reihenfolge
- `show_live`, `show_public`, `show_pdf`, `show_poster`: Ausgabefreigaben
- partieller Unique-Index garantiert höchstens einen Hauptsponsor je Turnier
- bestehende Zuordnungen werden als normale Partner sichtbar weitergeführt
- dieselbe Partner-ID kann in verschiedenen Turnieren unterschiedliche Rollen haben

Ein gemeinsames ViewModel teilt die Daten in `mainSponsor` und geordnete `partners`. Alle Web-, PDF- und Poster-Consumer verwenden dieses Modell.

## Datenfluss Livecenter

1. Server Component validiert UUID und lädt ausschließlich ein live-freigegebenes, nicht archiviertes Turnier.
2. Server lädt Stage, Wettbewerbskonfiguration, freigegebene Sponsoren und Teilnehmerlogos.
3. Reine Selektoren erzeugen aktuelle, nächste und letzte Spiele, Tabelle, Qualifikationszustand, Baum und Platzierungen.
4. Ein kleiner Client-Controller abonniert nur Änderungen der aktuellen `tournament_id` und ruft anschließend `router.refresh()` auf.
5. Bei Kanalfehlern greift ein moderates Polling. UI zeigt Verbindungszustand, letzten erfolgreichen Refresh und eine manuelle Aktion.

Es werden keine Service-Role-Schlüssel oder internen Kontaktdaten an den Browser gegeben.

## QR und Druck

- QR-Daten enthalten ausschließlich die stabile Canonical-URL aus `NEXT_PUBLIC_SITE_URL` bzw. dem fest definierten Produktionsfallback.
- SVG wird lokal mit `qrcode` erzeugt. PNG entsteht clientseitig aus demselben SVG/Canvas, ohne Fremddienst.
- Poster sind eigene druckoptimierte Routen mit `A4`/`A3` als validiertem Format und Browser-PDF-Export.
- Das Spielplan-PDF verwendet dieselbe URL und dasselbe Sponsor-ViewModel.

## Zukunftskompatibilität

Die Livecenter-ViewModels bleiben präsentationsneutral. 7.2 kann sie später für TV/Slideshow lesen; 7.3 kann Favoriten/Benachrichtigungen ergänzen. Release 7.0 implementiert diese späteren Oberflächen nicht.
