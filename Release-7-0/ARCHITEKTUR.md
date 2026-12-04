# Release 7.0 – Architektur

Stand: 2026-12-03

## Systemgrenzen

Release 7.0 bleibt vollständig im bestehenden Next.js- und Supabase-System. Es
gibt keinen zweiten Live-Dienst und keine dauerhafte Server-Synchronisation. Die
öffentliche Live-Route verwendet die unveränderliche Turnier-UUID:
`/live/[publicId]`. Erst `live_published_at` schaltet Live-Seite, QR und Poster frei.

## Live-Transport

`LiveAutoRefresh` öffnet im sichtbaren Browser genau einen gefilterten
Supabase-Realtime-Channel. Er beobachtet ausschließlich Änderungen des betroffenen
Turniers in `tournament_matches` und `tournaments`. Nach einem Ereignis aktualisiert
der Next-Router die Serverprojektion.

Der 45-Sekunden-Polling-Fallback startet nur, wenn Realtime nicht `SUBSCRIBED` ist.
Er pausiert bei verborgenem Tab, Offline-Zustand und abgeschlossenem Turnier.
Unmount, Sichtbarkeitswechsel und Offline/Online entfernen beziehungsweise erneuern
den Channel. Es existiert kein CI- oder `NODE_ENV`-Sonderpfad.

## QR und stabile Origin

Alle QR-Flächen nutzen `buildTournamentQr` und `tournamentLiveUrl`. In Produktion
ist `NEXT_PUBLIC_SITE_URL` maßgeblich; ohne diese Variable verwendet ein
Vercel-Runtime-Prozess die fest definierte Produktions-Origin
`https://vf-l-tournament-hub.vercel.app`. Ein Preview-Hostname wird nie als
dauerhaftes QR-Ziel verwendet.

## Sponsoren

Partner werden zentral gespeichert. Die atomare RPC
`set_tournament_sponsor_assignments(uuid, jsonb)` erzwingt höchstens einen
Hauptsponsor, verhindert Duplikate und speichert Reihenfolge sowie Sichtbarkeit je
Live-, Public-, PDF- und Posterfläche. Alle Ausgaben lesen dieselbe Projektion über
`listTournamentSponsorsForSurface`.

Logo-Uploads liegen im privaten Schreibmodell des Buckets `partner-logos`; nur
freigegebene öffentliche URLs werden ausgegeben. Logos werden mit `object-contain`
dargestellt. Ohne Sponsor wird kein leerer Sponsorplatz reserviert.

## Turnierbilder und Altersklassen

Die Altersklassen sind zentral als U7 bis U17 plus Firmenturnier definiert. U16 und
U17 verwenden mangels eigener Standardfotos neutral `/u15.webp`; dies ist nur der
Default. Die erweiterbare Registry in `src/data/tournament-images.ts` trennt
Standardbilder und KSK-Grafiken. KSK ist für U7 bis U17 verfügbar (elf Grafiken;
die U17-Grafik trägt die akzeptierte Beschriftung „U16/U17“). Eine
bewusst gewählte oder bereits gespeicherte Grafik bleibt bei späteren Änderungen
der Altersklasse erhalten.

## Datenbank und Kompatibilität

Die bestehenden `age_group`-Spalten sind Textfelder und benötigen für U16/U17
keine Migration. Ein isolierter PostgreSQL-17-Vertrag prüft U16-/U17-Turniere und
Bewerbungen. Die Release-7-Migration ist additiv; Release-6-Daten bleiben lesbar.

## Ausgabe und Druck

Spielplan-PDF und A4-/A3-Poster beziehen QR und Sponsoren aus denselben Quellen.
Poster verwenden exakte Seitengrößen, ein prominentes Hauptsponsor-Feld, einen
großen QR-Code, formatabhängige Typografie und einen flexiblen Inhaltsbereich. Das
Hilfe-Widget wird auf Poster-Routen nicht gemountet und ist zusätzlich
`print:hidden`.

## Betriebsgrenze

Die Architektur vermeidet Presence, Broadcast, paralleles Polling und inaktive
Dauersubscriptions. Sie ist damit für typische Vereinsturniere im Supabase-Free-
Tarif ausgelegt. Vor großen Veranstaltungen nahe dem dokumentierten
Verbindungslimit müssen Realtime-Reports und Tarif geprüft werden.
