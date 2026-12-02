import { addMinutes } from "@/lib/schedule/datetime";
import { KNOCKOUT_SCHEDULE_WAVES } from "@/lib/schedule/knockout";
import {
  buildTimetable,
  type ScheduleField,
  type TimetableSettings,
} from "@/lib/schedule/timetable";
import type { KnockoutRound } from "@/types/schedule";

export type KnockoutTimetableMatch = {
  key: string;
  round: KnockoutRound;
  homeId: string | null;
  awayId: string | null;
};

export type TimedKnockoutMatch = {
  key: string;
  fieldId: string;
  scheduledAt: Date;
};

/**
 * CL Release 6.2 §H — the minimum gap that must separate two tournament phases
 * (league → knockout, or one knockout wave → the next). A field always needs
 * the changeover (`breakMinutes`) before the next kickoff; a team that advances
 * needs its minimum rest. The gap is therefore the larger of the two, so the
 * changeover is never silently dropped at a phase boundary (the 17:30→17:39
 * production defect — it should be 17:40 with 9′ play + 1′ changeover).
 */
export function phaseTransitionGapMinutes(settings: {
  breakMinutes: number;
  minimumRestMinutes: number;
}): number {
  return Math.max(settings.breakMinutes, settings.minimumRestMinutes);
}

/**
 * Earliest knockout kickoff after the league phase: the last league match end
 * plus the phase-transition gap (changeover, or minimum rest if larger).
 */
export function knockoutStartFromLeagueEnd(
  lastLeagueEndMs: number,
  settings: { breakMinutes: number; minimumRestMinutes: number },
): Date {
  return new Date(lastLeagueEndMs + phaseTransitionGapMinutes(settings) * 60_000);
}

/**
 * Time every configured knockout round in dependency waves. Unknown future
 * participants receive match-local planning identities; the gap between waves
 * enforces duration plus minimum rest for every possible advancing team.
 */
export function buildKnockoutTimetable(
  matches: readonly KnockoutTimetableMatch[],
  fields: readonly ScheduleField[],
  settings: TimetableSettings,
): { matches: TimedKnockoutMatch[]; warnings: string[] } {
  const scheduled: TimedKnockoutMatch[] = [];
  const warnings: string[] = [];
  let waveStart = settings.start;

  for (const wave of KNOCKOUT_SCHEDULE_WAVES) {
    const items = matches.filter((match) => wave.includes(match.round));
    if (items.length === 0) continue;

    const fixtures = items.map((match) => ({
        groupId: match.round,
        homeId: match.homeId ?? `tbd-home-${match.key}`,
        awayId: match.awayId ?? `tbd-away-${match.key}`,
      }));
    const timetable = buildTimetable(
      fixtures,
      [...fields],
      { ...settings, start: waveStart },
    );
    warnings.push(...timetable.warnings);

    for (const [index, match] of items.entries()) {
      const fixture = fixtures[index];
      const timed = fixture
        ? timetable.matches.find(
            (candidate) =>
              candidate.homeId === fixture.homeId && candidate.awayId === fixture.awayId,
          )
        : null;
      if (timed) {
        scheduled.push({
          key: match.key,
          fieldId: timed.fieldId,
          scheduledAt: timed.scheduledAt,
        });
      }
    }

    const lastKickoff = timetable.matches.reduce(
      (latest, match) => Math.max(latest, match.scheduledAt.getTime()),
      waveStart.getTime(),
    );
    // §H: the next wave can only start once the field is free again (duration +
    // changeover) and every possible advancing team has had its minimum rest.
    waveStart = addMinutes(
      new Date(lastKickoff),
      settings.durationMinutes + phaseTransitionGapMinutes(settings),
    );
  }

  if (scheduled.length !== matches.length) {
    warnings.push(
      `Die Endrunde konnte nicht vollständig geplant werden (${scheduled.length}/${matches.length}).`,
    );
  }

  return { matches: scheduled, warnings };
}
