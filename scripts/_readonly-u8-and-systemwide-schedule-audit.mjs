/**
 * READ-ONLY: U8 afternoon RCA + system-wide schedule anomaly audit.
 * Uses anon key from .env.local. No writes.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const U8_AFTERNOON_ID = "6d4914a0-4b09-480d-8932-81f41a5ef9a1";
const U8_MORNING_ID = "64711cf5-f026-43a5-bd8c-d4b9cbe88e8d";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const index = line.indexOf("=");
      let value = line.slice(index + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      return [line.slice(0, index), value];
    }),
);

const sb = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL,
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  { auth: { persistSession: false } },
);

function berlinParts(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    clock: `${parts.hour}:${parts.minute}`,
  };
}

function phaseBucket(phase) {
  const p = String(phase || "").toLowerCase();
  if (p === "knockout" || p === "ko") return "knockout";
  return "group";
}

async function loadTournament(id) {
  const { data, error } = await sb
    .from("tournaments")
    .select(
      "id, name, slug, date, start_time, end_time, competition_format, status, match_duration_minutes",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

async function loadMatches(tournamentId) {
  const { data, error } = await sb
    .from("tournament_matches")
    .select(
      "id, phase, round, status, scheduled_at, sort_order, field_id, predicted_kickoff_at, actual_started_at, actual_ended_at, paused_at, home_application_id, away_application_id, home_external_team_id, away_external_team_id, home_score, away_score, next_match_id, loser_next_match_id",
    )
    .eq("tournament_id", tournamentId)
    .order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  return data || [];
}

async function loadFields(tournamentId) {
  const { data, error } = await sb
    .from("tournament_fields")
    .select("id, name, sort_order")
    .eq("tournament_id", tournamentId)
    .order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  return data || [];
}

function enrichMatch(m) {
  const berlin = berlinParts(m.scheduled_at);
  const pred = berlinParts(m.predicted_kickoff_at);
  return {
    ...m,
    phase_bucket: phaseBucket(m.phase),
    berlin_date: berlin?.date ?? null,
    berlin_clock: berlin?.clock ?? null,
    predicted_berlin_date: pred?.date ?? null,
    predicted_berlin_clock: pred?.clock ?? null,
    home: m.home_application_id ?? m.home_external_team_id,
    away: m.away_application_id ?? m.away_external_team_id,
  };
}

function analyzeTournament(tournament, matches, fields) {
  const rows = matches.map(enrichMatch);
  const group = rows.filter((m) => m.phase_bucket === "group");
  const ko = rows.filter((m) => m.phase_bucket === "knockout");
  const tDate = tournament?.date || null;

  const wrongCalendarDay = rows.filter(
    (m) => m.berlin_date && tDate && m.berlin_date !== tDate,
  );

  const groupLatest = group
    .map((m) => m.scheduled_at)
    .filter(Boolean)
    .sort()
    .at(-1);
  const koEarliest = ko
    .map((m) => m.scheduled_at)
    .filter(Boolean)
    .sort()
    .at(0);

  const koBeforeGroupComplete =
    groupLatest && koEarliest ? koEarliest < groupLatest : false;

  // Chronological first phase vs phase order anomaly: first scheduled match is KO while groups exist
  const chronological = [...rows]
    .filter((m) => m.scheduled_at)
    .sort((a, b) => String(a.scheduled_at).localeCompare(String(b.scheduled_at)));
  const firstChrono = chronological[0] || null;
  const koAppearsBeforeAnyGroup =
    Boolean(group.length && ko.length && firstChrono?.phase_bucket === "knockout");

  // Predecessor: KO with next_match links — check if predecessor scheduled after successor
  const byId = new Map(rows.map((m) => [m.id, m]));
  const predecessorOrderIssues = [];
  for (const m of rows) {
    if (m.next_match_id && byId.has(m.next_match_id)) {
      const nxt = byId.get(m.next_match_id);
      if (m.scheduled_at && nxt.scheduled_at && m.scheduled_at > nxt.scheduled_at) {
        predecessorOrderIssues.push({
          type: "feeder_after_next",
          feeder: m.id,
          next: nxt.id,
          feeder_at: m.scheduled_at,
          next_at: nxt.scheduled_at,
        });
      }
    }
    if (m.loser_next_match_id && byId.has(m.loser_next_match_id)) {
      const nxt = byId.get(m.loser_next_match_id);
      if (m.scheduled_at && nxt.scheduled_at && m.scheduled_at > nxt.scheduled_at) {
        predecessorOrderIssues.push({
          type: "loser_feeder_after_next",
          feeder: m.id,
          next: nxt.id,
          feeder_at: m.scheduled_at,
          next_at: nxt.scheduled_at,
        });
      }
    }
  }

  // Field conflicts: same field overlapping scheduled windows (duration estimate)
  const durationMin = tournament?.match_duration_minutes || 10;
  const byField = new Map();
  for (const m of rows) {
    if (!m.field_id || !m.scheduled_at) continue;
    if (!byField.has(m.field_id)) byField.set(m.field_id, []);
    byField.get(m.field_id).push(m);
  }
  const fieldConflicts = [];
  for (const [fieldId, list] of byField) {
    const sorted = [...list].sort((a, b) =>
      String(a.scheduled_at).localeCompare(String(b.scheduled_at)),
    );
    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i];
      const b = sorted[i + 1];
      const aEnd = new Date(a.scheduled_at).getTime() + durationMin * 60_000;
      const bStart = new Date(b.scheduled_at).getTime();
      if (bStart < aEnd) {
        fieldConflicts.push({
          field_id: fieldId,
          a: a.id,
          b: b.id,
          a_at: a.scheduled_at,
          b_at: b.scheduled_at,
          overlap_seconds: Math.round((aEnd - bStart) / 1000),
        });
      }
    }
  }

  // Morning/afternoon mix: clocks before 12:00 and after 13:00 on same tournament with afternoon in slug
  const clocks = rows.map((m) => m.berlin_clock).filter(Boolean);
  const morningClocks = clocks.filter((c) => c < "12:00");
  const afternoonClocks = clocks.filter((c) => c >= "13:00");
  const middayClocks = clocks.filter((c) => c >= "12:00" && c < "13:00");
  const slug = tournament?.slug || "";
  const isAfternoonSlug = /nachmittag|afternoon/i.test(slug);
  const isMorningSlug = /vormittag|morning/i.test(slug);
  const morningAfternoonMix =
    (isAfternoonSlug && morningClocks.length > 0) ||
    (isMorningSlug && afternoonClocks.length > 0);

  const prognosisDiffers = rows.filter((m) => {
    if (!m.predicted_kickoff_at || !m.scheduled_at) return false;
    return m.predicted_kickoff_at !== m.scheduled_at;
  });

  return {
    tournament: {
      id: tournament?.id,
      name: tournament?.name,
      slug: tournament?.slug,
      date: tournament?.date,
      start_time: tournament?.start_time,
      end_time: tournament?.end_time,
      competition_format: tournament?.competition_format,
      status: tournament?.status,
      match_duration_minutes: tournament?.match_duration_minutes,
    },
    fields: fields.map((f) => ({ id: f.id, name: f.name, sort_order: f.sort_order })),
    counts: {
      total: rows.length,
      group: group.length,
      knockout: ko.length,
      scheduled: rows.filter((m) => m.status === "scheduled").length,
      live: rows.filter((m) => m.status === "live").length,
      completed: rows.filter((m) => m.status === "completed").length,
    },
    anomalies: {
      wrongCalendarDayCount: wrongCalendarDay.length,
      wrongCalendarDay: wrongCalendarDay.map((m) => ({
        id: m.id,
        phase: m.phase,
        round: m.round,
        scheduled_at: m.scheduled_at,
        berlin_date: m.berlin_date,
        berlin_clock: m.berlin_clock,
        tournament_date: tDate,
      })),
      koBeforeGroupComplete,
      koAppearsBeforeAnyGroup,
      groupLatestScheduledAt: groupLatest || null,
      koEarliestScheduledAt: koEarliest || null,
      predecessorOrderIssues,
      fieldConflicts,
      morningAfternoonMix,
      morningClockCount: morningClocks.length,
      middayClockCount: middayClocks.length,
      afternoonClockCount: afternoonClocks.length,
      prognosisDiffersCount: prognosisDiffers.length,
    },
    chronologicalHead: chronological.slice(0, 12).map((m) => ({
      id: m.id,
      phase: m.phase,
      round: m.round,
      sort_order: m.sort_order,
      scheduled_at: m.scheduled_at,
      berlin_date: m.berlin_date,
      berlin_clock: m.berlin_clock,
      predicted_kickoff_at: m.predicted_kickoff_at,
    })),
    byPhaseSort: {
      groupHead: group.slice(0, 5).map((m) => ({
        id: m.id,
        sort_order: m.sort_order,
        scheduled_at: m.scheduled_at,
        berlin_clock: m.berlin_clock,
      })),
      koAll: ko.map((m) => ({
        id: m.id,
        round: m.round,
        sort_order: m.sort_order,
        scheduled_at: m.scheduled_at,
        berlin_date: m.berlin_date,
        berlin_clock: m.berlin_clock,
        predicted_kickoff_at: m.predicted_kickoff_at,
        next_match_id: m.next_match_id,
        loser_next_match_id: m.loser_next_match_id,
      })),
    },
    all: rows.map((m) => ({
      id: m.id,
      phase: m.phase,
      round: m.round,
      status: m.status,
      sort_order: m.sort_order,
      field_id: m.field_id,
      scheduled_at: m.scheduled_at,
      berlin_date: m.berlin_date,
      berlin_clock: m.berlin_clock,
      predicted_kickoff_at: m.predicted_kickoff_at,
      predicted_berlin_clock: m.predicted_berlin_clock,
      home: m.home,
      away: m.away,
      next_match_id: m.next_match_id,
      loser_next_match_id: m.loser_next_match_id,
    })),
  };
}

function severityFlags(a) {
  const flags = [];
  if (a.anomalies.wrongCalendarDayCount > 0) flags.push("wrong_calendar_day");
  if (a.anomalies.koAppearsBeforeAnyGroup) flags.push("ko_before_group_chrono");
  if (a.anomalies.koBeforeGroupComplete) flags.push("ko_interleaved_or_before_group_end");
  if (a.anomalies.predecessorOrderIssues.length) flags.push("predecessor_after_successor");
  if (a.anomalies.fieldConflicts.length) flags.push("field_time_conflict");
  if (a.anomalies.morningAfternoonMix) flags.push("morning_afternoon_mix");
  return flags;
}

const outDir = "Release-7-1-1-Hotfix/artifacts/schedule-audit";
mkdirSync(outDir, { recursive: true });

// --- U8 afternoon deep dive + morning compare ---
const u8Afternoon = await loadTournament(U8_AFTERNOON_ID);
const u8Morning = await loadTournament(U8_MORNING_ID);
const u8AfMatches = await loadMatches(U8_AFTERNOON_ID);
const u8MoMatches = await loadMatches(U8_MORNING_ID);
const u8AfFields = await loadFields(U8_AFTERNOON_ID);
const u8MoFields = await loadFields(U8_MORNING_ID);

const u8Af = analyzeTournament(u8Afternoon, u8AfMatches, u8AfFields);
const u8Mo = analyzeTournament(u8Morning, u8MoMatches, u8MoFields);

// Compare KO clocks morning vs afternoon
const moKo = u8Mo.byPhaseSort.koAll;
const afKo = u8Af.byPhaseSort.koAll;
const koClockCompare = afKo.map((af, i) => {
  const mo = moKo[i] || null;
  return {
    afternoon: {
      id: af.id,
      round: af.round,
      berlin_clock: af.berlin_clock,
      berlin_date: af.berlin_date,
      scheduled_at: af.scheduled_at,
      sort_order: af.sort_order,
    },
    morning_same_index: mo
      ? {
          id: mo.id,
          round: mo.round,
          berlin_clock: mo.berlin_clock,
          berlin_date: mo.berlin_date,
          scheduled_at: mo.scheduled_at,
          sort_order: mo.sort_order,
        }
      : null,
    clocks_equal: mo ? mo.berlin_clock === af.berlin_clock : null,
  };
});

const u8Report = {
  status: "READ_ONLY",
  focus: "u8-elektro-service-schulz-cup-nachmittags",
  u8_afternoon: u8Af,
  u8_morning: {
    tournament: u8Mo.tournament,
    counts: u8Mo.counts,
    anomalies: u8Mo.anomalies,
    koAll: u8Mo.byPhaseSort.koAll,
    chronologicalHead: u8Mo.chronologicalHead,
  },
  morning_vs_afternoon_ko_clocks: koClockCompare,
  root_cause_hypothesis: null,
};

// Root cause classification
const afFlags = severityFlags(u8Af);
let rootCause = {
  classification: "unknown",
  detail: "",
  flags: afFlags,
};
if (u8Af.anomalies.wrongCalendarDayCount > 0) {
  rootCause = {
    classification: "wrong_calendar_day",
    detail: "KO (or other) matches stored on a calendar day different from tournament.date (U14-like).",
    flags: afFlags,
  };
} else if (
  u8Af.anomalies.koAppearsBeforeAnyGroup &&
  koClockCompare.some((c) => c.clocks_equal === true)
) {
  rootCause = {
    classification: "morning_ko_times_reused_on_afternoon",
    detail:
      "Afternoon KO berlin clocks match morning KO clocks and chronologically precede afternoon group kickoffs; likely schedule generation reused morning KO times or absolute times instead of afternoon offset.",
    flags: afFlags,
  };
} else if (u8Af.anomalies.koAppearsBeforeAnyGroup) {
  rootCause = {
    classification: "ko_scheduled_before_group_chrono",
    detail:
      "KO scheduled_at values chronologically precede group matches on the same tournament date; public ISO sort shows KO first.",
    flags: afFlags,
  };
}
u8Report.root_cause_hypothesis = rootCause;

writeFileSync(`${outDir}/u8-afternoon-inventory.json`, JSON.stringify(u8Report, null, 2));

// --- System-wide audit ---
const { data: tournaments, error: tErr } = await sb
  .from("tournaments")
  .select(
    "id, name, slug, date, start_time, end_time, competition_format, status, match_duration_minutes",
  )
  .order("date", { ascending: true });
if (tErr) throw new Error(tErr.message);

const system = [];
for (const t of tournaments || []) {
  const matches = await loadMatches(t.id);
  if (!matches.length) {
    system.push({
      tournament: { id: t.id, name: t.name, slug: t.slug, date: t.date, status: t.status },
      counts: { total: 0 },
      flags: ["no_matches"],
      anomalies: {},
    });
    continue;
  }
  const fields = await loadFields(t.id);
  const a = analyzeTournament(t, matches, fields);
  const flags = severityFlags(a);
  system.push({
    tournament: a.tournament,
    counts: a.counts,
    flags,
    anomalies: {
      wrongCalendarDayCount: a.anomalies.wrongCalendarDayCount,
      wrongCalendarDay: a.anomalies.wrongCalendarDay,
      koBeforeGroupComplete: a.anomalies.koBeforeGroupComplete,
      koAppearsBeforeAnyGroup: a.anomalies.koAppearsBeforeAnyGroup,
      groupLatestScheduledAt: a.anomalies.groupLatestScheduledAt,
      koEarliestScheduledAt: a.anomalies.koEarliestScheduledAt,
      predecessorOrderIssues: a.anomalies.predecessorOrderIssues,
      fieldConflicts: a.anomalies.fieldConflicts,
      morningAfternoonMix: a.anomalies.morningAfternoonMix,
      morningClockCount: a.anomalies.morningClockCount,
      middayClockCount: a.anomalies.middayClockCount,
      afternoonClockCount: a.anomalies.afternoonClockCount,
      prognosisDiffersCount: a.anomalies.prognosisDiffersCount,
    },
    chronologicalHead: a.chronologicalHead.slice(0, 6),
    koAll: a.byPhaseSort.koAll,
  });
}

const flagged = system.filter((s) => (s.flags || []).some((f) => f !== "no_matches"));
const systemReport = {
  status: "READ_ONLY",
  captured_at: new Date().toISOString(),
  tournament_count: system.length,
  flagged_count: flagged.length,
  flag_summary: flagged.map((s) => ({
    id: s.tournament.id,
    slug: s.tournament.slug,
    name: s.tournament.name,
    date: s.tournament.date,
    flags: s.flags,
    counts: s.counts,
    wrongCalendarDayCount: s.anomalies.wrongCalendarDayCount,
    koAppearsBeforeAnyGroup: s.anomalies.koAppearsBeforeAnyGroup,
    morningAfternoonMix: s.anomalies.morningAfternoonMix,
    fieldConflictCount: s.anomalies.fieldConflicts?.length || 0,
    predecessorIssueCount: s.anomalies.predecessorOrderIssues?.length || 0,
  })),
  tournaments: system,
};

writeFileSync(`${outDir}/systemwide-schedule-audit.json`, JSON.stringify(systemReport, null, 2));

console.log(
  JSON.stringify(
    {
      u8_afternoon: {
        id: u8Af.tournament.id,
        slug: u8Af.tournament.slug,
        date: u8Af.tournament.date,
        start_time: u8Af.tournament.start_time,
        counts: u8Af.counts,
        flags: afFlags,
        root_cause: rootCause,
        ko: u8Af.byPhaseSort.koAll,
        chrono_head: u8Af.chronologicalHead.slice(0, 8),
        group_earliest: u8Af.all
          .filter((m) => m.phase === "group" || !String(m.phase).includes("knock"))
          .filter((m) => m.phase_bucket !== "knockout" && m.berlin_clock)
          .sort((a, b) => a.berlin_clock.localeCompare(b.berlin_clock))[0],
      },
      morning_vs_afternoon_equal_ko_clocks: koClockCompare.filter((c) => c.clocks_equal).length,
      system: {
        tournament_count: system.length,
        flagged_count: flagged.length,
        flag_summary: systemReport.flag_summary,
      },
    },
    null,
    2,
  ),
);
