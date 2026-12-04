# Release 7.0 – Implementierungsplan

1. Additive Migration für Live-Freigabe und Partner-Metadaten inklusive RLS/RPC/Constraints erstellen und in PG17-Vertragstests absichern.
2. TypeScript-Typen, Mapper, Queries und Server Actions auf das erweiterte Modell umstellen; Abwärtskompatibilität bei noch nicht migrierten Umgebungen erhalten.
3. Gemeinsame Sponsor-Komponenten und Admin-Zuordnung mit Hauptsponsor, Reihenfolge, Sichtbarkeiten und Vorschau umsetzen.
4. Dauerhafte Live-ID-Route mit modusabhängigen Bereichen, Sponsorhierarchie, Favoriten und Teamfilter aufbauen.
5. Gefilterte Realtime-Aktualisierung, Reconnect-/Polling-Fallback, Zeitstempel und manuellen Refresh implementieren.
6. QR-Aktionen, PNG/SVG und A4/A3-Poster ergänzen; stabile Produktions-URL und Publish-Gate testen.
7. Bestehendes Spielplan-PDF um Hauptsponsor, QR und Partnerfuß erweitern, ohne Layoutregression.
8. Unit-/Vertragstests, TypeScript, ESLint, Build und vorhandene Suiten ausführen; Browser-E2E in der isolierten PG17-CI ergänzen.
9. Echte Screenshots/PDFs/QR-Decode-Artefakte erzeugen und `ABNAHME.md` ausschließlich mit tatsächlich ausgeführten Nachweisen finalisieren.
