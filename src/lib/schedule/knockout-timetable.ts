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
 * Resolve the ordered list of fields that may host knockout matches.
 * Only explicitly selected IDs (preserving selection order) are used; when the
 * selection is empty/missing, fall back to every available field in its given order.
 */
export function resolveKnockoutFields(
  available: readonly ScheduleField[],
  selectedFieldIds?: readonly string[] | null,
): { fields: ScheduleField[]; error: string | null } {
  if (available.length === 0) {
    return { fields: [], error: "Bitte zuerst mindestens ein Spielfeld anlegen." };
  }
  if (!selectedFieldIds || selectedFieldIds.length === 0) {
    return { fields: [...available], error: null };
  }
  const byId = new Map(available.map((field) => [field.id, field]));
  const seen = new Set<string>();
  const fields: ScheduleField[] = [];
  for (const id of selectedFieldIds) {
    if (seen.has(id)) {
      return { fields: [], error: "Die Endrunden-Spielfeldauswahl enthält doppelte Feld-IDs." };
    }
    seen.add(id);
    const field = byId.get(id);
    if (!field) {
      return {
        fields: [],
        error: "Ein ausgewähltes Endrunden-Spielfeld ist nicht verfügbar.",
      };
    }
    fields.push(field);
  }
  return { fields, error: null };
}

function knockoutScheduleWaves(fieldCount: number): KnockoutRound[][] {
  // ≥2 selected fields: final + third-place share one parallel wave.
  // 1 field: third-place then final sequentially (final remains the climax).
  if (fieldCount >= 2) {
    return KNOCKOUT_SCHEDULE_WAVES.map((wave): KnockoutRound[] => {
      if (wave.length === 1 && wave[0] === "third-place") {
        return ["final", "third-place"];
      }
      if (wave.length === 1 && wave[0] === "final") {
        return [];
      }
      return wave;
    }).filter((wave) => wave.length > 0);
  }
  return KNOCKOUT_SCHEDULE_WAVES;
}

function assignPreferredFields(
  items: readonly KnockoutTimetableMatch[],
  fields: readonly ScheduleField[],
  scheduledAt: Date,
): TimedKnockoutMatch[] | null {
  // Explicit field preference for the climax wave and for parallel semis:
  // first selected field → final / SF1; second → third-place / SF2.
  if (fields.length < 2) return null;

  const finals = items.filter((match) => match.round === "final");
  const thirds = items.filter((match) => match.round === "third-place");
  if (finals.length === 1 && thirds.length === 1 && items.length === 2) {
    return [
      { key: finals[0]!.key, fieldId: fields[0]!.id, scheduledAt },
      { key: thirds[0]!.key, fieldId: fields[1]!.id, scheduledAt },
    ];
  }

  const semis = items.filter((match) => match.round === "semifinal");
  if (semis.length === 2 && items.every((match) => match.round === "semifinal")) {
    return [
      { key: semis[0]!.key, fieldId: fields[0]!.id, scheduledAt },
      { key: semis[1]!.key, fieldId: fields[1]!.id, scheduledAt },
    ];
  }

  return null;
}

/**
 * Time every configured knockout round in dependency waves. Unknown future
 * participants receive match-local planning identities; the gap between waves
 * enforces duration plus minimum rest for every possible advancing team.
 *
 * Field selection: only the provided `fields` (already resolved/ordered) are used.
 * With ≥2 fields, Halbfinale run in parallel and Finale + Spiel um Platz 3 share
 * one kickoff on the first two selected fields. With one field, everything is
 * sequential (Platz 3 before Finale).
 */
export function buildKnockoutTimetable(
  matches: readonly KnockoutTimetableMatch[],
  fields: readonly ScheduleField[],
  settings: TimetableSettings,
): { matches: TimedKnockoutMatch[]; warnings: string[] } {
  const scheduled: TimedKnockoutMatch[] = [];
  const warnings: string[] = [];
  if (fields.length === 0) {
    return {
      matches: [],
      warnings: ["Bitte zuerst mindestens ein Spielfeld für die Endrunde auswählen."],
    };
  }

  let waveStart = settings.start;
  const waves = knockoutScheduleWaves(fields.length);

  for (const wave of waves) {
    const items = matches.filter((match) => wave.includes(match.round));
    if (items.length === 0) continue;

    const preferred = assignPreferredFields(items, fields, waveStart);
    if (preferred) {
      scheduled.push(...preferred);
      waveStart = addMinutes(
        waveStart,
        settings.durationMinutes + phaseTransitionGapMinutes(settings),
      );
      continue;
    }

    const fixtures = items.map((match) => ({
      groupId: match.round,
      homeId: match.homeId ?? `tbd-home-${match.key}`,
      awayId: match.awayId ?? `tbd-away-${match.key}`,
    }));
    const timetable = buildTimetable(fixtures, [...fields], { ...settings, start: waveStart });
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

export type KnockoutFieldConflict = {
  leftMatchId: string;
  rightMatchId: string;
  fieldId: string;
  scheduledAt: string;
};

/**
 * Detect overlapping bookings of the same field (same kickoff or overlapping
 * duration windows). Used by generator regression and manual KO edits.
 */
export function findKnockoutFieldConflicts(
  matches: readonly {
    id: string;
    fieldId: string | null;
    scheduledAt: string | null;
    durationMinutes: number;
  }[],
): KnockoutFieldConflict[] {
  const conflicts: KnockoutFieldConflict[] = [];
  const timed = matches.filter(
    (match): match is typeof match & { fieldId: string; scheduledAt: string } =>
      Boolean(match.fieldId && match.scheduledAt),
  );
  for (let i = 0; i < timed.length; i += 1) {
    const left = timed[i]!;
    const leftStart = new Date(left.scheduledAt).getTime();
    const leftEnd = leftStart + left.durationMinutes * 60_000;
    for (let j = i + 1; j < timed.length; j += 1) {
      const right = timed[j]!;
      if (left.fieldId !== right.fieldId) continue;
      const rightStart = new Date(right.scheduledAt).getTime();
      const rightEnd = rightStart + right.durationMinutes * 60_000;
      if (leftStart < rightEnd && rightStart < leftEnd) {
        conflicts.push({
          leftMatchId: left.id,
          rightMatchId: right.id,
          fieldId: left.fieldId,
          scheduledAt: left.scheduledAt,
        });
      }
    }
  }
  return conflicts;
}
