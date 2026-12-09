# JAKO Logo-URL – Änderungsvorschlag (Owner-Freigabe nötig)

Stand: 2026-12-09 · **Keine produktive DB-/Storage-Änderung in diesem Hotfix.**

## Partner

| Feld | Wert |
|---|---|
| Partner-ID | `7777408e-38d4-48e0-a3af-beab03dfdc5a` |
| Name | JAKO |
| Website | `https://www.jako.com/de-de/` |

## Aktuell gespeichert (`partners.logo_url`)

```
https://www.new-gen.shop/media/codazon_cache/brand/400x400/codazon/brand/jako.png
```

## Ursache HTTP 403

- Host `www.new-gen.shop` antwortet mit **Cloudflare Challenge / 403** für Server-Fetch, PDF-Renderer und viele nicht-Browser-Clients (`cf-mitigated: challenge`).
- Browser können die Datei manchmal laden (Cookie/Challenge), daher wirkt der Fehler intermittierend.
- Die URL liegt **nicht** im Bucket `partner-logos`.

## Vorgeschlagene Ersatz-URL (offizielle Markenquelle)

```
https://cdn.jako.com/userdata/images/Basics/logo-blue.svg
```

| Prüfung | Ergebnis |
|---|---|
| HTTP | **200** `image/svg+xml` |
| Quelle | Offizielles JAKO-Frontend (`cdn.jako.com`, Header-Logo auf jako.com) |
| Lizenz | Bestehende Partnerbeziehung; kein fremdes/KI-Ersatzbild |
| Alternativen verworfen | Favicons (zu klein) · Hotlink von Drittanbieter-Shops |

## Empfohlene Admin-Aktion (nach Freigabe)

1. Admin → Partner → JAKO → Logo-URL setzen auf die CDN-URL oben.
2. Speichern (nur `partners.logo_url`; Zuordnungen unverändert).
3. Optional später: Upload derselben Datei in `partner-logos` und URL auf Storage umstellen.

## Hotfix-Verhalten bis zur Freigabe

Code-Display-Remap in `resolvePartnerLogoDisplayUrl` mappt die defekte `new-gen.shop`-URL **nur zur Anzeige** auf die offizielle CDN-URL.  
`partners.logo_url` in der DB bleibt unverändert, bis der Owner den Vorschlag freigibt.
