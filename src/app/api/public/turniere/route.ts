import "server-only";

import { NextResponse } from "next/server";
import { listPublicTournaments } from "@/lib/db/tournament-queries";
import type { PublicTournament } from "@/types/tournament";

/**
 * Öffentlicher, read-only JSON-Feed der veröffentlichten Turniere.
 *
 * Wird z. B. von der VfL-Kirchheim-Vereinsseite konsumiert, um die Turniere
 * live anzuzeigen und per Klick auf die Hub-Detailseite (/turniere/<slug>) zu
 * verlinken. Gibt ausschließlich die ohnehin öffentlich sichtbaren Felder aus –
 * keine Bewerbungs-, Nutzer- oder Admin-Daten. Nutzt dieselbe Datenquelle wie
 * die öffentliche /turniere-Seite (listPublicTournaments).
 */

export const dynamic = "force-dynamic";

function publicStatusLabel(t: PublicTournament): string {
  if (t.status === "completed") return "Turnier beendet";
  if (t.isFull) return "Ausgebucht";
  return t.applicationsOpen ? "Bewerbung offen" : "Bewerbung geschlossen";
}

export async function GET() {
  const tournaments = await listPublicTournaments();

  const payload = tournaments.map((t) => ({
    slug: t.slug,
    name: t.name,
    ageGroup: t.ageGroup,
    date: t.date,
    location: t.location,
    image: t.image || null,
    status: publicStatusLabel(t),
    maxTeams: t.maxTeams,
    entryFee: t.entryFee ?? null,
  }));

  return NextResponse.json(payload, {
    headers: {
      // Kurzes Edge-Caching; der Konsument frischt zusätzlich per ISR auf.
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      // Read-only, rein öffentliche Daten – auch Browser-Fetches erlaubt.
      "Access-Control-Allow-Origin": "*",
    },
  });
}
