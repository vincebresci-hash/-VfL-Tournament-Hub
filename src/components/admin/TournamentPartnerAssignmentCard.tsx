"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import {
  adminCardShellClass,
  adminPrimaryButtonClass,
  adminSecondaryButtonClass,
  adminSectionTitleClass,
} from "@/components/admin/AdminPanel";
import { setTournamentPartnerAssignmentsAction } from "@/lib/partners/tournament-partner-assignment-actions";
import type { AdminTournamentPartnerAssignmentState } from "@/lib/partners/queries";
import type { Partner, TournamentSponsorInput } from "@/types/partner";

type Props = {
  tournamentId: string;
  assignmentState: AdminTournamentPartnerAssignmentState;
};

function comparePartners(a: Partner, b: Partner) {
  return a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "de") || a.id.localeCompare(b.id);
}

function defaultAssignment(partnerId: string, sortOrder: number): TournamentSponsorInput {
  return {
    partnerId,
    role: "partner",
    sortOrder,
    showLive: true,
    showPublic: true,
    showPdf: true,
    showPoster: true,
  };
}

export function TournamentPartnerAssignmentCard({ tournamentId, assignmentState }: Props) {
  const router = useRouter();
  const { ready, availableActivePartners, inactiveAssignedPartners } = assignmentState;
  const options = useMemo(() => {
    const byId = new Map<string, Partner>();
    for (const partner of [...availableActivePartners, ...inactiveAssignedPartners]) {
      byId.set(partner.id, partner);
    }
    return Array.from(byId.values()).sort(comparePartners);
  }, [availableActivePartners, inactiveAssignedPartners]);

  const [assignments, setAssignments] = useState<Map<string, TournamentSponsorInput>>(
    () =>
      new Map(
        assignmentState.assignments.map((entry) => [
          entry.partner.id,
          {
            partnerId: entry.partner.id,
            role: entry.role,
            sortOrder: entry.sortOrder,
            showLive: entry.showLive,
            showPublic: entry.showPublic,
            showPdf: entry.showPdf,
            showPoster: entry.showPoster,
          },
        ]),
      ),
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function togglePartner(partnerId: string) {
    setAssignments((current) => {
      const next = new Map(current);
      if (next.has(partnerId)) next.delete(partnerId);
      else next.set(partnerId, defaultAssignment(partnerId, next.size));
      return next;
    });
  }

  function updateAssignment(partnerId: string, patch: Partial<TournamentSponsorInput>) {
    setAssignments((current) => {
      const next = new Map(current);
      const existing = next.get(partnerId);
      if (!existing) return current;
      if (patch.role === "main") {
        for (const [id, assignment] of next) {
          if (id !== partnerId && assignment.role === "main") {
            next.set(id, { ...assignment, role: "partner" });
          }
        }
      }
      next.set(partnerId, { ...existing, ...patch });
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending) return;
    setPending(true);
    setError(null);
    setNotice(null);
    const result = await setTournamentPartnerAssignmentsAction(
      tournamentId,
      Array.from(assignments.values()),
    );
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setNotice("Sponsor-Zuordnung gespeichert.");
    router.refresh();
  }

  if (!ready) {
    return (
      <section className={`${adminCardShellClass} p-4 sm:p-5`}>
        <h2 className={adminSectionTitleClass}>Partner & Sponsoren</h2>
        <p className="mt-3 text-[14px] leading-6 text-[#9a2b2b]" role="alert">
          Die Zuordnung konnte nicht geladen werden. Speichern bleibt zum Schutz bestehender Daten deaktiviert.
        </p>
      </section>
    );
  }

  return (
    <section className={`${adminCardShellClass} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className={adminSectionTitleClass}>Partner & Sponsoren</h2>
          <p className="mt-2 max-w-3xl text-[14px] leading-6 text-muted">
            Ein Hauptsponsor wird deutlich hervorgehoben. Weitere Partner können sortiert und je Ausgabe ein- oder ausgeblendet werden.
          </p>
        </div>
        <Link href="/admin/partner/neu" className={adminSecondaryButtonClass}>
          Neuen Sponsor anlegen
        </Link>
      </div>

      {error ? <p className="mt-4 text-[14px] text-[#9a2b2b]" role="alert">{error}</p> : null}
      {notice ? <p className="mt-4 text-[14px] text-ink">{notice}</p> : null}

      {options.length === 0 ? (
        <p className="mt-4 text-[14px] text-muted">Noch keine Partner vorhanden.</p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <ul className="space-y-3">
            {options.map((partner) => {
              const assignment = assignments.get(partner.id);
              const selected = Boolean(assignment);
              return (
                <li key={partner.id} className="rounded-lg border border-line bg-white p-3.5">
                  <div className="flex items-center gap-3">
                    <input
                      aria-label={`${partner.name} zuordnen`}
                      type="checkbox"
                      checked={selected}
                      onChange={() => togglePartner(partner.id)}
                      disabled={pending}
                      className="h-4 w-4"
                    />
                    <span className="relative h-10 w-16 shrink-0 overflow-hidden rounded border border-line bg-surface">
                      {partner.logoUrl ? (
                        <Image src={partner.logoUrl} alt="" fill className="object-contain p-1" sizes="64px" unoptimized />
                      ) : (
                        <span className="flex h-full items-center justify-center text-xs font-semibold text-muted">{partner.name.slice(0, 2)}</span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1 text-[14px] font-semibold text-ink">
                      {partner.name}{!partner.isActive ? " · inaktiv" : ""}
                    </span>
                  </div>

                  {assignment ? (
                    <div className="mt-3 grid gap-3 border-t border-line pt-3 lg:grid-cols-[minmax(0,1fr)_110px]">
                      <div className="flex flex-wrap gap-x-4 gap-y-2 text-[12px] text-ink">
                        <label className="inline-flex items-center gap-1.5">
                          <input type="radio" name={`role-${partner.id}`} checked={assignment.role === "main"} onChange={() => updateAssignment(partner.id, { role: "main" })} /> Hauptsponsor
                        </label>
                        <label className="inline-flex items-center gap-1.5">
                          <input type="radio" name={`role-${partner.id}`} checked={assignment.role === "partner"} onChange={() => updateAssignment(partner.id, { role: "partner" })} /> Partner
                        </label>
                        {([
                          ["showLive", "Live"], ["showPublic", "Turnierseite"], ["showPdf", "PDF"], ["showPoster", "Poster"],
                        ] as const).map(([key, label]) => (
                          <label key={key} className="inline-flex items-center gap-1.5">
                            <input type="checkbox" checked={assignment[key]} onChange={(event) => updateAssignment(partner.id, { [key]: event.target.checked })} /> {label}
                          </label>
                        ))}
                      </div>
                      <label className="text-[12px] text-muted">
                        Reihenfolge
                        <input type="number" min={0} max={9999} value={assignment.sortOrder} onChange={(event) => updateAssignment(partner.id, { sortOrder: Number(event.target.value) })} className="mt-1 h-9 w-full rounded border border-line px-2 text-ink" />
                      </label>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <button type="submit" className={adminPrimaryButtonClass} disabled={pending}>
            {pending ? "Speichern…" : "Sponsor-Zuordnung speichern"}
          </button>
        </form>
      )}
    </section>
  );
}
