/**
 * Release 7.1.1 P0 — local-only LivePageView fixture for real `/live/[publicId]`
 * mobile overflow abnahme. Enabled only when LIVE_ABNAHME_FIXTURE=1.
 * Uses long club names from Owner screenshots (Großaspach, Heilbronn-Freiberg).
 */
import type { LivePageData } from "@/lib/db/live-queries";
import {
  LIVE_MOBILE_ABNAHME_NEXT_PUBLIC_ID,
  LIVE_MOBILE_ABNAHME_PUBLIC_ID,
} from "@/lib/live/live-abnahme-ids";
import type { LiveTeamRef } from "@/lib/live/live-standings";
import { getDisplayCapacity } from "@/lib/public-tournament";
import type { BracketMatch, BracketRound, BracketSlot } from "@/lib/schedule/knockout-bracket-view";
import type { TournamentSponsors } from "@/types/partner";
import type { PublicTournament } from "@/types/tournament";
import type { KnockoutRound, TournamentMatchRecord } from "@/types/schedule";

export { LIVE_MOBILE_ABNAHME_PUBLIC_ID, LIVE_MOBILE_ABNAHME_NEXT_PUBLIC_ID };

/** Stable for the Node process so SSR remounts do not reset remaining time. */
const FIXTURE_CLOCK_ANCHOR_MS = Date.now();

export function isLiveMobileAbnahmeFixture(publicId: string): boolean {
  const id = publicId.trim().toLowerCase();
  return (
    process.env.LIVE_ABNAHME_FIXTURE === "1" &&
    (id === LIVE_MOBILE_ABNAHME_PUBLIC_ID || id === LIVE_MOBILE_ABNAHME_NEXT_PUBLIC_ID)
  );
}

export function isLiveMobileAbnahmeNextFixture(publicId: string): boolean {
  return (
    process.env.LIVE_ABNAHME_FIXTURE === "1" &&
    publicId.trim().toLowerCase() === LIVE_MOBILE_ABNAHME_NEXT_PUBLIC_ID
  );
}

function team(id: string, label: string, clubName: string): LiveTeamRef {
  return { id, label, clubName, teamName: label, logoUrl: null };
}

const TEAMS = {
  loechgau: team("t-loechgau", "FV Löchgau", "FV Löchgau"),
  reutlingen: team("t-reutlingen", "SSV Reutlingen", "SSV Reutlingen"),
  esslingen: team("t-esslingen", "FC Esslingen", "FC Esslingen"),
  boeblingen: team("t-boeblingen", "SV Böblingen", "SV Böblingen"),
  grossaspach: team(
    "t-grossaspach",
    "SG Sonnenhof Großaspach",
    "SG Sonnenhof Großaspach",
  ),
  heilbronn: team(
    "t-heilbronn",
    "SGV Heilbronn-Freiberg",
    "SGV Heilbronn-Freiberg",
  ),
  kirchheim: team("t-kirchheim", "VfL Kirchheim/Teck", "VfL Kirchheim/Teck"),
  stuttgart: team("t-stuttgart", "Stuttgarter Kickers", "Stuttgarter Kickers"),
} as const;

function bracketSlot(label: string, participantId: string | null = null): BracketSlot {
  return {
    kind: participantId ? "team" : "open",
    label,
    participantId,
    logoUrl: null,
    clubName: participantId ? label : null,
  };
}

function bracketMatch(
  id: string,
  round: KnockoutRound,
  roundLabel: string,
  indexInRound: number,
  kickoff: string,
  home: BracketSlot,
  away: BracketSlot,
): BracketMatch {
  return {
    id,
    round,
    roundLabel,
    indexInRound,
    sortOrder: indexInRound,
    kickoff,
    fieldId: "f-1",
    fieldName: "Feld 1",
    home,
    away,
    homeScore: null,
    awayScore: null,
    status: "scheduled",
    decidedBy: null,
    homePenalties: null,
    awayPenalties: null,
    winnerParticipantId: null,
    nextMatchId: null,
    nextMatchSlot: null,
    loserNextMatchId: null,
    loserNextMatchSlot: null,
    homeSeed: null,
    awaySeed: null,
  };
}

/** Wide multi-round tree — must stay inside the column (page H-scroll = FAIL). */
function buildAbnahmeKnockoutBracket(today: string): BracketRound[] {
  const open = bracketSlot("steht noch nicht fest");
  return [
    {
      round: "quarterfinal",
      label: "Viertelfinale",
      matches: [1, 2, 3, 4].map((n) =>
        bracketMatch(
          `ko-vf-${n}`,
          "quarterfinal",
          "Viertelfinale",
          n,
          `${today}T12:${String([30, 40, 50, 55][n - 1]).padStart(2, "0")}:00+01:00`,
          open,
          open,
        ),
      ),
    },
    {
      round: "semifinal",
      label: "Halbfinale",
      matches: [1, 2].map((n) =>
        bracketMatch(
          `ko-hf-${n}`,
          "semifinal",
          "Halbfinale",
          n,
          `${today}T13:${String(20 + (n - 1) * 10).padStart(2, "0")}:00+01:00`,
          open,
          open,
        ),
      ),
    },
    {
      round: "final",
      label: "Finale",
      matches: [
        bracketMatch(
          "ko-final",
          "final",
          "Finale",
          1,
          `${today}T13:50:00+01:00`,
          open,
          open,
        ),
      ],
    },
    {
      round: "third-place",
      label: "Spiel um Platz 3",
      matches: [
        bracketMatch(
          "ko-p3",
          "third-place",
          "Spiel um Platz 3",
          1,
          `${today}T13:40:00+01:00`,
          open,
          open,
        ),
      ],
    },
  ];
}

function match(
  partial: Partial<TournamentMatchRecord> &
    Pick<
      TournamentMatchRecord,
      | "id"
      | "homeExternalTeamId"
      | "awayExternalTeamId"
      | "scheduledAt"
      | "status"
      | "sortOrder"
    >,
): TournamentMatchRecord {
  return {
    tournamentId: LIVE_MOBILE_ABNAHME_PUBLIC_ID,
    groupId: "g-liga",
    fieldId: "f-1",
    homeApplicationId: null,
    awayApplicationId: null,
    durationMinutes: 12,
    homeScore: null,
    awayScore: null,
    phase: "group",
    round: null,
    nextMatchId: null,
    nextMatchSlot: null,
    loserNextMatchId: null,
    loserNextMatchSlot: null,
    decidedBy: "regular",
    homePenalties: null,
    awayPenalties: null,
    pauseTotalSeconds: 0,
    ...partial,
  };
}

export function buildLiveMobileAbnahmeFixture(
  publicId: string = LIVE_MOBILE_ABNAHME_PUBLIC_ID,
): {
  data: LivePageData;
  sponsors: TournamentSponsors;
} {
  const today = new Date().toISOString().slice(0, 10);
  const nextOnly = publicId.trim().toLowerCase() === LIVE_MOBILE_ABNAHME_NEXT_PUBLIC_ID;
  const primary = {
    id: nextOnly ? LIVE_MOBILE_ABNAHME_NEXT_PUBLIC_ID : LIVE_MOBILE_ABNAHME_PUBLIC_ID,
    slug: "r711-mobile-abnahme",
    name: "U15 – Kreissparkassen Next Generation Cup",
    ageGroup: "U15",
    date: today,
    location: "Sporthalle Stadtmitte (Kirchheim)",
    image: "",
    description: "Mobile Abnahme Fixture",
    status: "active",
    maxTeams: 11,
    confirmedTeams: 8,
    waitlistCount: 0,
    applicationStart: null,
    applicationDeadline: null,
    startTime: "09:00",
    endTime: "16:00",
    address: "Alleenstraße 120, 73230 Kirchheim unter Teck",
    shortDescription: null,
    birthYear: 2011,
    waitlistEnabled: false,
    allowMultipleTeams: false,
    applicationsOpen: false,
    archivedAt: null,
    livePublishedAt: new Date().toISOString(),
    availableSlots: 0,
    isFull: true,
    meinTurnierplanUrl: null,
    meinTurnierplanEnabled: false,
    meinTurnierplanLabel: null,
    meinTurnierplanEmbedUrl: null,
    liveDataSource: "hub",
    meinTurnierplanTournamentId: null,
    meinTurnierplanMatchesWidgetUrl: null,
    meinTurnierplanTableWidgetUrl: null,
    publicScheduleNote: null,
    publicLiveNote: null,
    playFormat: "Champions League",
    playingTime: "12 Min.",
    pitchFormat: null,
    entryFee: null,
    travelInfo: null,
    changingRooms: null,
    catering: null,
    teamInfo: null,
  } satisfies PublicTournament;

  const teamMap = new Map<string, LiveTeamRef>(
    Object.values(TEAMS).map((entry) => [entry.id, entry]),
  );

  const kickoffs = ["09:00", "09:15", "09:30", "09:45", "10:00", "10:15"] as const;
  const pairs: Array<[LiveTeamRef, LiveTeamRef]> = [
    [TEAMS.loechgau, TEAMS.reutlingen],
    [TEAMS.esslingen, TEAMS.kirchheim],
    [TEAMS.boeblingen, TEAMS.grossaspach],
    [TEAMS.reutlingen, TEAMS.heilbronn],
    [TEAMS.stuttgart, TEAMS.loechgau],
    [TEAMS.grossaspach, TEAMS.esslingen],
  ];

  const matches: TournamentMatchRecord[] = pairs.map((pair, index) => {
    const [home, away] = pair;
    const hour = kickoffs[index] ?? "10:30";
    return match({
      id: `m-${index + 1}`,
      homeExternalTeamId: home.id,
      awayExternalTeamId: away.id,
      scheduledAt: `${today}T${hour}:00+01:00`,
      status: "scheduled",
      sortOrder: index + 1,
      fieldId: index % 2 === 0 ? "f-1" : "f-2",
    });
  });

  matches[0] = {
    ...matches[0]!,
    status: "live",
    liveHomeScore: 1,
    liveAwayScore: 0,
    actualStartedAt: new Date(FIXTURE_CLOCK_ANCHOR_MS - 7 * 60_000).toISOString(),
    durationMinutes: 12,
  };
  matches[1] = {
    ...matches[1]!,
    status: "live",
    liveHomeScore: 0,
    liveAwayScore: 0,
    actualStartedAt: new Date(FIXTURE_CLOCK_ANCHOR_MS - 3 * 60_000).toISOString(),
    pausedAt: new Date(FIXTURE_CLOCK_ANCHOR_MS - 30_000).toISOString(),
    pauseTotalSeconds: 45,
    fieldId: "f-2",
  };

  if (nextOnly) {
    matches[0] = {
      ...matches[0]!,
      status: "scheduled",
      liveHomeScore: null,
      liveAwayScore: null,
      actualStartedAt: null,
      pausedAt: null,
      pauseTotalSeconds: 0,
    };
    matches[1] = {
      ...matches[1]!,
      status: "scheduled",
      liveHomeScore: null,
      liveAwayScore: null,
      actualStartedAt: null,
      pausedAt: null,
      pauseTotalSeconds: 0,
    };
  }

  while (matches.length < 30) {
    const i = matches.length;
    matches.push(
      match({
        id: `m-pad-${i}`,
        homeExternalTeamId: TEAMS.kirchheim.id,
        awayExternalTeamId: TEAMS.stuttgart.id,
        scheduledAt: `${today}T${String(11 + Math.floor(i / 4)).padStart(2, "0")}:${String((i * 15) % 60).padStart(2, "0")}:00+01:00`,
        status: "scheduled",
        sortOrder: i + 1,
        fieldId: i % 2 === 0 ? "f-1" : "f-2",
      }),
    );
  }

  const standings = Object.values(TEAMS).map((entry, index) => ({
    rank: index + 1,
    team: entry,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDiff: 0,
    points: 0,
  }));

  const data: LivePageData = {
    selection: {
      todayBerlin: today,
      primary,
      todayAlso: [],
      upcoming: [],
      past: [],
      hasLiveToday: true,
    },
    primary,
    todayAlso: [],
    upcoming: [],
    past: [],
    stage: {
      ready: true,
      fields: [
        {
          id: "f-1",
          tournamentId: primary.id,
          name: "Feld 1",
          sortOrder: 1,
        },
        {
          id: "f-2",
          tournamentId: primary.id,
          name: "Feld 2",
          sortOrder: 2,
        },
      ],
      groups: [
        {
          id: "g-liga",
          tournamentId: primary.id,
          name: "Ligaphase",
          sortOrder: 1,
        },
      ],
      roster: Object.values(TEAMS).map((entry) => ({
        applicationId: entry.id,
        externalTeamId: entry.id,
        displayName: entry.label,
        clubName: entry.clubName,
        teamName: entry.teamName,
        ageGroup: "U15",
        birthYear: 2011,
        logoUrl: null,
        groupId: "g-liga",
        groupName: "Ligaphase",
        groupSortOrder: 1,
      })),
      matches,
    },
    teamMap,
    highlightMatches: [],
    recentResults: [],
    groups: [
      {
        id: "g-liga",
        name: "Ligaphase",
        teams: Object.values(TEAMS),
        standings,
      },
    ],
    knockoutRounds: [],
    knockoutBracketRounds: buildAbnahmeKnockoutBracket(today),
    knockoutPlacements: [],
    participants: Object.values(TEAMS),
    capacity: getDisplayCapacity(primary),
    showLiveSpielplanCta: false,
    league: {
      competitionFormat: "champions-league",
      knockoutCutoff: 8,
      leagueMatchesPerTeam: 5,
    },
  };

  const sponsors: TournamentSponsors = {
    mainSponsor: {
      id: "sponsor-main",
      name: "Kreissparkasse Esslingen-Nürtingen",
      logoUrl: null,
      websiteUrl: "https://example.test",
      description: null,
      sortOrder: 0,
    },
    partners: [
      {
        id: "sponsor-a",
        name: "Partner A",
        logoUrl: null,
        websiteUrl: null,
        description: null,
        sortOrder: 1,
      },
      {
        id: "sponsor-b",
        name: "Partner B",
        logoUrl: null,
        websiteUrl: null,
        description: null,
        sortOrder: 2,
      },
    ],
  };

  return { data, sponsors };
}
