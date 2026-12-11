/**
 * Helper service readiness (non-secret).
 *
 * Kept outside `"use server"` modules: Turbopack only allows async function
 * exports from server-action files. Admin UI and issuance both need this sync
 * presence check without exposing `SUPABASE_SERVICE_ROLE_KEY`.
 */

/** User-facing copy when this deployment cannot serve helper exchange/mutations. */
export const HELPER_SERVICE_UNAVAILABLE_ADMIN_MESSAGE =
  "Der Helfer-Dienst ist auf dieser Umgebung nicht verfügbar. Es wird kein neuer Zugang erstellt. Bitte die Turnierleitung / den Betrieb informieren (serverseitige Dienstkonfiguration fehlt).";

/**
 * Preview-specific copy: service intentionally/typically unset on Preview.
 * Never names or prints secret values.
 */
export const HELPER_SERVICE_UNAVAILABLE_PREVIEW_MESSAGE =
  "Preview: Helfer-Dienst hier nicht konfiguriert (serverseitige Dienstkonfiguration fehlt). Bestehende Zugänge werden nicht neu ausgestellt. Funktion wird in Production bzw. isolierten Tests mit konfiguriertem Dienst geprüft — keine produktiven Helfer-Tokens in Preview-Tests.";

/**
 * Fail-closed readiness: helper link exchange and field mutations require a
 * server-only service-role client. Never expose the key; only test presence.
 */
export function isHelperServiceConfigured() {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

/** Non-secret deployment class for admin banners. */
export function helperServiceDeploymentKind(): "preview" | "production" | "other" {
  const env = (process.env.VERCEL_ENV ?? process.env.NEXT_PUBLIC_VERCEL_ENV ?? "")
    .trim()
    .toLowerCase();
  if (env === "preview") return "preview";
  if (env === "production") return "production";
  return "other";
}

export function helperServiceUnavailableMessage(): string {
  if (helperServiceDeploymentKind() === "preview") {
    return HELPER_SERVICE_UNAVAILABLE_PREVIEW_MESSAGE;
  }
  return HELPER_SERVICE_UNAVAILABLE_ADMIN_MESSAGE;
}
