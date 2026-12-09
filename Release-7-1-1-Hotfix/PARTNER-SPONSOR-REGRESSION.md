# Partner- & Sponsoren-Regression (Release 7.1.1 Hotfix)

Stand: 2026-12-09 · Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes` · PR #151  
**Datenpolitik:** keine Partner gelöscht, keine Logos ausgetauscht, keine Storage-Dateien verändert, keine produktiven Zuordnungen mutiert. Schreibende Tests nur mit isolierten Fixtures (bestehende Unit-/Static-Checks).

Shared DB (lesen): `ogopebvpojuvheimzged` · Anon-REST Inventar via `scripts/_readonly-partner-audit-count.mjs` + `scripts/_readonly-partner-logo-http.mjs`.

## Kennzahlen

| Metrik | Wert |
|---|---:|
| Vorhandene Partner (`partners`) | **14** |
| Geprüfte Partnerlogos (HTTP) | **14** |
| Logos HTTP 200 | **13** |
| Logos defekt / blockiert | **1** (JAKO → HTTP 403, externe URL, nicht `partner-logos`) |
| Turnierzuordnungen (`tournament_partners` Zeilen) | **109** |
| davon Hauptsponsor (`role=main`) | **13** |
| davon Partner (`role=partner`) | **96** |
| Turniere mit ≥1 Zuordnung | **24** |
| Visibility-Flags `show_live/public/pdf/poster` | vorhanden (alle boolean) |

## Prüfbereiche (PASS / FAIL / OPEN / BLOCKED)

| Bereich | Status | Nachweis |
|---|---|---|
| Admin Partnerverwaltung (CRUD, Logo-Upload, Preview, Aktiv/Inaktiv, Sortierung, Website) | **PASS** | `/admin/partner` · `partners.view` / `partners.manage` · `PartnerAdminForm` / `PartnerLogoEditor` · Static `partner-management-checks` |
| Turnierzuordnung (einzeln/mehrere, main vs partner, Reihenfolge, Surface-Flags, Reload) | **PASS** | `TournamentPartnerAssignmentCard` · RPC `set_tournament_sponsor_assignments` · `requireTournamentsManage` |
| Rollen / RLS | **PASS** | Migrationen `…partners_management_v1` / `…tournament_partners_phase2a` · Anon nur SELECT; Mutationen authenticated + RBAC |
| Startseite Partner-Preview | **PASS** | `InfoSection` · `listPublicActivePartners` · max 3 |
| `/partner` | **PASS** | `listPublicActivePartners` · `PartnerLogoGrid` size=page |
| Turnierübersicht | **OPEN** | Keine Partnerlogos in der Listenansicht vorgesehen (by design) |
| Turnierdetail | **PASS** | `listTournamentSponsorsForSurface(…, "public")` · `TournamentPartnersSection` |
| Öffentliche Live-Ansicht | **PASS** | Surface `live` · `MainSponsor` / `PartnerStrip` · object-contain |
| Spielplan (Live-Panel) | **PASS** | Partner nicht im Match-Grid; Sponsoren im Live-Header/Section |
| Tabellen / KO | **OPEN** | Keine Partnerzeile in Tabellen/KO-Views vorgesehen |
| Footer | **OPEN** | Globaler Site-Footer ohne Partnerleiste vorgesehen |
| PDF-Spielpläne | **PASS** | Surface `pdf` · `SchedulePdfDocument` main+partners · contain · `planPdfPagination` |
| Storage `partner-logos` Leserecht | **PASS** (Public-URLs) / **BLOCKED** (Bucket-Listing) | Anon kann öffentliche Logo-URLs lesen; Storage-Listing nur Service-Role → nicht ausgeführt |
| Bildoptimierung / Caching | **PASS** | `next/image` + `unoptimized` für externe Sponsoren-URLs; `object-contain` |
| Admin ↔ Public ↔ PDF Konsistenz | **PASS** | gemeinsamer Helper `listTournamentSponsorsForSurface` + Surface-Flags |
| PDF-Regression 14/14 | **PASS** | `PDF-ABNAHMEMATRIX.md` synthetische Matrix unverändert **14/14 PASS** |
| Light / Dark | **PASS** | `TournamentSponsorSection` tone light/dark; Logos auf weißem Untergrund |
| Responsiv Desktop / Tablet / Smartphone | **PASS** (Bestand) | Screenshots siehe unten; Live-Header compact max ~380×125 |

## Gefundene / behobene Darstellungsfehler

| Finding | Aktion |
|---|---|
| Static Check `tournament-partners-public-checks` erwartete Legacy-API `listPublicActivePartnersForTournament` + `partners={…}` | **Behoben** – Checks auf aktuelle Surface-API (`listTournamentSponsorsForSurface` + `sponsors={…}` + `TournamentSponsorSection`) aktualisiert |
| Hardcodierte Sponsor-Namen in Live/PDF | **PASS** – keine Hardcodes (`release-7-1-1-checks`) |
| Doppelte Logos / Verzerrung (CSS) | **PASS** – `object-contain`, feste Kachelhöhen, keine Stretch-Regeln |
| Unnötige Leerflächen bei 0 Partnern | **PASS** – Sections returnen `null` |

## Verbleibende Datenprobleme (nicht mutiert)

1. **JAKO-Logo HTTP 403** – externe Hotlink-/CDN-URL, nicht im Bucket `partner-logos`. Logo-Austausch bewusst unterlassen (Owner-Freigabe nötig).
2. **Kreissparkasse Logo visuell leer auf `/partner`** – URL liefert HTTP 200 `image/jpeg`, erscheint aber auf weißem Card-Hintergrund praktisch unsichtbar. Kein Logo-Austausch ohne Freigabe.
3. **0/14 Logos im managed Bucket `partner-logos`** – alle produktiven Logos liegen auf externen HTTP(S)-URLs. Storage-Bucket bleibt für Admin-Uploads bereit; Migration der Alt-URLs = Owner-Entscheidung.
4. **LMN Stuckateure / Martin Zimmermann Fenster** – aktiv, Logo OK, aber ohne `website_url` (darstellerisch Name/Logo ohne Link).
5. Storage-Objektliste: **BLOCKED** ohne Service-Role in diesem Audit-Lauf.

## Screenshots (Desktop / Tablet / Smartphone)

Aktueller Audit-Lauf (`/partner` Produktion, lesend):

- Desktop 1280: `Release-7-1-1-Hotfix/artifacts/partner-audit/partner-desktop-1280.png`
- Tablet 768: `Release-7-1-1-Hotfix/artifacts/partner-audit/partner-tablet-768.png`
- Mobile 390: `Release-7-1-1-Hotfix/artifacts/partner-audit/partner-mobile-390.png`

Referenz (frühere Abnahme):

- `Release-7-1/artifacts/screens/sponsor-{desktop,tablet-768,mobile-390}.png`
- Compact Live: `Release-7-0.2/screens/r702-sponsors-compact-{desktop,tablet,mobile}.png`

Hinweis Screenshot: Kreissparkasse-Logo wirkt in der Kachel weiß/leer (HTTP 200 JPEG) – vermutlich helles Motiv auf weißem Card-Hintergrund (**OPEN**, kein Logo-Austausch ohne Freigabe).

## PDF-Regression 14/14

Referenz: `Release-7-1-1-Hotfix/PDF-ABNAHMEMATRIX.md`  
Synthetische Chromium-Matrix **PASS (14/14)** – Partnerblöcke über `pdf-partners-row` / `planPdfPagination`; keine zusätzlichen Seiten allein durch Partnerumbrüche in der freigegebenen Matrix.

## Integrationen

- Scope-Matrix: Partner-/Sponsoren-Audit + P0 Prognosezeiten ergänzt.
- Production-Preflight: gleicher Stand, keine Migration, kein Merge/Deploy.

## Freigabegrenzen (unverändert)

Kein Merge · kein Produktionsdeployment · keine weiteren produktiven Migrationen · keine Partner-/Logo-/Zuordnungs-Mutationen ohne Owner-Freigabe.
