/**
 * Release 7.1.2 P0 isolation.
 *
 * Module F post-finish writes and Module E emergency applies stay off unless
 * explicitly enabled. Hiding UI is not sufficient: every write path must call
 * these gates. Optimizer preview remains a separate flag and defaults OFF.
 */

export function isModuleFWritesEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.VFL_MODULE_F_WRITES === "1";
}

export function isEmergencyScheduleWritesEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.VFL_EMERGENCY_SCHEDULE_WRITES === "1";
}

export const MODULE_F_WRITES_DISABLED_MESSAGE =
  "Die automatische K.-o.-Steuerung ist serverseitig deaktiviert, bis die atomare Speicherung freigegeben ist.";

export const EMERGENCY_WRITES_DISABLED_MESSAGE =
  "Notfall-Spielplan-Speichern ist serverseitig deaktiviert, bis die atomare Speicherung freigegeben ist.";
