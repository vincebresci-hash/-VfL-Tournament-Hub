import type { Metadata } from "next";
import { resolveHelperContext } from "@/lib/db/helper-field-queries";
import { createClient } from "@/lib/supabase/server";
import { getPublicTournamentStage } from "@/lib/db/schedule-queries";
import { buildGroupSummaries, rosterTeamMap } from "@/lib/live/live-standings";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import { tournamentScoringEnabled } from "@/lib/schedule/tournament-navigation";
import { buildLiveQualificationModel, liveRowQualification } from "@/lib/live/live-qualification";
import { isChampionsLeaguePhaseComplete } from "@/lib/tournaments/champions-league-public";
import { helperFieldPath } from "@/lib/control/helper-tokens";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Helfer · Tabelle",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function HelperTablePage() {
  const resolved = await resolveHelperContext();
  if (!resolved.ok) return <main className="p-5">Helfer-Zugang ungültig oder nicht verfügbar. Bitte den gültigen QR-Code öffnen.</main>;
  const { context } = resolved;
  const supabase = await createClient();
  const { data: tournament, error } = await supabase.from("tournaments")
    .select("id, slug, name, age_group, play_format, competition_format")
    .eq("id", context.tournamentId).maybeSingle();
  const back = helperFieldPath(context.fieldId);
  if (error || !tournament) return <main className="p-5"><a href={back}>Zur Feldsteuerung</a><p>Turnier nicht verfügbar.</p></main>;
  const [stage, config] = await Promise.all([
    getPublicTournamentStage(tournament.slug, context.tournamentId),
    readStoredLeagueScheduleConfig(context.tournamentId, supabase),
  ]);
  const format = config.status === "ok" ? config.competitionFormat : null;
  const scoring = config.status !== "error" && tournamentScoringEnabled({ competitionFormat: format, ageGroup: tournament.age_group, playFormat: tournament.play_format });
  const groups = stage.ready && scoring ? buildGroupSummaries(stage, rosterTeamMap(stage.roster)) : [];
  const leagueMatches = stage.matches.filter((match) => match.phase === "group");
  const standingsPlayed = groups.flatMap((group) => group.standings);
  const cl = config.status === "ok" && config.competitionFormat === "champions-league";
  const cutoff = cl ? config.knockoutCutoff ?? 0 : 0;
  const phaseComplete = cl && config.leagueMatchesPerTeam != null && isChampionsLeaguePhaseComplete({
    matches: leagueMatches, standings: standingsPlayed, matchesPerTeam: config.leagueMatchesPerTeam,
  });
  const qualification = buildLiveQualificationModel({ mode: cl ? "champions-league" : "none", cutoff, standingsPlayed, phaseComplete });
  return (
    <main className="min-h-screen bg-helper-page-bg p-3 text-helper-ink sm:p-6">
      <div className="mx-auto max-w-3xl space-y-4">
        <a href={back} className="inline-block border border-helper-line bg-helper-card px-4 py-3 font-semibold">← Feldsteuerung</a>
        <h1 className="font-display text-2xl font-bold text-helper-heading">{tournament.name} · Tabelle</h1>
        <p className="text-sm">Nur offiziell beendete Spiele zählen. Stand: {new Date().toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin" })} Uhr.</p>
        <a href="/helper/tabelle" className="inline-block border border-helper-line bg-helper-card px-4 py-3 font-semibold">Tabelle aktualisieren</a>
        {!stage.ready ? <p>Tabelle momentan nicht verfügbar.</p> : !scoring ? <p>Dieses Turnier wird ohne Wertung gespielt.</p> : !groups.length ? <p>Noch keine Tabelle vorhanden.</p> : null}
        {qualification.legend ? <p className="text-sm">{qualification.legend}</p> : null}
        {groups.map((group) => (
          <section key={group.id} className="rounded-xl border border-helper-line bg-helper-card p-3">
            <h2 className="font-bold">{cl ? "Ligaphase" : group.name}</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <thead><tr>{["Pl", "Team", "Sp", "Tore", "TD", "Pkt"].map((head) => <th key={head} className="p-1">{head}</th>)}</tr></thead>
                <tbody>{group.standings.map((row) => {
                  const mark = liveRowQualification({ rank: row.rank, model: qualification });
                  return <tr key={row.team.id} className="border-t border-helper-line">
                    <td className="p-1 font-bold">{row.rank}</td>
                    <td className="p-1 break-words">{row.team.label}
                      {mark === "qualified" || mark === "provisional" ? <span className="block text-[10px] font-semibold text-helper-accent">{mark === "qualified" ? "Qualifiziert" : "Vorläufig"}</span> : null}
                      <details className="text-[10px]"><summary>S/U/N</summary>{row.won}/{row.drawn}/{row.lost}</details>
                    </td>
                    <td className="p-1">{row.played}</td><td className="p-1 whitespace-nowrap">{row.goalsFor}:{row.goalsAgainst}</td><td className="p-1">{row.goalDiff > 0 ? "+" : ""}{row.goalDiff}</td><td className="p-1 font-bold">{row.points}</td>
                  </tr>;
                })}</tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
