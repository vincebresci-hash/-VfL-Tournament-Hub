"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireResultsManage } from "@/lib/rbac/action-access";
import type { Json } from "@/lib/supabase/database";

export type GroupAutoFinishSetting = {
  enabled: boolean;
  canChange: boolean;
  reason: "live" | "locked" | "bambini" | null;
};
type Result = { setting: GroupAutoFinishSetting | null; error: string | null };

function parse(value: Json | null): GroupAutoFinishSetting | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  if (typeof value.enabled !== "boolean" || typeof value.can_change !== "boolean") return null;
  const reason = value.reason;
  if (reason !== null && reason !== "live" && reason !== "locked" && reason !== "bambini") return null;
  return { enabled: value.enabled, canChange: value.can_change, reason };
}
function isUuid(value: string) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export async function getGroupAutoFinishSetting(tournamentId: string): Promise<Result> {
  const access = await requireResultsManage();
  if (access.error || !isUuid(tournamentId)) return { setting: null, error: "Keine Berechtigung." };
  const db = await createClient();
  const { data, error } = await db.rpc("get_group_auto_finish", { p_tournament_id: tournamentId });
  const setting = error ? null : parse(data);
  return { setting, error: setting ? null : "Automatische Spielbeendigung ist in dieser Umgebung noch nicht verfügbar." };
}
export async function setGroupAutoFinishAction(tournamentId: string, enabled: boolean): Promise<Result> {
  if (process.env.VERCEL_ENV === "preview") return { setting: null, error: "Testvorschau – keine Änderungen an produktiven Daten." };
  const access = await requireResultsManage();
  if (access.error || !isUuid(tournamentId) || typeof enabled !== "boolean") return { setting: null, error: "Keine Berechtigung oder ungültige Auswahl." };
  const db = await createClient();
  const { data, error } = await db.rpc("set_group_auto_finish", { p_tournament_id: tournamentId, p_enabled: enabled });
  if (error) return { setting: null, error: error.code === "23514" ? "Bitte erst laufende Spiele beenden. Turnier darf nicht abgeschlossen sein." : "Die Einstellung konnte nicht gespeichert werden." };
  const setting = parse(data);
  if (!setting) return { setting: null, error: "Die Einstellung konnte nicht bestätigt werden." };
  revalidatePath(`/admin/turniere/${tournamentId}/steuerung`);
  return { setting, error: null };
}
