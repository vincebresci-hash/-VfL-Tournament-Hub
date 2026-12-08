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
 * Fail-closed readiness: helper link exchange and field mutations require a
 * server-only service-role client. Never expose the key; only test presence.
 */
export function isHelperServiceConfigured() {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}
