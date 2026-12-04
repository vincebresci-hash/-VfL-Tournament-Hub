# VfL Tournament Hub — Roadmap & Architektur-Leitlinien

Dieses Dokument hält die Release-Roadmap und die daraus folgenden
Architekturentscheidungen fest. Release 7.0 ist auf dem Feature-Branch technisch
umgesetzt und isoliert geprüft; Merge, Deployment und Produktionsmigration bleiben
bis zur persönlichen visuellen Freigabe gesperrt.

## Aktueller Stand

- **Release 6.1** — produktiv (Champions League Namens-Identität, Endrunden-Platzhalter,
  atomare KO-Persistenz). Live seit 2026-11-25/30.
- **Release 6.2 — Professional Tournament Experience** (in Arbeit): modusabhängige
  Navigation, zentrale Qualifikation, vollständige Tabellen, öffentlicher Endrunden-Baum,
  professionelles KO-Cockpit, PDF-Synchronisierung, Zeitplanung über Phasengrenzen.
- **Release 7.0 – Smart Live, QR & Sponsors** — technisch umgesetzt und isoliert
  abgenommen; visuelle Freigabe offen. Enthält zusätzlich U16/U17, eine erweiterbare
  Turnierbild-Registry sowie professionelle A4-/A3-QR-Plakate. Finaler technischer
  HEAD `7883956` auf `feat/release-7-0-smart-live-qr-sponsors`, CI am HEAD grün
  (Läufe 46993858908 Quality/PG17, 46993858830 E2E/Artefakte, 46993865532 Inbox-SQL).
  Details: `Release-7-0/ABNAHME.md`.

## Roadmap

- **Release 7.0 – Smart Live, QR & Sponsors** — Feature-Branch fertig; noch nicht
  mergen, deployen oder produktiv migrieren.
- **Release 7.1 – Smart Tournament Control** — erweiterte Turniersteuerung während des
  laufenden Betriebs.
- **Release 7.2 – Smart Arena** — TV-/Großbild-Modus, Arena-Darstellung; Siegerehrungs-
  anzeige (nutzt die Sponsorendarstellung aus 7.0).
- **Release 7.3 – Mobile Experience** — dedizierte mobile Bedienung.

## Release 7.0 — umgesetzter Umfang

Neuer Release-Name: **Release 7.0 – Smart Live, QR & Sponsors**. Zusätzlich zu den
bereits vereinbarten Live- und QR-Funktionen gilt verbindlich:

### Zentrale Sponsorenverwaltung
- Wiederverwendbare Sponsoren und Partner (einmalig anlegen, mehrfach zuordnen).
- Felder: Firmenname, Logo-Upload, Webseite, optionaler Beschreibungstext, Aktivstatus.
- Sichere Logo-Verarbeitung und Storage-Berechtigungen (RLS/Storage-Policies).
- Keine mehrfachen Uploads desselben Sponsors erforderlich.

### Turnierspezifische Zuordnung
- Optional **ein Hauptsponsor** pro Turnier; beliebig viele weitere Partner.
- Auswahl direkt bei Turniererstellung/-bearbeitung; neue Sponsoren auch direkt aus
  der Turnierbearbeitung anlegbar.
- Individuelle Sichtbarkeit pro Turnier und Ausgabebereich; Reihenfolge der weiteren
  Partner konfigurierbar.
- Der Hauptsponsor darf nicht zusätzlich als normaler Partner desselben Turniers
  erscheinen.

### Professionelle Darstellung
- Hauptsponsor stets deutlich prominenter als weitere Partner.
- Ausgabe in: öffentlicher Turnierseite, Live-Turniercenter, Mannschaftsansicht,
  Spielplan-PDF, QR-Code-Plakate **A4 und A3**; Vorbereitung für Hallen-TV und
  Siegerehrungsanzeige (7.2).

### PDF
- Bestehendes VfL-PDF-Design erhalten.
- Hauptsponsor prominent im Kopfbereich; QR-Code oben rechts; weitere Partner im
  geeigneten Fußbereich.
- Keine Überlagerungen, keine verzerrten Logos; dynamische Anpassung an vorhandenen
  Platz und Seitenformat; ohne Sponsoren keine unnötigen Leerflächen; mehrseitige
  PDFs berücksichtigen.

### Architektur
- Vollständig im bestehenden VfL Tournament Hub; bestehendes Supabase- und Vercel-
  Projekt verwenden.
- Gemeinsame Sponsoren-Datenquelle für alle Ansichten (eine Berechnungs-/Datenquelle,
  wie in den Architektur-Leitlinien).
- Bestehende Turniere bleiben vollständig kompatibel; möglichst keine zusätzlichen
  laufenden Kosten.
- Öffentliche Ansichten dürfen ausschließlich **freigegebene** Sponsorendaten
  enthalten.

## Architektur-Leitlinien (ab Release 6.2 verbindlich)

1. **Gemeinsame, UI-unabhängige Datenmodelle** für Spielplan, Tabellen, Qualifikationen,
   K.-o.-Baum, Ergebnisse, Spielzeiten und Spielfelder. Reine Module ohne React/DB,
   damit sie unit-testbar und in jeder Oberfläche wiederverwendbar sind.
   - Umgesetzt in 6.2: `lib/schedule/standings` (Tabellen), `lib/live/live-standings`
     (Tabellen-Zusammenfassungen), `lib/tournaments/champions-league-public`
     (Qualifikationszustand), `lib/schedule/knockout-timetable` (Zeiten/Felder),
     `lib/schedule/tournament-navigation` (Modus/Navigation),
     `lib/schedule/knockout-bracket-view` (K.-o.-Baum — gemeinsamer Kern).
2. **Keine getrennten Berechnungslogiken** für Adminbereich, öffentliche Turnierseite,
   Live-Ansicht und PDF. Jede Oberfläche ist nur eine Projektion desselben Modells.
3. **Wiederverwendbarer K.-o.-Kern** — `buildKnockoutBracketView` liefert ein rein
   beschreibendes Baum-Modell (Runden, Slots, Platzhalter, Zeiten, Felder, Ergebnisse,
   Sieger-/Verlierer-Verbindungen, stabile IDs). Es muss später ohne Änderung für das
   öffentliche Live-Turniercenter (7.0), Mannschaftsansichten und den TV-Modus (7.2)
   nutzbar sein. Es enthält keine Präsentationsentscheidungen.
4. **Stabile IDs** — Turnier-, Mannschafts- und Spiel-IDs bleiben unverändert und werden
   im Baum-Modell durchgereicht (`match.id`, Teilnehmer-IDs). Sie sind die Grundlage für
   dauerhafte Live-Links und QR-Codes in 7.0. Keine zufälligen Neuvergaben pro Render.
5. **Öffentliche Ansichten nur mit freigegebenen Daten** — öffentliche Projektionen
   zeigen ausschließlich veröffentlichte Turnierdaten; Entwürfe bleiben unsichtbar.
   Die Qualifikations-/Reveal-Gates (CL-Konsistenzprüfung) bleiben bestehen.
6. **Design unverändert** — bestehendes VfL-Web- und PDF-Design bleibt vollständig
   erhalten; neue Funktionen fügen sich ein, ersetzen das Design nicht.
7. **PDF-Kopf QR-vorbereitet** — der PDF-Kopfbereich lässt oben rechts Platz für einen
   späteren QR-Code (7.0), ohne Titel, Logo oder Metadaten zu überdecken. In 6.2 wird
   **kein** QR-Code gerendert und **kein** zusätzlicher Leerraum erzeugt; die Prüfung
   ist in `CL-Release-6-2/ANALYSE.md` / Abnahmebericht dokumentiert.

## Konsequenz für Release 6.2

Release 6.2 konsolidiert die vorhandenen, teils duplizierten Berechnungen (Live-KO-Views
vs. öffentliche KO-Views vs. PDF-Baum) auf die gemeinsamen Kerne oben. Dadurch ist der
Weg zu 7.0–7.3 ohne erneuten Umbau der Datenmodelle möglich.
