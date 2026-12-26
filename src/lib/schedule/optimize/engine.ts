/**
 * Deterministic Module C search. Greedy placement + bounded local swaps.
 * Hard constraints never relaxed. Runtime capped by iterations and milliseconds.
 */

import {
  isFrozenMatch,
  matchTeamIds,
  optimizerPairingKey,
  parseMs,
} from "@/lib/schedule/optimize/identity";
import {
  collectHardReasons,
  evaluateConflicts,
  isHardFeasible,
} from "@/lib/schedule/optimize/constraints";
import {
  computeChangedMatches,
  computeSoftMetrics,
  computeTeamRests,
  toAssignments,
} from "@/lib/schedule/optimize/metrics";
import type {
  OptimizerInput,
  OptimizerMatch,
  OptimizerPreview,
  OptimizerSoftMetrics,
  OptimizerVariantId,
  OptimizerVariantResult,
} from "@/lib/schedule/optimize/types";

const MINUTE_MS = 60_000;
const DEFAULT_MAX_ITERATIONS = 5000;
const DEFAULT_MAX_MS = 250;
const VARIANT_LABELS: Record<OptimizerVariantId, string> = {
  fairness: "A · Maximale Fairness",
  compact: "B · Kompakter Ablauf",
  minimal: "C · Minimale Änderungen",
};

type Unit = {
  key: string;
  matchIds: string[];
  frozen: boolean;
};

type SearchState = {
  matches: OptimizerMatch[];
  iterations: number;
};

function skipLunch(startMs: number, durationMinutes: number, input: OptimizerInput): number {
  const lunchStart = parseMs(input.settings.lunchStartIso ?? null);
  const lunchEnd = parseMs(input.settings.lunchEndIso ?? null);
  if (lunchStart == null || lunchEnd == null || lunchEnd <= lunchStart) {
    return startMs;
  }
  const endMs = startMs + durationMinutes * MINUTE_MS;
  if (startMs < lunchEnd && endMs > lunchStart) {
    return lunchEnd;
  }
  return startMs;
}

function buildUnits(input: OptimizerInput): Unit[] {
  const dual = input.format === "bambini" && Boolean(input.dual3v3);
  const used = new Set<string>();
  const units: Unit[] = [];
  const movable = input.matches.filter((match) => match.status !== "cancelled");

  if (dual) {
    const groups = new Map<string, OptimizerMatch[]>();
    for (const match of movable) {
      const pairing = optimizerPairingKey(match);
      if (!pairing || !match.scheduledAt) {
        continue;
      }
      const key = `${pairing}|${match.scheduledAt}`;
      const list = groups.get(key) ?? [];
      list.push(match);
      groups.set(key, list);
    }
    for (const [key, list] of [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      if (list.length === 2) {
        used.add(list[0]!.id);
        used.add(list[1]!.id);
        units.push({
          key: `dual:${key}`,
          matchIds: list.map((match) => match.id).sort(),
          frozen: list.some((match) => isFrozenMatch(match)),
        });
      }
    }
  }

  for (const match of [...movable].sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))) {
    if (used.has(match.id)) {
      continue;
    }
    units.push({
      key: match.id,
      matchIds: [match.id],
      frozen: isFrozenMatch(match),
    });
  }
  return units;
}

function candidateTimes(input: OptimizerInput): number[] {
  const start = parseMs(input.settings.startIso) ?? Date.now();
  const duration = Math.max(1, input.settings.durationMinutes);
  const step = Math.max(1, duration + Math.max(0, input.settings.breakMinutes));
  const times = new Set<number>();
  const slotCount = input.matches.length > 40 ? 120 : 180;
  for (let i = 0; i < slotCount; i += 1) {
    const raw = start + i * step * MINUTE_MS;
    times.add(skipLunch(raw, duration, input));
  }
  for (const match of input.matches) {
    const ms = parseMs(match.scheduledAt);
    if (ms != null) {
      times.add(ms);
    }
  }
  return [...times].sort((a, b) => a - b);
}

function cloneMatches(matches: readonly OptimizerMatch[]): OptimizerMatch[] {
  return matches.map((match) => ({ ...match }));
}

function placeUnit(
  matches: OptimizerMatch[],
  unit: Unit,
  startMs: number,
  fieldIds: string[],
): OptimizerMatch[] {
  const next = cloneMatches(matches);
  const iso = new Date(startMs).toISOString();
  unit.matchIds.forEach((matchId, index) => {
    const match = next.find((row) => row.id === matchId);
    if (!match) {
      return;
    }
    match.scheduledAt = iso;
    match.fieldId = fieldIds[index] ?? fieldIds[0] ?? null;
  });
  return next;
}

function cheapUnitFits(
  input: OptimizerInput,
  placed: OptimizerMatch[],
  unit: Unit,
  startMs: number,
  fieldIds: string[],
): boolean {
  const trial = placeUnit(placed, unit, startMs, fieldIds);
  const restMs = input.settings.minimumRestMinutes * MINUTE_MS;
  const moving = trial.filter((match) => unit.matchIds.includes(match.id));
  for (const match of moving) {
    if (!match.fieldId || !fieldIds.includes(match.fieldId) || !match.scheduledAt) {
      return false;
    }
  }
  const scheduled = trial.filter((match) => match.scheduledAt && match.fieldId && match.status !== "cancelled");
  for (const match of moving) {
    const start = parseMs(match.scheduledAt)!;
    const end = start + match.durationMinutes * MINUTE_MS;
    for (const other of scheduled) {
      if (other.id === match.id) {
        continue;
      }
      const otherStart = parseMs(other.scheduledAt)!;
      const otherEnd = otherStart + other.durationMinutes * MINUTE_MS;
      const overlap = start < otherEnd && otherStart < end;
      if (overlap && other.fieldId === match.fieldId) {
        return false;
      }
      const dual =
        input.format === "bambini" &&
        input.dual3v3 &&
        optimizerPairingKey(match) &&
        optimizerPairingKey(match) === optimizerPairingKey(other) &&
        start === otherStart &&
        match.fieldId !== other.fieldId;
      if (overlap && !dual) {
        const teams = new Set(matchTeamIds(match));
        if (matchTeamIds(other).some((teamId) => teams.has(teamId))) {
          return false;
        }
      }
      if (!dual) {
        const teams = new Set(matchTeamIds(match));
        for (const teamId of matchTeamIds(other)) {
          if (!teams.has(teamId)) {
            continue;
          }
          const gap = start >= otherEnd ? start - otherEnd : otherStart >= end ? otherStart - end : -1;
          if (gap >= 0 && gap < restMs) {
            return false;
          }
        }
      }
    }
  }
  return true;
}

const KO_ORDER = [
  "round-of-16",
  "quarterfinal",
  "semifinal",
  "placement-5",
  "placement-7",
  "third-place",
  "final",
];

function predecessorsReady(input: OptimizerInput, placed: OptimizerMatch[], unit: Unit): boolean {
  const members = unit.matchIds
    .map((id) => placed.find((match) => match.id === id))
    .filter((match): match is OptimizerMatch => Boolean(match));
  const placingKo = members.some((match) => match.phase === "knockout");
  if (!placingKo) {
    return true;
  }
  if (input.format === "groups-knockout" || input.format === "champions-league") {
    const groupOpen = placed.some(
      (match) =>
        match.phase !== "knockout" &&
        match.status !== "cancelled" &&
        (!match.scheduledAt || !match.fieldId),
    );
    if (groupOpen) {
      return false;
    }
  }
  const unitRank = Math.min(
    ...members.map((match) => {
      const rank = match.round ? KO_ORDER.indexOf(match.round) : -1;
      return rank < 0 ? 99 : rank;
    }),
  );
  return !placed.some((match) => {
    if (match.phase !== "knockout" || match.status === "cancelled" || unit.matchIds.includes(match.id)) {
      return false;
    }
    if (match.scheduledAt && match.fieldId) {
      return false;
    }
    const rank = match.round ? KO_ORDER.indexOf(match.round) : -1;
    return rank >= 0 && rank < unitRank;
  });
}

function unitFits(
  input: OptimizerInput,
  placed: OptimizerMatch[],
  unit: Unit,
  startMs: number,
  fieldIds: string[],
): boolean {
  if (!predecessorsReady(input, placed, unit)) {
    return false;
  }
  if (input.matches.length > 40) {
    return cheapUnitFits(input, placed, unit, startMs, fieldIds);
  }
  const trial = placeUnit(placed, unit, startMs, fieldIds);
  const unitIds = new Set(unit.matchIds);
  const relevant = trial.filter(
    (match) =>
      unitIds.has(match.id) ||
      (match.scheduledAt && match.status !== "cancelled" && parseMs(match.scheduledAt) != null),
  );
  const reasons = collectHardReasons(
    { ...input, matches: relevant, expectedMatchCount: null, expectedLeagueMatchCount: null },
    relevant.filter((match) => match.scheduledAt && match.fieldId),
    { partial: true },
  );
  return reasons.length === 0;
}

function lastTeamEnd(matches: OptimizerMatch[], teamId: string, beforeMs: number): number | null {
  let last: number | null = null;
  for (const match of matches) {
    if (!matchTeamIds(match).includes(teamId)) {
      continue;
    }
    const start = parseMs(match.scheduledAt);
    if (start == null || start >= beforeMs) {
      continue;
    }
    const end = start + match.durationMinutes * MINUTE_MS;
    if (last == null || end > last) {
      last = end;
    }
  }
  return last;
}

function pickUnit(
  variant: OptimizerVariantId,
  remaining: Unit[],
  placed: OptimizerMatch[],
  startMs: number,
  originalById: Map<string, OptimizerMatch>,
): Unit[] {
  const scored = remaining.map((unit) => {
    const members = unit.matchIds
      .map((id) => placed.find((match) => match.id === id))
      .filter((match): match is OptimizerMatch => Boolean(match));
    const teams = members.flatMap((match) => matchTeamIds(match));
    const waits = teams.map((teamId) => {
      const last = lastTeamEnd(placed, teamId, startMs);
      return last == null ? 0 : Math.max(0, startMs - last);
    });
    const maxWait = waits.length ? Math.max(...waits) : 0;
    const minWait = waits.length ? Math.min(...waits) : 0;
    const original = originalById.get(unit.matchIds[0]!);
    const originalStart = parseMs(original?.scheduledAt ?? null);
    const sameSlot = originalStart === startMs ? 0 : 1;
    const phaseRank = members.some((match) => match.phase === "knockout") ? 1 : 0;
    return { unit, maxWait, minWait, sameSlot, phaseRank, sort: members[0]?.sortOrder ?? 0 };
  });

  if (variant === "fairness") {
    scored.sort(
      (a, b) =>
        a.phaseRank - b.phaseRank ||
        b.minWait - a.minWait ||
        a.unit.key.localeCompare(b.unit.key),
    );
  } else if (variant === "compact") {
    scored.sort(
      (a, b) =>
        a.phaseRank - b.phaseRank ||
        a.maxWait - b.maxWait ||
        a.sort - b.sort ||
        a.unit.key.localeCompare(b.unit.key),
    );
  } else {
    scored.sort(
      (a, b) =>
        a.sameSlot - b.sameSlot ||
        a.phaseRank - b.phaseRank ||
        a.sort - b.sort ||
        a.unit.key.localeCompare(b.unit.key),
    );
  }
  return scored.map((row) => row.unit);
}

function greedyAssign(input: OptimizerInput, variant: OptimizerVariantId, deadline: number, cap: SearchState): OptimizerMatch[] | null {
  if (variant === "fairness") {
    const preferred = Math.max(
      input.settings.minimumRestMinutes,
      input.settings.preferredRestMinutes ?? input.settings.minimumRestMinutes * 2,
    );
    if (preferred > input.settings.minimumRestMinutes) {
      const preferredInput: OptimizerInput = {
        ...input,
        settings: { ...input.settings, minimumRestMinutes: preferred },
      };
      const preferredPlan = greedyAssign(preferredInput, "compact", deadline, cap);
      if (preferredPlan && isHardFeasible(input, preferredPlan)) {
        return preferredPlan;
      }
    }
  }
  const units = buildUnits(input);
  const originalById = new Map(input.matches.map((match) => [match.id, match]));
  let placed = cloneMatches(input.matches).map((match) =>
    isFrozenMatch(match) || match.status === "cancelled"
      ? match
      : { ...match, fieldId: null, scheduledAt: null },
  );

  if (variant === "minimal") {
    placed = cloneMatches(input.matches);
    if (isHardFeasible(input, placed)) {
      return placed;
    }
    placed = cloneMatches(input.matches).map((match) =>
      isFrozenMatch(match) || match.status === "cancelled"
        ? match
        : { ...match, fieldId: null, scheduledAt: null },
    );
  }

  const remaining = units.filter((unit) => {
    if (unit.frozen) {
      return false;
    }
    return unit.matchIds.every((id) => {
      const match = placed.find((row) => row.id === id);
      return Boolean(match && match.status !== "cancelled");
    });
  });

  const times = candidateTimes(input);
  const fields = [...input.fields].sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));

  for (const startMs of times) {
    if (remaining.length === 0) {
      break;
    }
    const freeFields = fields.filter((field) => {
      return !placed.some((match) => {
        if (match.fieldId !== field.id || match.status === "cancelled") {
          return false;
        }
        const start = parseMs(match.scheduledAt);
        if (start == null) {
          return false;
        }
        const end = start + match.durationMinutes * MINUTE_MS;
        const unitEnd = startMs + input.settings.durationMinutes * MINUTE_MS;
        return startMs < end && start < unitEnd;
      });
    });

    const ordered = pickUnit(variant, remaining, placed, startMs, originalById);
    for (const unit of ordered) {
      if (Date.now() > deadline || cap.iterations >= (input.settings.maxIterations ?? DEFAULT_MAX_ITERATIONS)) {
        break;
      }
      cap.iterations += 1;
      const need = unit.matchIds.length;
      if (freeFields.length < need) {
        continue;
      }
      const fieldCombos =
        need === 1
          ? freeFields.map((field) => [field.id])
          : freeFields.flatMap((a, i) =>
              freeFields.slice(i + 1).map((b) => [a.id, b.id]),
            );
      let placedUnit = false;
      for (const combo of fieldCombos) {
        if (unitFits(input, placed, unit, startMs, combo)) {
          placed = placeUnit(placed, unit, startMs, combo);
          for (const fieldId of combo) {
            const index = freeFields.findIndex((field) => field.id === fieldId);
            if (index >= 0) {
              freeFields.splice(index, 1);
            }
          }
          const remainIndex = remaining.findIndex((row) => row.key === unit.key);
          if (remainIndex >= 0) {
            remaining.splice(remainIndex, 1);
          }
          placedUnit = true;
          break;
        }
      }
      if (placedUnit && variant !== "fairness") {
        // compact/minimal fill the slot; fairness continues picking best remaining
      }
    }
  }

  if (remaining.length > 0) {
    return null;
  }
  return placed;
}

function scoreVariant(variant: OptimizerVariantId, metrics: OptimizerSoftMetrics): number[] {
  const endMs = metrics.endIso ? Date.parse(metrics.endIso) : Number.MAX_SAFE_INTEGER;
  if (variant === "fairness") {
    return [
      metrics.restVariance,
      metrics.staySpreadMinutes,
      metrics.meanWaitMinutes,
      metrics.fieldChangeCount,
      metrics.homeAwayImbalance,
      metrics.changeCount,
    ];
  }
  if (variant === "compact") {
    return [
      endMs,
      metrics.meanWaitMinutes,
      metrics.fieldLoadSpread,
      metrics.restVariance,
      metrics.changeCount,
    ];
  }
  return [metrics.changeCount, metrics.fieldChangeCount, endMs, metrics.restVariance];
}

function better(a: number[], b: number[]): boolean {
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const left = a[i] ?? 0;
    const right = b[i] ?? 0;
    if (left < right) {
      return true;
    }
    if (left > right) {
      return false;
    }
  }
  return false;
}

function localImprove(
  input: OptimizerInput,
  variant: OptimizerVariantId,
  startMatches: OptimizerMatch[],
  deadline: number,
  cap: SearchState,
): OptimizerMatch[] {
  let best = cloneMatches(startMatches);
  let bestScore = scoreVariant(variant, computeSoftMetrics(input.matches, best, input.fields));
  const movable = best.filter((match) => !isFrozenMatch(match) && match.status !== "cancelled");

  for (let i = 0; i < movable.length; i += 1) {
    for (let j = i + 1; j < movable.length; j += 1) {
      if (Date.now() > deadline || cap.iterations >= (input.settings.maxIterations ?? DEFAULT_MAX_ITERATIONS)) {
        return best;
      }
      cap.iterations += 1;
      const a = movable[i]!;
      const b = movable[j]!;
      if (input.format === "bambini" && input.dual3v3) {
        const keyA = optimizerPairingKey(a);
        const keyB = optimizerPairingKey(b);
        if (keyA && keyA === keyB) {
          continue;
        }
      }
      const trial = cloneMatches(best);
      const left = trial.find((match) => match.id === a.id)!;
      const right = trial.find((match) => match.id === b.id)!;
      const swapField = left.fieldId;
      const swapTime = left.scheduledAt;
      left.fieldId = right.fieldId;
      left.scheduledAt = right.scheduledAt;
      right.fieldId = swapField;
      right.scheduledAt = swapTime;
      if (!isHardFeasible(input, trial)) {
        continue;
      }
      const metrics = computeSoftMetrics(input.matches, trial, input.fields);
      const score = scoreVariant(variant, metrics);
      if (better(score, bestScore)) {
        best = trial;
        bestScore = score;
      }
    }
  }
  return best;
}

function rationaleFor(variant: OptimizerVariantId, metrics: OptimizerSoftMetrics, changeCount: number): string[] {
  if (variant === "fairness") {
    return [
      `Ziel: möglichst gleichmäßige Pausen (Streuung ${metrics.restVariance}).`,
      `Mittlere Pause ${metrics.meanRestMinutes} Min., Aufenthaltsstreuung ${metrics.staySpreadMinutes} Min.`,
      `${changeCount} Spiele gegenüber dem Original geändert.`,
    ];
  }
  if (variant === "compact") {
    return [
      `Ziel: kurzer Turniertag, Ende ${metrics.endIso ?? "—"}.`,
      `Mittlere Wartezeit ${metrics.meanWaitMinutes} Min., Feldlast-Spanne ${metrics.fieldLoadSpread}.`,
      `${changeCount} Spiele gegenüber dem Original geändert.`,
    ];
  }
  return [
    `Ziel: so wenige Änderungen wie möglich (${changeCount}).`,
    `Harte Regeln bleiben verbindlich; bestehende Anstoßzeiten bleiben erhalten, wo zulässig.`,
  ];
}

function buildVariant(
  input: OptimizerInput,
  variant: OptimizerVariantId,
  matches: OptimizerMatch[] | null,
  reasons: string[],
  before: ReturnType<typeof evaluateConflicts>,
): OptimizerVariantResult {
  if (!matches) {
    return {
      id: variant,
      label: VARIANT_LABELS[variant],
      solvable: false,
      assignments: toAssignments(input.matches),
      changedMatches: [],
      teamRests: computeTeamRests(input.matches),
      metrics: computeSoftMetrics(input.matches, input.matches, input.fields),
      conflictsBefore: before,
      conflictsAfter: before,
      rationale: ["Keine gültige Lösung unter den harten Regeln."],
      unsolvableReasons: reasons,
    };
  }
  const changed = computeChangedMatches(input.matches, matches);
  const metrics = computeSoftMetrics(input.matches, matches, input.fields);
  const after = evaluateConflicts(input, matches);
  return {
    id: variant,
    label: VARIANT_LABELS[variant],
    solvable: true,
    assignments: toAssignments(matches),
    changedMatches: changed,
    teamRests: computeTeamRests(matches),
    metrics,
    conflictsBefore: before,
    conflictsAfter: after,
    rationale: rationaleFor(variant, metrics, changed.length),
    unsolvableReasons: [],
  };
}

export function optimizeSchedule(input: OptimizerInput): OptimizerPreview {
  const started = Date.now();
  const maxMs = input.settings.maxMs ?? DEFAULT_MAX_MS;
  const deadline = started + maxMs;
  const cap: SearchState = { matches: input.matches, iterations: 0 };
  const before = evaluateConflicts(input, input.matches);
  const frozenMatchIds = input.matches.filter((match) => isFrozenMatch(match)).map((match) => match.id);

  const variants: OptimizerVariantResult[] = [];
  const unsolvable: string[] = [];

  for (const variant of ["fairness", "compact", "minimal"] as OptimizerVariantId[]) {
    const variantDeadline = Math.min(deadline, Date.now() + Math.max(60, Math.floor(maxMs / 3)));
    const greedy = greedyAssign(input, variant, variantDeadline, cap);
    if (!greedy) {
      const reasons = collectHardReasons(
        input,
        input.matches.map((match) =>
          isFrozenMatch(match) ? match : { ...match, scheduledAt: match.scheduledAt, fieldId: match.fieldId },
        ),
      );
      const fallback = [
        "Unter den konfigurierten Feldern, Zeiten und Mindestpausen gibt es keine zulässige Belegung.",
        ...reasons,
      ];
      unsolvable.push(...fallback);
      variants.push(buildVariant(input, variant, null, unique(fallback), before));
      continue;
    }
    const improved =
      variant === "minimal" && isHardFeasible(input, input.matches)
        ? greedy
        : localImprove(input, variant, greedy, variantDeadline, cap);
    const hard = collectHardReasons(input, improved);
    if (hard.length > 0) {
      variants.push(buildVariant(input, variant, null, hard, before));
      unsolvable.push(...hard);
      continue;
    }
    variants.push(buildVariant(input, variant, improved, [], before));
  }

  return {
    format: input.format,
    frozenMatchIds,
    original: toAssignments(input.matches),
    conflictsBefore: before,
    variants,
    solvable: variants.some((variant) => variant.solvable),
    unsolvableReasons: unique(unsolvable),
    iterations: cap.iterations,
    elapsedMs: Date.now() - started,
  };
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

export function mapRecordToOptimizerMatch(match: {
  id: string;
  groupId: string | null;
  fieldId: string | null;
  homeApplicationId: string | null;
  awayApplicationId: string | null;
  homeExternalTeamId?: string | null;
  awayExternalTeamId?: string | null;
  scheduledAt: string | null;
  durationMinutes: number;
  status: OptimizerMatch["status"];
  phase: OptimizerMatch["phase"];
  round: string | null;
  sortOrder: number;
  pausedAt?: string | null;
  manualOverride?: boolean;
}): OptimizerMatch {
  return {
    id: match.id,
    groupId: match.groupId,
    fieldId: match.fieldId,
    homeId: match.homeApplicationId ?? match.homeExternalTeamId ?? null,
    awayId: match.awayApplicationId ?? match.awayExternalTeamId ?? null,
    scheduledAt: match.scheduledAt,
    durationMinutes: match.durationMinutes,
    status: match.status,
    phase: match.phase,
    round: match.round,
    sortOrder: match.sortOrder,
    pausedAt: match.pausedAt ?? null,
    manualOverride: Boolean(match.manualOverride),
  };
}
