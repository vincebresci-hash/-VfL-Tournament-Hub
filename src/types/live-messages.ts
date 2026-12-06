/**
 * Release 7.1E — live message types.
 *
 * `LiveMessageRecord` is the full (admin/helper) shape. `PublicLiveMessage` is a
 * deliberately narrow DTO for the public live page: it carries NO audience,
 * field_id or author information, so a public render cannot leak scoping data.
 */

export const LIVE_MESSAGE_CATEGORIES = [
  "delay",
  "info",
  "emergency",
  "helper",
  "system",
] as const;
export type LiveMessageCategory = (typeof LIVE_MESSAGE_CATEGORIES)[number];

export const LIVE_MESSAGE_AUDIENCES = ["public", "helpers", "fields"] as const;
export type LiveMessageAudience = (typeof LIVE_MESSAGE_AUDIENCES)[number];

export const LIVE_MESSAGE_STATUSES = ["draft", "published", "withdrawn"] as const;
export type LiveMessageStatus = (typeof LIVE_MESSAGE_STATUSES)[number];

export const LIVE_MESSAGE_TITLE_MAX = 120;
export const LIVE_MESSAGE_BODY_MAX = 1000;

export const LIVE_MESSAGE_CATEGORY_LABELS: Record<LiveMessageCategory, string> = {
  delay: "Verspätung",
  info: "Info",
  emergency: "Notfall",
  helper: "Helfer",
  system: "System",
};

export const LIVE_MESSAGE_AUDIENCE_LABELS: Record<LiveMessageAudience, string> = {
  public: "Öffentlich (Live-Seite)",
  helpers: "Alle Helfer",
  fields: "Nur ein Feld (Helfer)",
};

export const LIVE_MESSAGE_STATUS_LABELS: Record<LiveMessageStatus, string> = {
  draft: "Entwurf",
  published: "Veröffentlicht",
  withdrawn: "Zurückgezogen",
};

export type LiveMessageRecord = {
  id: string;
  tournamentId: string;
  category: LiveMessageCategory;
  audience: LiveMessageAudience;
  fieldId: string | null;
  title: string;
  body: string;
  status: LiveMessageStatus;
  pinned: boolean;
  publishAt: string | null;
  expiresAt: string | null;
  withdrawnAt: string | null;
  surfaceLive: boolean;
  surfaceArena: boolean;
  createdAt: string;
  updatedAt: string;
};

/** Public live page DTO — intentionally without audience / field / author. */
export type PublicLiveMessage = {
  id: string;
  category: LiveMessageCategory;
  title: string;
  body: string;
  pinned: boolean;
  publishedAt: string;
  expiresAt: string | null;
};

/** Helper page DTO — includes the scope label but no author information. */
export type HelperLiveMessage = {
  id: string;
  category: LiveMessageCategory;
  audience: LiveMessageAudience;
  fieldId: string | null;
  title: string;
  body: string;
  pinned: boolean;
  publishedAt: string;
  expiresAt: string | null;
};

/** Raw (unsanitized) admin form input. */
export type LiveMessageInput = {
  category: string;
  audience: string;
  fieldId?: string | null;
  title: string;
  body: string;
  pinned?: boolean;
  publishAt?: string | null;
  expiresAt?: string | null;
  surfaceLive?: boolean;
  surfaceArena?: boolean;
};

/** Validated + sanitized input, safe to persist. */
export type SanitizedLiveMessageInput = {
  category: LiveMessageCategory;
  audience: LiveMessageAudience;
  fieldId: string | null;
  title: string;
  body: string;
  pinned: boolean;
  publishAt: string | null;
  expiresAt: string | null;
  surfaceLive: boolean;
  surfaceArena: boolean;
};
