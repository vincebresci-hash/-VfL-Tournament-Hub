import sanitizeHtml from "sanitize-html";
import {
  LIVE_MESSAGE_AUDIENCES,
  LIVE_MESSAGE_BODY_MAX,
  LIVE_MESSAGE_CATEGORIES,
  LIVE_MESSAGE_TITLE_MAX,
  type LiveMessageAudience,
  type LiveMessageCategory,
  type LiveMessageInput,
  type SanitizedLiveMessageInput,
} from "@/types/live-messages";

/**
 * Release 7.1E — safe text for live messages.
 *
 * Messages are PLAIN TEXT. Reuses the repo's `sanitize-html` dependency (same
 * as the inbox sanitizer) but with an empty tag allow-list: every tag is
 * dropped (script/style content is discarded entirely), no attributes or URL
 * schemes survive, and the result is stored as text. React escapes on render;
 * `dangerouslySetInnerHTML` must never be used for message content.
 */

const ENTITY_DECODE: Array<[RegExp, string]> = [
  [/&lt;/g, "<"],
  [/&gt;/g, ">"],
  [/&quot;/g, '"'],
  [/&#39;/g, "'"],
  [/&#x27;/g, "'"],
  [/&amp;/g, "&"],
];

function stripAllTags(input: string): string {
  return sanitizeHtml(input, {
    allowedTags: [],
    allowedAttributes: {},
    allowedSchemes: [],
    disallowedTagsMode: "discard",
  });
}

function decodeBasicEntities(input: string): string {
  let out = input;
  for (const [pattern, replacement] of ENTITY_DECODE) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g;

/**
 * Plain-text sanitizer. `multiline` keeps single line breaks (body); titles are
 * collapsed to one line. Result is trimmed and length-capped.
 */
export function sanitizeLiveMessageText(
  input: string | null | undefined,
  options: { maxLength: number; multiline?: boolean },
): string {
  if (typeof input !== "string") {
    return "";
  }

  let text = decodeBasicEntities(stripAllTags(input.replace(CONTROL_CHARS, "")));

  // Entities like &lt;script&gt; decode into tag-looking text: neutralise.
  if (/<\s*\/?\s*[a-z!?]/i.test(text)) {
    text = text.replace(/[<>]/g, "");
  }

  text = text.replace(/\r\n?/g, "\n");
  if (options.multiline) {
    text = text
      .split("\n")
      .map((line) => line.replace(/[ \t]+/g, " ").trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n");
  } else {
    text = text.replace(/\s+/g, " ");
  }

  text = text.trim();
  if (text.length > options.maxLength) {
    text = text.slice(0, options.maxLength).trimEnd();
  }
  return text;
}

export function sanitizeLiveMessageTitle(input: string | null | undefined) {
  return sanitizeLiveMessageText(input, { maxLength: LIVE_MESSAGE_TITLE_MAX });
}

export function sanitizeLiveMessageBody(input: string | null | undefined) {
  return sanitizeLiveMessageText(input, {
    maxLength: LIVE_MESSAGE_BODY_MAX,
    multiline: true,
  });
}

export function isLiveMessageCategory(value: unknown): value is LiveMessageCategory {
  return (
    typeof value === "string" &&
    (LIVE_MESSAGE_CATEGORIES as readonly string[]).includes(value)
  );
}

export function isLiveMessageAudience(value: unknown): value is LiveMessageAudience {
  return (
    typeof value === "string" &&
    (LIVE_MESSAGE_AUDIENCES as readonly string[]).includes(value)
  );
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isLiveMessageUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

function parseIso(value: string | null | undefined): string | null | "invalid" {
  if (value == null || value === "") {
    return null;
  }
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? "invalid" : new Date(ms).toISOString();
}

export type LiveMessageValidation =
  | { ok: true; value: SanitizedLiveMessageInput }
  | { ok: false; error: string };

/**
 * Validate + sanitize raw admin input. Pure; never trusts client-provided
 * category/audience values and enforces the audience↔field contract that the
 * DB CHECK constraint repeats.
 */
export function validateLiveMessageInput(
  input: LiveMessageInput,
): LiveMessageValidation {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Ungültige Eingabe." };
  }
  if (!isLiveMessageCategory(input.category)) {
    return { ok: false, error: "Ungültige Kategorie." };
  }
  if (!isLiveMessageAudience(input.audience)) {
    return { ok: false, error: "Ungültige Zielgruppe." };
  }

  let fieldId: string | null = null;
  if (input.audience === "fields") {
    if (!isLiveMessageUuid(input.fieldId)) {
      return { ok: false, error: "Bitte ein Feld für diese Zielgruppe wählen." };
    }
    fieldId = input.fieldId;
  }

  const title = sanitizeLiveMessageTitle(input.title);
  if (!title) {
    return { ok: false, error: "Bitte einen Titel eingeben." };
  }
  const body = sanitizeLiveMessageBody(input.body);
  if (!body) {
    return { ok: false, error: "Bitte einen Text eingeben." };
  }

  const publishAt = parseIso(input.publishAt);
  const expiresAt = parseIso(input.expiresAt);
  if (publishAt === "invalid" || expiresAt === "invalid") {
    return { ok: false, error: "Ungültiges Datum." };
  }
  if (publishAt && expiresAt && Date.parse(expiresAt) <= Date.parse(publishAt)) {
    return { ok: false, error: "Das Ablaufdatum muss nach der Veröffentlichung liegen." };
  }

  return {
    ok: true,
    value: {
      category: input.category,
      audience: input.audience,
      fieldId,
      title,
      body,
      pinned: input.pinned === true,
      publishAt,
      expiresAt,
      surfaceLive: input.surfaceLive !== false,
      surfaceArena: input.surfaceArena === true,
    },
  };
}
