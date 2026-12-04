# Release 7.0 – Markt- und Bestandsanalyse

Stand: 2026-12-02

## Quellen und beobachtete Muster

- [MeinTurnierplan: Turnierlinks](https://hilfe.meinturnierplan.de/manual/turnierlinks-benutzen/) beschreibt eine gemeinsame Präsentationsseite für Desktop, TV und Mobil, druckbare PDFs sowie einen großen QR-Code zur Präsentationsseite.
- [MeinTurnierplan App](https://hilfe.meinturnierplan.de/manual/die-meinturnierplan-app/) zeigt Spielplan, Ergebnisse, Ranglisten und Finalrunde live, unterstützt QR-Einstieg, Teilen und „Meine Mannschaften“ ohne verpflichtende Anmeldung.
- [Tournify – Getting started](https://help.tournifyapp.com/en/articles/15069302-getting-started-with-tournify) nennt eine automatisch erzeugte Live-Website, Spielpläne, Ergebnisse, Tabellen, Brackets, Sponsorlogos/-links und Echtzeitfortschritt aus einer gemeinsamen Turnierverwaltung.
- [Tournify – Present](https://help.tournifyapp.com/en/articles/8954107-present) trennt öffentliche Website, spätere Großbild-Slideshow und Branding/Sponsoren, nutzt aber dieselben Turnierdaten.
- [Cup Manager FAQ](https://cupmanager.net/en/faq/) und [Cup Manager Results](https://cupmanager.net/en/resultat/) zeigen den Nutzen einer zentralen Live-Website, Favoritenteams ohne Login, automatisch fortgeschriebener Tabellen/Endrunden und mobil optimierter Ergebnisdarstellung.
- Die angegebene konkrete MeinTurnierplan-Referenz war beim automatisierten Abruf nicht zuverlässig als strukturierte Seite auswertbar. Die Analyse stützt sich deshalb zusätzlich auf die erreichbare offizielle Hilfe und öffentliche QR/PDF-Beispiele; das ist keine Behauptung einer vollständigen Pixelanalyse der Referenz.

## Übertragene Produktprinzipien

1. Ein stabiler Link ist der Einstieg für QR, Teilen, Mobil und Druck.
2. „Jetzt/Nächste/Letzte“ steht auf Mobil vor vollständigen Tabellen und Baumansichten.
3. Favoriten sind eine lokale Darstellungseinstellung, kein Benutzerkonto und keine personenbezogene Datenbanktabelle.
4. Tabellen und K.-o.-Baum werden nicht separat berechnet, sondern aus demselben gespeicherten Spielplan projiziert.
5. Sponsorflächen haben eine klare Hierarchie: ein Hauptsponsor, danach eine kompakte Partnerleiste. Originalseitenverhältnis und Ziel-Link bleiben erhalten.
6. Realtime ist eine Beschleunigung, kein Wahrheitsersatz: nach Ereignissen werden Serverdaten neu geladen; bei Ausfall bleiben Zeitstempel, manueller Refresh und moderates Polling verfügbar.
7. Bambini bleibt ergebnisfrei; die Live-Oberfläche darf keine Resultate oder Tabellen erfinden.

## Delta zum Bestand

| Bereich | Bestand | Release-7.0-Delta |
|---|---|---|
| Live | `/live` wählt das Turnier des Tages | Dauerhafte `/live/[publicId]`-Route je freigegebenem Turnier |
| Öffentlichkeit | Nicht archiviert = allgemein öffentlich | Zusätzliches explizites Live-Publish-Gate für Live/QR |
| Aktualisierung | Polling/`router.refresh()` | Gefilterte Postgres-Changes plus Fallback, Status und letzter Erfolg |
| QR | Paket vorhanden, keine vollständige Adminstrecke | SVG/PNG, Linkkopie, A4/A3-Poster, Decode-Vertragstest |
| Partner | Zentral + Many-to-many | Hauptsponsor, lokale Reihenfolge, Sichtbarkeit je Ausgabe |
| Favoriten | Nicht vorhanden | Mehrfachauswahl in `localStorage`, URL-Filter/Team-Link |
| PDF | Professionelles 6.2-Layout | Dynamischer Sponsor-/QR-Kopf und Partnerfuß ohne Leerräume |

## Nicht-Ziele

- Keine Live-Spielminute, Ereignistimeline oder Push-Nachricht ohne entsprechende gespeicherte Daten.
- Keine Hallen-TV-Automation, Durchsagen, PWA oder Mehrsprachigkeit (7.1–7.3).
- Keine neue Sponsorentabelle und keine neuen/fiktiven Produktionssponsoren.
- Kein externer QR- oder kostenpflichtiger Dienst.
