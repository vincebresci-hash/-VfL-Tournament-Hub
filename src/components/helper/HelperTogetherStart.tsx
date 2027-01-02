"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { HelperFieldView } from "@/lib/db/helper-field-queries";
import { helperTogetherStartPlan } from "@/lib/control/helper-together-start";
import { helperStartMatchesTogetherAction } from "@/lib/db/helper-live-actions";
import { formatBerlinClock } from "@/lib/schedule/datetime";

export function HelperTogetherStart({ views, expectedFieldIds, previewReadOnly }: {
  views: HelperFieldView[];
  expectedFieldIds: string[];
  previewReadOnly: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ok:boolean;text:string}|null>(null);
  const plan = helperTogetherStartPlan(views, expectedFieldIds);
  const candidate = plan && plan.waiting.length === 0 && plan.matches.length >= 2 ? plan : null;
  if (!plan && !feedback) return null;
  const start = () => {
    if (pending || previewReadOnly || !candidate) return;
    if (!navigator.onLine) { setFeedback({ok:false,text:"Keine Internetverbindung."}); return; }
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await helperStartMatchesTogetherAction(candidate.matches.map(({matchId,expectedRowVersion}) => ({matchId,expectedRowVersion})));
        setFeedback(result.error ? {ok:false,text:result.error} : {ok:true,text:candidate.matches.length+" Spiele gleichzeitig gestartet."});
      } catch {
        setFeedback({ok:false,text:"Status konnte nicht bestätigt werden. Bitte aktuelle Feldanzeige prüfen."});
      } finally { router.refresh(); }
    });
  };
  return <section data-helper-together-start="true" className="rounded-[1.1rem] border border-helper-line bg-helper-card p-4 text-helper-ink">
    <h2 className="font-display text-xl font-bold uppercase">Gemeinsamer Spielstart</h2>
    {plan ? <>
      <p className="mt-1 text-sm text-helper-muted">{plan.kickoff ? `Anstoß ${formatBerlinClock(plan.kickoff)} · ` : ""}{plan.matches.length} startbereite Felder</p>
      <ul className="my-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {plan.matches.map(m=><li key={m.fieldId} className="min-w-0 rounded-lg border border-helper-line p-2 text-sm"><strong>{m.fieldName}</strong><p className="break-words">{m.home} – {m.away}</p></li>)}
      </ul>
      {plan.waiting.length > 0 ? <div role="status" className="my-3 rounded-lg border border-helper-line p-3 text-sm">
        <p className="font-bold">Gemeinsamer Start wartet auf alle geplanten Felder.</p>
        <ul>{plan.waiting.map(m => <li key={m.fieldId}>{m.fieldName}: {m.reason}</li>)}</ul>
      </div> : null}
      <button type="button" disabled={pending||previewReadOnly||!candidate} onClick={start}
        data-helper-together-start-button="true"
        className="min-h-14 w-full rounded-lg bg-brand-yellow px-4 font-bold uppercase text-navy disabled:opacity-50">
        {pending ? "Spiele werden gestartet …" : candidate ? `Alle ${candidate.matches.length} Spiele starten` : "Warten auf alle Felder"}
      </button>
      {previewReadOnly ? <p className="mt-2 text-xs text-helper-muted">Testvorschau – keine Änderungen an produktiven Spielen.</p> : null}
    </> : null}
    {feedback ? <p role={feedback.ok ? "status" : "alert"} className="mt-2 text-sm font-semibold">{feedback.text}</p> : null}
  </section>;
}
