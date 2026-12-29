"use server";

import { revalidatePath } from "next/cache";
import { createServiceRoleClientIfConfigured } from "@/lib/supabase/service-role";
import { resolveHelperContext } from "@/lib/db/helper-field-queries";
import { helperCanAccessField, isHelperFieldUuid } from "@/lib/control/helper-field-access";
import { parseBambiniSponsorSettings, type BambiniSponsorSettings } from "@/lib/live/bambini-sponsor";

async function authorizedField(fieldId: string) {
  // Vercel previews may share the production database. Only the isolated CI/local
  // stack and an explicitly released production version may accept real writes.
  if (process.env.VERCEL_ENV === "preview" || !isHelperFieldUuid(fieldId)) return null;
  const resolved = await resolveHelperContext();
  if (!resolved.ok || !helperCanAccessField(resolved.context.fieldIds,fieldId)) return null;
  const client = createServiceRoleClientIfConfigured();
  return client ? { client, context: resolved.context } : null;
}

export async function saveHelperBambiniSponsor(fieldId: string, input: Omit<BambiniSponsorSettings,"manualAt">) {
  const auth = await authorizedField(fieldId);
  if (!auth) return { error: "Zugang ungültig oder Feld nicht freigegeben." };
  const settings = parseBambiniSponsorSettings({ ...input, manualAt: null });
  if (!settings) return { error: "Ungültige Einstellungen." };
  const { error } = await auth.client.rpc("helper_save_bambini_sponsor", {
    p_session_hash: auth.context.sessionHash, p_field_id: fieldId, p_enabled: settings.enabled,
    p_auto_start: settings.autoStart, p_auto_half: settings.autoHalf, p_auto_break: settings.autoBreak,
    p_sponsor_id: settings.sponsorId,
  });
  if (error) return { error: "Einstellungen konnten nicht gespeichert werden." };
  revalidatePath(`/helper/feld/${fieldId}`);
  return { error: null };
}

export async function presentHelperBambiniSponsor(fieldId: string) {
  const auth = await authorizedField(fieldId);
  if (!auth) return { error: "Zugang ungültig oder Feld nicht freigegeben.", manualAt: null };
  const { data, error } = await auth.client.rpc("helper_present_bambini_sponsor", {
    p_session_hash: auth.context.sessionHash, p_field_id: fieldId,
  });
  if (error || !data || typeof data !== "object" || Array.isArray(data)) {
    return { error: "Einblendung konnte nicht gespeichert werden.", manualAt: null };
  }
  if (data.ok === true && typeof data.manualAt === "string" && Number.isFinite(Date.parse(data.manualAt))) {
    // No cache invalidation or spectator refresh storm on manual announcements.
    return { error: null, manualAt: data.manualAt };
  }
  const message = data.reason === "cooldown" ? "Bitte mindestens 15 Sekunden zwischen Einblendungen warten." :
    data.reason === "disabled" ? "Die Animation ist für dieses Feld deaktiviert." :
    data.reason === "unpublished" ? "Die Live-Ansicht ist noch nicht veröffentlicht." :
    data.reason === "no_sponsor" ? "Kein gültiger Live-Sponsor ausgewählt." : "Einblendung nicht verfügbar.";
  return { error: message, manualAt: null };
}
