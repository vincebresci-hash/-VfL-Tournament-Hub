export function PublicLiveAvailability({ generatedAt, href }: { generatedAt?: string; href: string }) {
  if (!generatedAt) return (
    <main id="inhalt" className="mx-auto max-w-xl px-5 py-12">
      <h1 className="font-display text-2xl font-bold text-ink">Live-Anzeige momentan nicht verfügbar</h1>
      <p className="mt-3 text-muted">Die Turnierdaten werden gerade wiederhergestellt. Bitte warte kurz und lade die Seite erneut. Die Turnierleitung führt die offiziellen Ergebnisse.</p>
      {/* Full navigation works even if RSC refresh is temporarily throttled. */}
      <a className="mt-5 inline-block bg-navy px-4 py-3 font-semibold text-white" href={href}>Erneut versuchen</a>
    </main>
  );
  return <p data-public-live-generated-at={generatedAt} className="mx-auto max-w-7xl px-4 pt-3 text-xs text-muted">Datenstand: {new Date(generatedAt).toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin" })} Uhr · Zuschaueranzeige wird zum Schutz des Turnierbetriebs verzögert aktualisiert.</p>;
}