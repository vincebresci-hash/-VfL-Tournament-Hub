"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AdminCard,
  AdminInfo,
  adminCardShellClass,
  adminMobileCardClass,
  adminPrimaryButtonClass,
} from "@/components/admin/AdminPanel";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { ApplicationParticipantLogoEditor } from "@/components/admin/ApplicationParticipantLogoEditor";
import { ExternalTeamLogoEditor } from "@/components/admin/ExternalTeamLogoEditor";
import { ParticipantDisplayNameEditor } from "@/components/admin/ParticipantDisplayNameEditor";
import { ParticipantClubLogo } from "@/components/tournaments/ParticipantClubLogo";
import {
  addManualTournamentParticipantAction,
  updateManualTournamentParticipantAction,
} from "@/lib/db/tournament-participants-actions";
import {
  removeParticipantFromGroupAction,
  removeTournamentParticipantAction,
} from "@/lib/db/tournament-participant-membership-actions";
import {
  participantSourceBadge,
  participantSourceLabel,
  type TournamentParticipant,
} from "@/lib/tournament-participants";

type GroupOption = {
  id: string;
  name: string;
};

type ClubOption = {
  id: string;
  name: string;
  logoUrl: string | null;
};

type TournamentParticipantsPanelProps = {
  tournamentId: string;
  participants: TournamentParticipant[];
  groups: GroupOption[];
  clubs: ClubOption[];
};

export function TournamentParticipantsPanel({
  tournamentId,
  participants,
  groups,
  clubs,
}: TournamentParticipantsPanelProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<TournamentParticipant | null>(null);
  const [logoEditingId, setLogoEditingId] = useState<string | null>(null);
  const [displayNameEditingId, setDisplayNameEditingId] = useState<string | null>(null);
  const [clubName, setClubName] = useState("");
  const [teamName, setTeamName] = useState("");
  const [ageGroup, setAgeGroup] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [groupId, setGroupId] = useState("");
  const [clubId, setClubId] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [confirm, setConfirm] = useState<
    | { kind: "remove-group"; participant: TournamentParticipant }
    | { kind: "remove-participant"; participant: TournamentParticipant }
    | null
  >(null);

  const sortedParticipants = useMemo(
    () => [...participants].sort((a, b) => a.displayName.localeCompare(b.displayName, "de")),
    [participants],
  );

  const externalParticipants = useMemo(
    () => participants.filter((entry) => Boolean(entry.externalTeamId)),
    [participants],
  );

  function resetForm() {
    setClubName("");
    setTeamName("");
    setAgeGroup("");
    setBirthYear("");
    setGroupId("");
    setClubId("");
    setLogoUrl("");
    setEditing(null);
    setShowForm(false);
  }

  function startEdit(participant: TournamentParticipant) {
    setEditing(participant);
    setShowForm(true);
    setClubName(participant.clubName);
    setTeamName(participant.teamName);
    setAgeGroup(participant.ageGroup ?? "");
    setBirthYear(participant.birthYear != null ? String(participant.birthYear) : "");
    setGroupId(participant.groupId ?? "");
    setClubId(participant.clubId ?? "");
    setLogoUrl(participant.customLogoUrl ?? "");
  }

  function runAction(action: () => Promise<{ error: string | null; notice: string | null }>) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await action();
      if (result.error) {
        setError(result.error);
        return;
      }
      setNotice(result.notice);
      resetForm();
      router.refresh();
    });
  }

  function handleLogoDone(result: { error: string | null; notice: string | null }) {
    setError(result.error);
    setNotice(result.notice);
    if (!result.error) {
      setLogoEditingId(null);
      router.refresh();
    }
  }

  return (
    <AdminCard title="Teilnehmerfeld">
      <p className="text-[14px] leading-6 text-muted">
        Alle bestätigten Turnierteilnehmer — aus Bewerbungen, MeinTurnierplan und manuellen
        Einträgen.
      </p>

      <div className="mt-4">
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
          className={adminPrimaryButtonClass}
        >
          Teilnehmer manuell hinzufügen
        </button>
      </div>

      {showForm ? (
        <form
          className={`mt-5 grid gap-3 ${adminCardShellClass} p-4`}
          onSubmit={(event) => {
            event.preventDefault();
            const payload = {
              tournamentId,
              clubName,
              teamName,
              ageGroup: ageGroup.trim() || null,
              birthYear: birthYear.trim() ? Number.parseInt(birthYear, 10) : null,
              groupId: groupId || null,
              clubId: clubId || null,
              logoUrl: logoUrl.trim() || null,
            };

            if (editing?.externalTeamId) {
              runAction(() =>
                updateManualTournamentParticipantAction({
                  ...payload,
                  externalTeamId: editing.externalTeamId!,
                }),
              );
              return;
            }

            runAction(() => addManualTournamentParticipantAction(payload));
          }}
        >
          <label className="grid gap-1 text-[13px] text-ink">
            <span className="font-semibold uppercase tracking-[0.08em]">Hub-Verein</span>
            <select
              value={clubId}
              onChange={(event) => {
                const nextId = event.target.value;
                setClubId(nextId);
                const club = clubs.find((entry) => entry.id === nextId);
                if (club) {
                  setClubName(club.name);
                }
              }}
              className="h-10 border border-line bg-white px-3"
            >
              <option value="">Kein Hub-Verein</option>
              {clubs.map((club) => (
                <option key={club.id} value={club.id}>
                  {club.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-[13px] text-ink">
            <span className="font-semibold uppercase tracking-[0.08em]">Vereinsname</span>
            <input
              value={clubName}
              onChange={(event) => setClubName(event.target.value)}
              className="h-10 border border-line px-3"
              required
            />
          </label>
          <label className="grid gap-1 text-[13px] text-ink">
            <span className="font-semibold uppercase tracking-[0.08em]">Teamname</span>
            <input
              value={teamName}
              onChange={(event) => setTeamName(event.target.value)}
              className="h-10 border border-line px-3"
              required
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-[13px] text-ink">
              <span className="font-semibold uppercase tracking-[0.08em]">Altersklasse</span>
              <input
                value={ageGroup}
                onChange={(event) => setAgeGroup(event.target.value)}
                className="h-10 border border-line px-3"
              />
            </label>
            <label className="grid gap-1 text-[13px] text-ink">
              <span className="font-semibold uppercase tracking-[0.08em]">Jahrgang</span>
              <input
                value={birthYear}
                onChange={(event) => setBirthYear(event.target.value)}
                className="h-10 border border-line px-3"
                inputMode="numeric"
              />
            </label>
          </div>
          <label className="grid gap-1 text-[13px] text-ink">
            <span className="font-semibold uppercase tracking-[0.08em]">Gruppe</span>
            <select
              value={groupId}
              onChange={(event) => setGroupId(event.target.value)}
              className="h-10 border border-line bg-white px-3"
            >
              <option value="">Keine Gruppe</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-[13px] text-ink">
            <span className="font-semibold uppercase tracking-[0.08em]">
              Logo-URL{" "}
              <span className="font-medium normal-case tracking-normal text-muted">(optional)</span>
            </span>
            <input
              value={logoUrl}
              onChange={(event) => setLogoUrl(event.target.value)}
              className="h-10 border border-line px-3"
              placeholder="https://…"
              inputMode="url"
            />
            <span className="text-[12px] text-muted">
              Optional. Hub-Verein ist nicht nötig — Logo-URL greift direkt. Für Datei-Upload
              „Logo bearbeiten“ am Eintrag nutzen (PNG/JPEG/WebP, max. 2 MB).
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-10 items-center bg-brand-yellow px-4 text-[12px] font-semibold tracking-[0.08em] text-navy uppercase disabled:opacity-50"
            >
              {pending ? "Speichere…" : editing ? "Speichern" : "Hinzufügen"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={resetForm}
              className="inline-flex h-10 items-center border border-line px-4 text-[12px] font-semibold tracking-[0.08em] text-ink uppercase"
            >
              Abbrechen
            </button>
          </div>
        </form>
      ) : null}

      {error ? (
        <p className={`mt-4 ${adminCardShellClass} px-4 py-3 text-[14px] text-brand-red`}>
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className={`mt-4 ${adminCardShellClass} px-4 py-3 text-[14px] text-ink`}>{notice}</p>
      ) : null}

      {sortedParticipants.length === 0 ? (
        <p className="mt-5 text-[14px] text-muted">Noch keine bestätigten Teilnehmer.</p>
      ) : (
        <div className="mt-5 grid gap-3">
          {sortedParticipants.map((participant) => (
            <article key={participant.id} className={adminMobileCardClass}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <ParticipantClubLogo
                    logoUrl={participant.logoUrl}
                    clubName={participant.clubName}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-[15px] font-bold tracking-wide text-ink uppercase">
                        {participant.displayName}
                      </p>
                      <button
                        type="button"
                        disabled={pending}
                        title="Teamname bearbeiten"
                        aria-label={`Teamname bearbeiten: ${participant.displayName}`}
                        onClick={() =>
                          setDisplayNameEditingId((current) =>
                            current === participant.id ? null : participant.id,
                          )
                        }
                        className="inline-flex h-8 w-8 items-center justify-center border border-line text-ink hover:bg-soft"
                      >
                        <span aria-hidden="true">✎</span>
                      </button>
                    </div>
                    <p className="mt-1 text-[13px] text-muted">
                      {participant.clubName}
                      {participant.originalTeamName
                        ? ` · ${participant.originalTeamName}`
                        : participant.teamName
                          ? ` · ${participant.teamName}`
                          : ""}
                    </p>
                  </div>
                </div>
                <span className="border border-line px-2 py-1 text-[11px] font-semibold tracking-[0.08em] text-ink uppercase">
                  {participantSourceBadge(participant.source)}
                </span>
              </div>

              <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <AdminInfo label="Quelle" value={participantSourceLabel(participant.source)} />
                <AdminInfo label="Gruppe" value={participant.groupName ?? "—"} />
                <AdminInfo label="Altersklasse" value={participant.ageGroup ?? "—"} />
                <AdminInfo
                  label="Jahrgang"
                  value={participant.birthYear != null ? String(participant.birthYear) : "—"}
                />
              </dl>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    setDisplayNameEditingId((current) =>
                      current === participant.id ? null : participant.id,
                    )
                  }
                  className="inline-flex h-9 items-center border border-line px-3 text-[12px] font-semibold tracking-[0.08em] text-ink uppercase"
                >
                  Teamname bearbeiten
                </button>
                {participant.source === "application" && participant.applicationId ? (
                  <Link
                    href={`/admin/bewerbungen/${participant.applicationId}`}
                    className="inline-flex text-[12px] font-semibold tracking-[0.08em] text-ink uppercase hover:text-brand-blue"
                  >
                    Bewerbung öffnen →
                  </Link>
                ) : null}
                {participant.source === "application" && participant.applicationId ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      setLogoEditingId((current) =>
                        current === participant.id ? null : participant.id,
                      )
                    }
                    className="inline-flex h-9 items-center border border-line px-3 text-[12px] font-semibold tracking-[0.08em] text-ink uppercase"
                  >
                    Verein &amp; Logo bearbeiten
                  </button>
                ) : null}
                {participant.externalTeamId ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      setLogoEditingId((current) =>
                        current === participant.id ? null : participant.id,
                      )
                    }
                    className="inline-flex h-9 items-center border border-line px-3 text-[12px] font-semibold tracking-[0.08em] text-ink uppercase"
                  >
                    Verein &amp; Logo bearbeiten
                  </button>
                ) : null}
                {participant.source === "manual" && participant.externalTeamId ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => startEdit(participant)}
                    className="inline-flex h-9 items-center border border-line px-3 text-[12px] font-semibold tracking-[0.08em] text-ink uppercase"
                  >
                    Bearbeiten
                  </button>
                ) : null}
                {participant.groupName ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => setConfirm({ kind: "remove-group", participant })}
                    className="inline-flex h-9 items-center border border-line px-3 text-[12px] font-semibold tracking-[0.08em] text-ink uppercase"
                  >
                    Aus Gruppe entfernen
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setConfirm({ kind: "remove-participant", participant })}
                  className="inline-flex h-9 items-center border border-line px-3 text-[12px] font-semibold tracking-[0.08em] text-ink uppercase"
                >
                  Teilnehmer entfernen
                </button>
              </div>

              {displayNameEditingId === participant.id ? (
                <ParticipantDisplayNameEditor
                  key={`${participant.id}:${participant.displayNameOverride ?? ""}:${participant.displayName}`}
                  tournamentId={tournamentId}
                  participant={participant}
                  officialClubName={
                    participant.clubId
                      ? clubs.find((club) => club.id === participant.clubId)?.name
                      : participant.clubName
                  }
                  onDone={(result) => {
                    setError(result.error);
                    setNotice(
                      [result.notice, result.duplicateWarning].filter(Boolean).join(" ") || null,
                    );
                    if (!result.error) {
                      setDisplayNameEditingId(null);
                      router.refresh();
                    }
                  }}
                  onCancel={() => setDisplayNameEditingId(null)}
                />
              ) : null}

              {participant.source === "application" &&
              participant.applicationId &&
              logoEditingId === participant.id ? (
                <ApplicationParticipantLogoEditor
                  tournamentId={tournamentId}
                  participant={participant}
                  clubs={clubs}
                  onDone={handleLogoDone}
                  onCancel={() => setLogoEditingId(null)}
                />
              ) : null}

              {participant.externalTeamId && logoEditingId === participant.id ? (
                <ExternalTeamLogoEditor
                  tournamentId={tournamentId}
                  participant={participant}
                  clubs={clubs}
                  allExternalParticipants={externalParticipants}
                  onDone={handleLogoDone}
                  onCancel={() => setLogoEditingId(null)}
                />
              ) : null}
            </article>
          ))}
        </div>
      )}

      <ConfirmModal
        open={confirm?.kind === "remove-group"}
        title={
          confirm?.kind === "remove-group"
            ? `${confirm.participant.displayName} aus ${confirm.participant.groupName ?? "Gruppe"} entfernen?`
            : ""
        }
        confirmLabel="Aus Gruppe entfernen"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const participant = confirm?.kind === "remove-group" ? confirm.participant : null;
          setConfirm(null);
          if (!participant) {
            return;
          }
          runAction(() =>
            removeParticipantFromGroupAction({
              tournamentId,
              applicationId:
                participant.source === "application" ? participant.applicationId : null,
              externalTeamId:
                participant.source === "application" ? null : participant.externalTeamId,
            }),
          );
        }}
      >
        <p className="text-[14px] leading-6 text-muted">
          Das Team bleibt Turnierteilnehmer und kann anschließend einer anderen Gruppe zugeordnet
          werden.
        </p>
      </ConfirmModal>

      <ConfirmModal
        open={confirm?.kind === "remove-participant"}
        title={
          confirm?.kind === "remove-participant"
            ? `${confirm.participant.displayName} als Teilnehmer entfernen?`
            : ""
        }
        confirmLabel="Teilnehmer entfernen"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const participant = confirm?.kind === "remove-participant" ? confirm.participant : null;
          setConfirm(null);
          if (!participant) {
            return;
          }
          runAction(() =>
            removeTournamentParticipantAction({
              tournamentId,
              applicationId:
                participant.source === "application" ? participant.applicationId : null,
              externalTeamId:
                participant.source === "application" ? null : participant.externalTeamId,
            }),
          );
        }}
      >
        <p className="text-[14px] leading-6 text-muted">
          Das Team nimmt anschließend nicht mehr am Turnier teil und wird aus seiner Gruppe
          entfernt.
        </p>
      </ConfirmModal>
    </AdminCard>
  );
}
