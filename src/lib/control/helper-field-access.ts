/**
 * Release 7.1.1 P1 — multi-field helper access (pure, server- and client-safe).
 *
 * A helper token grants >= 1 fields. `field_id` (primary/default) is kept for
 * backward compatibility; `field_ids` is the authoritative granted set returned by
 * `exchange_tournament_helper_token` / `resolve_helper_session`. The database
 * enforces membership in every helper mutation RPC; these helpers only mirror the
 * rule for routing/UI and must never be the only guard.
 */

/** Selectable helper access validity (hours) in the admin panel. */
export const HELPER_EXPIRY_OPTION_HOURS = [1, 6, 12, 24] as const;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isHelperFieldUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

function coerceHelperFieldId(value: unknown): string | null {
  if (isHelperFieldUuid(value)) return value;
  if (typeof value === "string") {
    const trimmed = value.trim().replace(/^\{|\}$/g, "");
    return isHelperFieldUuid(trimmed) ? trimmed : null;
  }
  return null;
}

/**
 * Normalize requested field ids: keeps only UUID strings, drops duplicates,
 * preserves first-seen order. Returns [] when nothing valid remains.
 * Also accepts a JSON-stringified array or a Postgres `{uuid,uuid}` literal.
 */
export function normalizeHelperFieldIds(value: unknown): string[] {
  let source: unknown = value;
  if (typeof source === "string") {
    const trimmed = source.trim();
    if (trimmed.startsWith("[")) {
      try {
        source = JSON.parse(trimmed);
      } catch {
        source = trimmed;
      }
    } else if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      source = trimmed
        .slice(1, -1)
        .split(",")
        .map((part) => part.trim().replace(/^"|"$/g, ""))
        .filter(Boolean);
    }
  }
  if (!Array.isArray(source)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of source) {
    const id = coerceHelperFieldId(item);
    if (!id) continue;
    const key = id.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(id);
  }
  return out;
}

/**
 * Granted field ids from an RPC payload. A payload without a usable `field_ids`
 * array (pre-migration DB / old RPC) falls back to `[field_id]`. The primary
 * field is always part of the result.
 */
export function helperFieldIdsFromPayload(payload: {
  field_id?: unknown;
  field_ids?: unknown;
}): string[] {
  const primary = coerceHelperFieldId(payload.field_id);
  const listed = normalizeHelperFieldIds(payload.field_ids);
  if (listed.length === 0) {
    return primary ? [primary] : [];
  }
  if (primary && !listed.some((id) => id.toLowerCase() === primary.toLowerCase())) {
    return [primary, ...listed];
  }
  return listed;
}

export function helperCanAccessField(
  fieldIds: readonly string[],
  fieldId: string,
): boolean {
  const needle = fieldId.toLowerCase();
  return fieldIds.some((id) => id.toLowerCase() === needle);
}

/**
 * Field page routing: the requested field is shown when granted, otherwise the
 * caller redirects to the primary field.
 */
export function resolveHelperViewField(input: {
  requestedFieldId: string;
  primaryFieldId: string;
  fieldIds: readonly string[];
}): { allowed: true; fieldId: string } | { allowed: false; redirectFieldId: string } {
  if (helperCanAccessField(input.fieldIds, input.requestedFieldId)) {
    return { allowed: true, fieldId: input.requestedFieldId };
  }
  return { allowed: false, redirectFieldId: input.primaryFieldId };
}

export type HelperFieldSwitcherState = "live" | "paused" | null;

export type HelperFieldSwitcherItem = {
  id: string;
  name: string;
  /** Live/paused badge when this field currently has a running match. */
  state: HelperFieldSwitcherState;
};

/**
 * Per-field live/paused badge from status-only tournament match rows. Paused wins
 * only when no other match on that field is running un-paused.
 */
export function helperFieldLiveState(
  matches: ReadonlyArray<{
    fieldId: string | null;
    status: string;
    pausedAt: string | null;
  }>,
  fieldId: string,
): HelperFieldSwitcherState {
  let paused = false;
  for (const match of matches) {
    if (match.fieldId !== fieldId || match.status !== "live") continue;
    if (!match.pausedAt) return "live";
    paused = true;
  }
  return paused ? "paused" : null;
}

/** Granted fields (in `fieldIds` order) with names + live state; unknown ids dropped. */
export function buildHelperFieldSwitcherItems(input: {
  fieldIds: readonly string[];
  names: ReadonlyMap<string, string> | Readonly<Record<string, string>>;
  matches: ReadonlyArray<{
    fieldId: string | null;
    status: string;
    pausedAt: string | null;
  }>;
}): HelperFieldSwitcherItem[] {
  const lookup = (id: string) =>
    input.names instanceof Map
      ? input.names.get(id)
      : (input.names as Readonly<Record<string, string>>)[id];
  const items: HelperFieldSwitcherItem[] = [];
  for (const id of input.fieldIds) {
    const name = lookup(id);
    if (!name) continue;
    items.push({ id, name, state: helperFieldLiveState(input.matches, id) });
  }
  return items;
}

/** Human-readable list of field names (admin token summaries). */
export function formatHelperFieldNames(
  fieldIds: readonly string[],
  nameOf: (id: string) => string,
): string {
  return fieldIds.map(nameOf).join(", ");
}
