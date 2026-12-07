# Release 7.1.1 Hotfix – Turnierinventar (lesend)

Stand: öffentliche Surfaces `vf-l-tournament-hub.vercel.app` · SQL-Detailinventar lokal **BLOCKED** (keine Service-Role/DB-URL).

## Öffentliche Liste (`/turniere`)

| Slug | Name (öffentlich) | Mode-Hinweis öffentlich |
|---|---|---|
| `u15-kreissparkassen-next-generation-cup` | U15 – KSK Next Generation Cup | Champions League |
| `u14-kreissparkassen-next-generation-cup` | U14 – KSK NGC | Champions League |
| `u13-kreissparkassen-next-generation-cup` | U13 – KSK NGC | Champions League |
| `u12-kreissparkassen-next-generation-cup` | U12 – KSK NGC | Champions League |
| `u11-kreissparkassen-next-generation-cup` | U11 – KSK NGC | Champions League |
| `u10-kreissparkassen-next-generation-cup` | U10 – KSK NGC | Champions League (öffentl. Ligatabelle/Quali); Teamzahl SQL BLOCKED |
| `u16-u17-kreissparkassen-next-generation-cup` | U16/U17 – KSK NGC | (liste) |
| `u9-attinger-cup-vormittags` | U9 – Attinger Cup (vormittags) | ~9 Teilnehmer, Gruppen sichtbar → vermutl. groups-knockout |
| `u9-attinger-cup-nachmittags` | U9 – Attinger Cup (nachmittags) | ~9 Teilnehmer; Mode SQL BLOCKED |
| `u8-elektro-service-schulz-cup-vormittags` | U8 – Elektro-Service Schulz Cup (vormittags) | 5 gegen 5 |
| `u8-elektro-service-schulz-cup-nachmittags` | U8 – Elektro-Service Schulz Cup (nachmittags) | klassisch (Owner: Gruppenphase+KO) |
| `u7-kuechen-schuler-cup-*` | U7 Küchen Schüler Cup | (liste) |
| `u*-sommercup-2027` / `u*-sommerspieltag-*` | Sommercups / Spieltage 2027 | oft ohne gespeicherten Spielplan |
| `u13-juniorinnen-sommercup-2027` / `u11-juniorinnen-*` | Juniorinnen | (liste) |
| `quali-turnier-zum-nlz-cup` | Quali NLZ Cup | (liste) |

## Bekannte Admin-IDs (Release 7.1.1)

| Label | Tournament ID | Gespeicherter Modus (bekannt) | PDF-Soll | Owner Ist vor Hotfix |
|---|---|---|---|---|
| U15 NGC | `0ef66a53-46e4-4bdc-a142-c50f81103f9d` | champions-league | 2 | 3 (Gesamttabelle isoliert) |
| U13 NGC | `23050efa-5b9a-442b-bd73-5210c696beb4` | champions-league | 3 | 3 PASS |
| U8 nachmittags | `64711cf5-f026-43a5-bd8c-d4b9cbe88e8d` | groups-knockout | 2 | 3 |

## Ableitung Owner-Probleme

- **U15 / U10**: öffentlich Champions League → PDF-CL-Strategie (nicht Altersklasse).
- **U9 Attinger**: kein CL-Hinweis öffentlich → vermutlich classic groups+KO (wie U8) oder Round-Robin; SQL-Modus **BLOCKED**.
- **U13**: CL Top16-Pfad bleibt Referenz (keine Regression).

Vollständige Spalten (Gruppen, Felder, Spiele, Sponsoren) nach Admin-Fidelity / Owner-Export nachziehen.
