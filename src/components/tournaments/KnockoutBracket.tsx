import { formatBerlinClock } from "@/lib/schedule/datetime";
import type { BracketMatch, BracketRound } from "@/lib/schedule/knockout-bracket-view";
import type { KnockoutRound } from "@/types/schedule";
import { cn } from "@/lib/cn";

/**
 * CL Release 6.2 P1 — a real graphical knockout bracket (not a list of cards),
 * analogous to the accepted PDF design: horizontal round columns on desktop with
 * connector lines between a match and its successor, the final highlighted in the
 * VfL design, placement games shown separately, and winners emphasised. It is a
 * pure projection of the shared buildKnockoutBracketView model, so it is reusable
 * for the admin cockpit, the public page and (later) the live centre / TV mode.
 * On narrow screens it scrolls horizontally; the parent offers a list fallback.
 */

const MAIN_ROUNDS: KnockoutRound[] = ["round-of-16", "quarterfinal", "semifinal", "final"];
const PLACEMENT_ROUNDS: KnockoutRound[] = ["third-place", "placement-5", "placement-7"];
const ROUND_SHORT: Partial<Record<KnockoutRound, string>> = {
  "round-of-16": "AF",
  quarterfinal: "VF",
  semifinal: "HF",
  final: "Finale",
  "third-place": "P3",
  "placement-5": "P5",
  "placement-7": "P7",
};

const STATUS_LABEL: Record<string, string> = {
  scheduled: "Geplant",
  live: "Live",
  completed: "Beendet",
  cancelled: "Abgesagt",
};

function BracketCard({
  match,
  number,
  showStatus,
}: {
  match: BracketMatch;
  number?: number;
  showStatus?: boolean;
}) {
  const completed =
    match.status === "completed" && match.homeScore != null && match.awayScore != null;
  const homeWins =
    match.winnerParticipantId != null && match.home.participantId === match.winnerParticipantId;
  const awayWins =
    match.winnerParticipantId != null && match.away.participantId === match.winnerParticipantId;
  const short = ROUND_SHORT[match.round] ?? match.roundLabel;
  const penalties = match.penaltyScoreText ? ` · ${match.penaltyScoreText}` : (
    completed && match.decidedBy === "penalties" && match.homePenalties != null && match.awayPenalties != null
      ? ` n.E. ${match.homePenalties}:${match.awayPenalties}`
      : "");

  const side = (slot: typeof match.home, wins: boolean, score: number | null) => (
    <div className={cn("vflko-team", wins && "vflko-win", slot.kind !== "team" && "vflko-ph")}>
      <span className="vflko-team-name">{slot.label}</span>
      <span className="vflko-team-score">{completed || match.status === "live" ? score : ""}</span>
    </div>
  );

  return (
    <article className={cn("vflko-match", match.round === "final" && "vflko-final")}>
      <p className="vflko-meta">
        <span className="vflko-num">
          {number ? `#${number} · ${short} ${match.indexInRound}` : `${short} ${match.indexInRound}`}
        </span>
        <span>
          {match.fieldName ?? "Feld"} · {formatBerlinClock(match.kickoff)}
          {penalties}
        </span>
        {showStatus && match.status ? (
          <span className={cn("vflko-status", match.status === "live" && "vflko-status-live")}>
            {STATUS_LABEL[match.status] ?? match.status}
          </span>
        ) : null}
      </p>
      {side(match.home, homeWins, match.status === "live" ? match.liveHomeScore ?? null : match.homeScore)}
      {side(match.away, awayWins, match.status === "live" ? match.liveAwayScore ?? null : match.awayScore)}
    </article>
  );
}

export function KnockoutBracket({
  rounds,
  numberById,
  showStatus = true,
  className,
}: {
  rounds: BracketRound[];
  numberById?: Map<string, number>;
  showStatus?: boolean;
  className?: string;
}) {
  const main = MAIN_ROUNDS.map((round) => rounds.find((entry) => entry.round === round)).filter(
    (entry): entry is BracketRound => Boolean(entry),
  );
  const placements = rounds.filter((entry) => PLACEMENT_ROUNDS.includes(entry.round));
  if (main.length === 0 && placements.length === 0) {
    return null;
  }
  const num = (id: string) => numberById?.get(id);

  return (
    <div className={cn("vflko-wrap", className)}>
      <style>{BRACKET_CSS}</style>
      <div className="vflko-bracket" style={{ gridTemplateColumns: `repeat(${Math.max(main.length, 1)}, minmax(15rem, 1fr))` }}>
        {main.map((entry, roundIndex) => {
          const isLast = roundIndex === main.length - 1;
          return (
            <section className="vflko-round" key={entry.round}>
              <h3 className="vflko-round-title">{entry.label}</h3>
              <div className="vflko-stack">
                {isLast ? (
                  <>
                    {entry.matches.map((match) => (
                      <BracketCard key={match.id} match={match} number={num(match.id)} showStatus={showStatus} />
                    ))}
                    {placements.map((placement) => (
                      <div className="vflko-placement" key={placement.round}>
                        <h4 className="vflko-placement-title">{placement.label}</h4>
                        {placement.matches.map((match) => (
                          <BracketCard key={match.id} match={match} number={num(match.id)} showStatus={showStatus} />
                        ))}
                      </div>
                    ))}
                  </>
                ) : (
                  Array.from({ length: Math.ceil(entry.matches.length / 2) }, (_unused, pairIndex) =>
                    entry.matches.slice(pairIndex * 2, pairIndex * 2 + 2),
                  ).map((pair) => (
                    <div className="vflko-pair" key={pair.map((match) => match.id).join("-")}>
                      {pair.map((match) => (
                        <div className="vflko-connector" key={match.id}>
                          <BracketCard match={match} number={num(match.id)} showStatus={showStatus} />
                        </div>
                      ))}
                    </div>
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

const NAVY = "#0b2a5e";
const BLUE = "#0b4aa0";
const YELLOW = "#ffcc00";
const BORDER = "#c7d3e6";

const BRACKET_CSS = `
/* width:100% + min-width:0 keeps the scrollport inside the column; min-content
   lives only on .vflko-bracket so the PAGE does not grow horizontally (U15 P0). */
.vflko-wrap { box-sizing: border-box; margin-top: 1rem; width: 100%; max-width: 100%; min-width: 0; overflow-x: auto; overscroll-behavior-x: contain; padding-bottom: 0.5rem; -webkit-overflow-scrolling: touch; }
.vflko-bracket { display: grid; gap: 28px; align-items: stretch; width: max-content; min-width: min-content; max-width: none; }
.vflko-round { display: flex; min-width: 15rem; flex-direction: column; }
.vflko-round-title { margin: 0 0 8px; color: ${NAVY}; font-size: 12px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
.vflko-stack { position: relative; display: flex; flex: 1; flex-direction: column; justify-content: space-evenly; gap: 10px; }
.vflko-pair { position: relative; display: flex; flex: 1; flex-direction: column; justify-content: space-evenly; gap: 10px; }
.vflko-pair::after { content: ""; position: absolute; z-index: 0; top: 25%; right: -14px; bottom: 25%; border-right: 2px solid ${BLUE}; }
.vflko-connector { position: relative; }
.vflko-connector::after { content: ""; position: absolute; z-index: 0; top: 50%; right: -14px; width: 14px; border-top: 2px solid ${BLUE}; }
.vflko-round:not(:first-child) .vflko-match::before { content: ""; position: absolute; top: 50%; left: -15px; width: 14px; border-top: 2px solid ${BLUE}; }
.vflko-match { position: relative; z-index: 1; border: 1px solid ${BORDER}; border-left: 4px solid ${YELLOW}; background: #fff; border-radius: 8px; padding: 8px 10px; box-shadow: 0 1px 2px rgba(11,42,94,.08); }
.vflko-final { border-color: ${BLUE}; border-left-color: ${BLUE}; background: #f4f8ff; box-shadow: 0 2px 8px rgba(11,74,160,.14); }
.vflko-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin: 0 0 6px; color: #66758d; font-size: 10px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; }
.vflko-num { color: ${BLUE}; }
.vflko-status { margin-left: auto; color: #66758d; }
.vflko-status-live { color: ${NAVY}; background: ${YELLOW}; border-radius: 999px; padding: 1px 7px; }
.vflko-team { display: flex; align-items: center; justify-content: space-between; gap: 8px; border-top: 1px solid #e5ebf4; padding: 4px 0; color: ${NAVY}; font-size: 13px; font-weight: 600; }
.vflko-team:first-of-type { border-top: 0; }
.vflko-team-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vflko-team-score { flex: none; color: ${BLUE}; font-weight: 800; }
.vflko-win .vflko-team-name { color: ${BLUE}; }
.vflko-win .vflko-team-name::after { content: " ✓"; color: #1a7f4b; }
.vflko-ph .vflko-team-name { color: #7a88a0; font-weight: 500; font-style: italic; }
.vflko-placement { margin-top: 6px; border-top: 2px solid ${YELLOW}; padding-top: 8px; }
.vflko-placement-title { margin: 0 0 6px; color: ${NAVY}; font-size: 11px; font-weight: 800; text-transform: uppercase; }
`;
