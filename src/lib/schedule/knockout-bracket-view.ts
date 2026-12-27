import { displayPenaltyScore } from "@/lib/control/live-score-display";
/**
 * CL Release 6.2 §C/§D/§F/§I — the single, UI-independent knockout bracket model.
 *
 * ONE calculation shared by the admin cockpit, the public tournament page, the
 * live view and the PDF (and, later, the live tournament center, team views and
 * the TV mode — see ROADMAP.md). It is a pure projection of the stored knockout
 * matches: no React, no database, no presentation decisions.
 *
 * Every slot is labelled from authoritative stored data in this precedence:
 *   1. the real qualified team (only when participants may be revealed),
 *   2. the stored first-round seed  → "Platz n",
 *   3. the winner/loser link of a prior match → "Sieger VF 1" / "Verlierer HF 2",
 *   4. otherwise "steht noch nicht fest".
 *
 * This lets a saved end round be shown in full, with correct placeholders, kick
 * off times and fields, before the league phase is finished — and the real teams
 * appear automatically once they qualify. Stable match and participant ids are
 * carried through unchanged (needed later for permanent live links and QR codes).
 */

import {
  computeKnockoutPlacements,
  knockoutRoundLabel,
  resolveKnockoutOutcome,
} from "@/lib/schedule/knockout";
import type {
  DecidedBy,
  KnockoutRound,
  KnockoutSlot,
  MatchStatus,
  TournamentMatchRecord,
} from "@/types/schedule";

const ROUND_ABBREV: Partial<Record<KnockoutRound, string>> = {
  "round-of-16": "AF",
  quarterfinal: "VF",
  semifinal: "HF",
  final: "Finale",
  "third-place": "Spiel um Platz 3",
};

function roundAbbrev(round: KnockoutRound): string {
  return ROUND_ABBREV[round] ?? knockoutRoundLabel[round];
}

/** Display order: the final is the climax; third place sits beside it; placement
 * games follow. (Scheduling order is handled separately in KNOCKOUT_SCHEDULE_WAVES.) */
const DISPLAY_ROUND_ORDER: KnockoutRound[] = [
  "round-of-16",
  "quarterfinal",
  "semifinal",
  "final",
  "third-place",
  "placement-5",
  "placement-7",
];

export type BracketSlotKind = "team" | "seed" | "winner-of" | "loser-of" | "open";

export type BracketSlot = {
  kind: BracketSlotKind;
  label: string;
  participantId: string | null;
  logoUrl: string | null;
  clubName: string | null;
};

export type BracketMatch = {
  id: string;
  round: KnockoutRound;
  roundLabel: string;
  /** 1-based index of the match within its round (for "VF 1", "HF 2"). */
  indexInRound: number;
  sortOrder: number;
  kickoff: string | null;
  fieldId: string | null;
  fieldName: string | null;
  home: BracketSlot;
  away: BracketSlot;
  homeScore: number | null;
  awayScore: number | null;
  status: MatchStatus;
  decidedBy: DecidedBy | null;
  homePenalties: number | null;
  awayPenalties: number | null;
  liveHomeScore?: number | null;
  liveAwayScore?: number | null;
  penaltyScoreText?: string | null;
  winnerParticipantId: string | null;
  nextMatchId: string | null;
  nextMatchSlot: KnockoutSlot | null;
  loserNextMatchId: string | null;
  loserNextMatchSlot: KnockoutSlot | null;
  homeSeed: number | null;
  awaySeed: number | null;
};

export type BracketRound = {
  round: KnockoutRound;
  label: string;
  matches: BracketMatch[];
};

export type BracketPlacement = {
  place: number;
  participantId: string;
};

export type KnockoutBracketView = {
  rounds: BracketRound[];
  placements: BracketPlacement[];
};

export type ResolvedTeam = {
  label: string;
  logoUrl: string | null;
  clubName: string | null;
};

export type BuildKnockoutBracketViewInput = {
  matches: readonly TournamentMatchRecord[];
  /** Resolve a participant id to its display team, or null when unknown. */
  resolveTeam: (participantId: string) => ResolvedTeam | null;
  /** Resolve a field id to its name, or null. */
  fieldName?: (fieldId: string) => string | null;
  /**
   * Whether the real qualified participants may be shown. Defaults to true.
   * When false (e.g. a Champions League table that is not yet consistent), the
   * slots fall back to seed/feeder placeholders instead of leaking names.
   */
  revealParticipants?: boolean;
};

function participantId(
  applicationId: string | null,
  externalTeamId?: string | null,
): string | null {
  return applicationId ?? externalTeamId ?? null;
}

export function buildKnockoutBracketView(
  input: BuildKnockoutBracketViewInput,
): KnockoutBracketView {
  const reveal = input.revealParticipants ?? true;
  const knockout = input.matches.filter((match) => match.phase === "knockout");

  // 1-based index within each round, by stored sort order.
  const indexById = new Map<string, number>();
  const seenPerRound = new Map<KnockoutRound, number>();
  for (const match of [...knockout].sort((a, b) => a.sortOrder - b.sortOrder)) {
    if (!match.round) continue;
    const next = (seenPerRound.get(match.round) ?? 0) + 1;
    seenPerRound.set(match.round, next);
    indexById.set(match.id, next);
  }

  const feederLabel = (targetMatchId: string, slot: KnockoutSlot): BracketSlot | null => {
    for (const candidate of knockout) {
      if (!candidate.round) continue;
      const index = indexById.get(candidate.id) ?? 0;
      if (candidate.nextMatchId === targetMatchId && candidate.nextMatchSlot === slot) {
        return {
          kind: "winner-of",
          label: `Sieger ${roundAbbrev(candidate.round)} ${index}`,
          participantId: null,
          logoUrl: null,
          clubName: null,
        };
      }
      if (
        candidate.loserNextMatchId === targetMatchId &&
        candidate.loserNextMatchSlot === slot
      ) {
        return {
          kind: "loser-of",
          label: `Verlierer ${roundAbbrev(candidate.round)} ${index}`,
          participantId: null,
          logoUrl: null,
          clubName: null,
        };
      }
    }
    return null;
  };

  const slotFor = (match: TournamentMatchRecord, slot: KnockoutSlot): BracketSlot => {
    const pid =
      slot === "home"
        ? participantId(match.homeApplicationId, match.homeExternalTeamId)
        : participantId(match.awayApplicationId, match.awayExternalTeamId);
    const seed = slot === "home" ? match.homeSeed ?? null : match.awaySeed ?? null;

    if (reveal && pid) {
      const team = input.resolveTeam(pid);
      if (team) {
        return {
          kind: "team",
          label: team.label,
          participantId: pid,
          logoUrl: team.logoUrl,
          clubName: team.clubName,
        };
      }
    }
    if (seed != null) {
      return { kind: "seed", label: `Platz ${seed}`, participantId: null, logoUrl: null, clubName: null };
    }
    const feeder = feederLabel(match.id, slot);
    if (feeder) {
      return feeder;
    }
    return {
      kind: "open",
      label: "steht noch nicht fest",
      participantId: null,
      logoUrl: null,
      clubName: null,
    };
  };

  const toMatch = (match: TournamentMatchRecord): BracketMatch => {
    const round = match.round as KnockoutRound;
    const outcome = resolveKnockoutOutcome(match);
    return {
      id: match.id,
      round,
      roundLabel: knockoutRoundLabel[round],
      indexInRound: indexById.get(match.id) ?? 0,
      sortOrder: match.sortOrder,
      kickoff: match.scheduledAt,
      fieldId: match.fieldId,
      fieldName: match.fieldId ? (input.fieldName?.(match.fieldId) ?? null) : null,
      home: slotFor(match, "home"),
      away: slotFor(match, "away"),
      // When participants may not be revealed yet (e.g. a Champions League table
      // that is not consistent), results are withheld too so nothing leaks.
      homeScore: reveal ? match.homeScore : null,
      awayScore: reveal ? match.awayScore : null,
      status: reveal ? match.status : "scheduled",
      decidedBy: reveal ? match.decidedBy : null,
      homePenalties: reveal ? match.homePenalties : null,
      awayPenalties: reveal ? match.awayPenalties : null,
      liveHomeScore: reveal && match.status === "live" ? match.liveHomeScore ?? null : null,
      liveAwayScore: reveal && match.status === "live" ? match.liveAwayScore ?? null : null,
      penaltyScoreText: reveal ? displayPenaltyScore(match) : null,
      winnerParticipantId: reveal ? outcome.winnerId : null,
      nextMatchId: match.nextMatchId,
      nextMatchSlot: match.nextMatchSlot,
      loserNextMatchId: match.loserNextMatchId,
      loserNextMatchSlot: match.loserNextMatchSlot,
      homeSeed: match.homeSeed ?? null,
      awaySeed: match.awaySeed ?? null,
    };
  };

  const rounds: BracketRound[] = DISPLAY_ROUND_ORDER.flatMap((round) => {
    const roundMatches = knockout
      .filter((match) => match.round === round)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    if (roundMatches.length === 0) {
      return [];
    }
    return [
      {
        round,
        label: knockoutRoundLabel[round],
        matches: roundMatches.map(toMatch),
      },
    ];
  });

  const placements: BracketPlacement[] = reveal
    ? computeKnockoutPlacements(knockout).map((row) => ({
        place: row.place,
        participantId: row.applicationId,
      }))
    : [];

  return { rounds, placements };
}

/**
 * Release 7.1J — preferred LIST round order: Platz 3 before Finale when kick-offs
 * are equal/missing. Graphical bracket still uses DISPLAY_ROUND_ORDER.
 */
const LIST_ROUND_RANK: Partial<Record<KnockoutRound, number>> = {
  "round-of-16": 10,
  quarterfinal: 20,
  semifinal: 30,
  "third-place": 40,
  final: 50,
  "placement-5": 60,
  "placement-7": 70,
};

/**
 * CL Release 6.2 P1 — chronological ordering for LIST views (schedule and
 * results). Rounds and the matches inside them are ordered by the stored kick
 * off time (then sort order), so a placement game that is played before the
 * final appears before it and the final is listed last. The graphical bracket
 * keeps its structural display order (final as the climax) instead.
 *
 * Release 7.1J: when kick-offs are equal or missing, Platz 3 is listed before
 * the Finale.
 */
export function chronologicalBracketRounds(rounds: readonly BracketRound[]): BracketRound[] {
  const minKickoff = (round: BracketRound) =>
    round.matches.reduce<string>(
      (earliest, match) =>
        match.kickoff && match.kickoff < earliest ? match.kickoff : earliest,
      "~",
    );
  return [...rounds]
    .map((round) => ({
      ...round,
      matches: [...round.matches].sort(
        (a, b) => (a.kickoff ?? "~").localeCompare(b.kickoff ?? "~") || a.sortOrder - b.sortOrder,
      ),
    }))
    .sort((a, b) => {
      const kick = minKickoff(a).localeCompare(minKickoff(b));
      if (kick !== 0) return kick;
      return (LIST_ROUND_RANK[a.round] ?? 99) - (LIST_ROUND_RANK[b.round] ?? 99);
    });
}
