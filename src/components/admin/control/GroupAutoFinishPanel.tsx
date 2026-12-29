"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setGroupAutoFinishAction, type GroupAutoFinishSetting } from "@/lib/db/group-auto-finish-actions";

export function GroupAutoFinishPanel({ tournamentId, setting, error, previewReadOnly }: {
  tournamentId: string;
  setting: GroupAutoFinishSetting | null;
  error: string | null;
  previewReadOnly: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const current = setting;
  const blocked = pending || previewReadOnly || !current?.canChange;
  const change = () => {
    if (blocked || !current) return;
    startTransition(async () => {
      try {
        const result = await setGroupAutoFinishAction(tournamentId, !current.enabled);
        if (!result.setting || result.error) {
          setFeedback({ ok: false, message: result.error ?? "Speichern fehlgeschlagen." });
        } else {
          setFeedback({ ok: true, message: result.setting.enabled ? "Automatische Spielbeendigung aktiviert." : "Automatische Spielbeendigung deaktiviert." });
        }
      } catch {
        setFeedback({ ok: false, message: "Speichern konnte nicht bestätigt werden." });
      } finally { router.refresh(); }
    });
  };
  return <section data-group-auto-finish="true" className="border border-line bg-white px-5 py-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="font-display text-xl font-bold uppercase">Automatische Spielbeendigung</h2>
        <p className="mt-1 text-sm text-muted">Nur Gruppen- und Ligaspiele: Bei 00:00 wird der gespeicherte Spielstand übernommen.</p>
      </div>
      {current ? <span className={current.enabled ? "rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-900" : "rounded-full bg-surface px-3 py-1 text-sm font-semibold text-muted"}>
        {current.enabled ? "Aktiv" : "Aus"}
      </span> : null}
    </div>
    <p className="mt-2 text-sm text-muted">K.-o.-Spiele bleiben manuell. Qualifizierte Mannschaften über die K.-o.-Vorbereitung übernehmen. Kein automatischer Anstoß.</p>
    {current ? <button type="button" data-group-auto-finish-toggle="true" disabled={blocked} aria-pressed={current.enabled}
      onClick={change} className="mt-3 min-h-11 border border-line bg-brand-yellow px-4 py-2 text-sm font-bold text-navy disabled:opacity-50">
      {pending ? "Speichern …" : current.enabled ? "Automatik ausschalten" : "Automatik einschalten"}
    </button> : null}
    {previewReadOnly ? <p className="mt-2 text-xs text-muted">Testvorschau – keine Änderungen an produktiven Daten.</p> : null}
    {setting?.reason === "live" ? <p className="mt-2 text-sm text-muted">Einstellung nur zwischen Spielen ändern.</p> : null}
    {setting?.reason === "locked" ? <p className="mt-2 text-sm text-muted">Turniersteuerung bzw. K.-o.-Phase gesperrt.</p> : null}
    {!current && error ? <p className="mt-2 text-sm text-muted">{error}</p> : null}
    {feedback ? <p role={feedback.ok ? "status" : "alert"} className="mt-2 text-sm font-semibold">{feedback.message}</p> : null}
  </section>;
}
