# Partner- & Sponsoren-Regression (Release 7.1.1 Hotfix)

Stand: 2026-12-09 · Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes` · PR #151  
**Datenpolitik:** keine Partner gelöscht, keine produktiven `logo_url`-Writes, keine Storage-Bucket-Änderungen, keine Zuordnungs-Mutationen. Schreibende Tests nur mit isolierten Fixtures.  
**U14-Hotfix:** Partnerlogo-Remaps (JAKO CDN / KSK Same-Origin + Well) unverändert erhalten; Inventar 14 / 14 / 109 nicht mutiert.

Shared DB (lesen): `ogopebvpojuvheimzged` · Anon-REST Inventar via `scripts/_readonly-partner-audit-count.mjs` + `scripts/_readonly-partner-logo-http.mjs`.

## Kennzahlen

| Metrik | Wert |
|---|---:|
| Vorhandene Partner (`partners`) | **14** |
| Geprüfte Partnerlogos (HTTP / Display) | **14** |
| Turnierzuordnungen (`tournament_partners` Zeilen) | **109** |
| davon Hauptsponsor (`role=main`) | **13** |
| davon Partner (`role=partner`) | **96** |
| Turniere mit ≥1 Zuordnung | **24** |
| Visibility-Flags `show_live/public/pdf/poster` | vorhanden (alle boolean) |

## Logo-Korrekturen dieses Stands (Code, keine DB-Mutation)

### JAKO

| | |
|---|---|
| Gespeicherte URL | `https://www.new-gen.shop/.../jako.png` |
| Diagnose | Cloudflare **HTTP 403** für Server/PDF; Browser intermittierend OK |
| Code-Fix | Display-Remap → `https://cdn.jako.com/userdata/images/Basics/logo-blue.svg` |
| DB | **unverändert** – dauerhafte URL nur nach Owner-Freigabe (`JAKO-LOGO-URL-VORSCHLAG.md`) |

### Kreissparkasse Esslingen-Nürtingen

| | |
|---|---|
| Gespeicherte URL | `https://i.postimg.cc/7Ly0k210/kreissparkasse-LOGO-1024x384.jpg` |
| Bildinhalt | **Rot auf Weiß** (nicht weiß-auf-weiß); ~8,8 % rote Pixel, Rest Papierweiß |
| Früherer Audit-Fehler | Screenshot/Capture vor `img` decode (`naturalWidth=0`) → wirkte „leer“ |
| Code-Fix | Same-Origin-Spiegel `public/partners/kreissparkasse-esslingen-nuertingen.jpg` (identisches Original) + Display-Remap |
| UI | Komponenten-lokaler Logo-Well (`partnerLogoWellClassName`, soft plate für Sparkasse) – **kein** globales CSS, **kein** PDF-Layout-Umbau |
| DB / Storage-Bucket | **unverändert** |

## Prüfbereiche (PASS / FAIL / OPEN / BLOCKED)

| Bereich | Status | Nachweis |
|---|---|---|
| Admin Partnerverwaltung | **PASS** | CRUD / Upload / Preview / Aktiv / Sortierung / Website; Admin zeigt gespeicherte URL (`toPartner`) |
| Turnierzuordnung | **PASS** | 109 Zeilen unverändert; RPC + RBAC |
| Rollen / RLS | **PASS** | Anon SELECT; Mutationen authenticated + RBAC |
| Startseite Partner-Preview | **PASS** | `listPublicActivePartners` + Remap |
| `/partner` | **PASS** | Logo-Well + Remap; Vorher/Nachher-Screenshots |
| Turnierübersicht | **OPEN** | Keine Partnerlogos in Listenansicht (by design) |
| Turnierdetail | **PASS** | Surface `public` · `TournamentPartnersSection` |
| Live-Ansicht | **PASS** | Surface `live` · scoped Well in `TournamentSponsorSection` |
| Spielplan / Tabellen / KO / Footer | **OPEN** | Partner dort nicht vorgesehen |
| PDF-Spielpläne | **PASS** | Surface `pdf` · Remap greift über `toPublicPartner`; Layout unverändert · Matrix **14/14** |
| Storage `partner-logos` | **PASS** (Public-URLs) / **BLOCKED** (Listing) | Anon liest Public-URLs; Listing nur Service-Role |
| Admin ↔ Public ↔ PDF Konsistenz | **PASS** | gemeinsamer Remap in `toPublicPartner` |
| Light / Dark | **PASS** | Logos auf hellen Wells; Live tone light/dark |
| Responsiv D/T/M | **PASS** | Screenshots unten |

## Gefundene / behobene Darstellungsfehler

| Finding | Aktion |
|---|---|
| JAKO 403 / PDF-unsicher | **Behoben (Display)** – Remap auf offizielles CDN; DB-Vorschlag separat |
| KSK „unsichtbar“ | **Behoben** – Ursache Load-Race + externes Hosting; Same-Origin-Spiegel + Soft-Well |
| Static Checks Surface-API | **Behoben** (früherer Stand) |
| Doppelte Logos / Verzerrung | **PASS** – `object-contain` |

## Verbleibende Datenprobleme (transparent)

1. **JAKO `partners.logo_url`** zeigt weiter auf `new-gen.shop` – dauerhafte Korrektur nur mit Owner-Freigabe (`JAKO-LOGO-URL-VORSCHLAG.md`).
2. **0/14 Logos im managed Bucket `partner-logos`** – alle produktiven URLs extern; Migration = Owner-Entscheidung.
3. **LMN Stuckateure / Martin Zimmermann Fenster** – aktiv, Logo OK, ohne `website_url`.
4. Storage-Objektliste: **BLOCKED** ohne Service-Role.

## Screenshots

### Vorher (Audit-Capture, KSK leer bis Decode / JAKO flaky)

- Desktop: `artifacts/partner-audit/partner-desktop-1280.png`
- Tablet: `artifacts/partner-audit/partner-tablet-768.png`
- Mobile: `artifacts/partner-audit/partner-mobile-390.png`

### Nachher (Hotfix Logo-Well + Remap)

- Desktop: `artifacts/partner-audit/after-partner-desktop-1280.png`
- Tablet: `artifacts/partner-audit/after-partner-tablet-768.png`
- Mobile: `artifacts/partner-audit/after-partner-mobile-390.png`
- Logo-Inspektion KSK: `artifacts/partner-audit/logo-inspect/ksk.jpg` (rot auf weiß)

## PDF-Regression 14/14

Referenz: `PDF-ABNAHMEMATRIX.md` · synthetische Matrix **PASS (14/14)** – Layout unverändert; Partner-URLs über Display-Remap.

## Integrationen

- Scope-Matrix / Production-Preflight / STATUS aktualisiert.
- Freigabegrenzen unverändert: kein Merge · kein Prod-Deploy · keine Migration · keine produktiven Storage-/DB-Logo-Writes.
