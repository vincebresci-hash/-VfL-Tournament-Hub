"use client";

import Link from "next/link";
import { Field, SelectInput, TextInput } from "@/components/apply/FormControls";
import { adminCardShellClass } from "@/components/admin/AdminPanel";
import {
  ADMIN_COMPETITION_MODE_LABELS,
  ADMIN_COMPETITION_MODES,
  type AdminCompetitionMode,
  type ChampionsLeagueAdminDescription,
  type LeagueKnockoutCutoff,
} from "@/lib/schedule/league-admin-preview";

type ChampionsLeagueScheduleFieldsProps = {
  mode: AdminCompetitionMode;
  savedModeLabel: string;
  participantCount: number;
  participantNames: string[];
  matchesPerTeam: string;
  knockoutCutoff: LeagueKnockoutCutoff;
  restrictSameClub: boolean;
  sameClubUnverifiedCount: number;
  sameClubUnverifiedNames: string[];
  /** Detected clubs with more than one entered team (shown compactly). */
  clubIdentityGroups?: { label: string; teamNames: string[] }[];
  /** Dynamic recognition summary (teams / recognised clubs / multi-entries). */
  clubIdentitySummary?: { totalTeams: number; recognizedClubs: number; multiEntryCount: number } | null;
  participantManagementHref: string;
  description: ChampionsLeagueAdminDescription;
  onModeChange: (mode: AdminCompetitionMode) => void;
  onMatchesPerTeamChange: (value: string) => void;
  onCutoffChange: (cutoff: LeagueKnockoutCutoff) => void;
  onRestrictSameClubChange: (next: boolean) => void;
};

function countText(value: number | null) {
  return value == null ? "—" : String(value);
}

export function ChampionsLeagueScheduleFields({
  mode,
  savedModeLabel,
  participantCount,
  participantNames,
  matchesPerTeam,
  knockoutCutoff,
  restrictSameClub,
  sameClubUnverifiedCount,
  sameClubUnverifiedNames,
  clubIdentityGroups = [],
  clubIdentitySummary = null,
  participantManagementHref,
  description,
  onModeChange,
  onMatchesPerTeamChange,
  onCutoffChange,
  onRestrictSameClubChange,
}: ChampionsLeagueScheduleFieldsProps) {
  const championsLeague = mode === "champions-league";

  return (
    <div className="grid gap-4">
      <Field id="competition-mode" label="Wettbewerbsmodus">
        <SelectInput
          id="competition-mode"
          value={mode}
          onChange={(event) => onModeChange(event.target.value as AdminCompetitionMode)}
        >
          {ADMIN_COMPETITION_MODES.map((item) => (
            <option key={item} value={item}>
              {ADMIN_COMPETITION_MODE_LABELS[item]}
            </option>
          ))}
        </SelectInput>
      </Field>
      <p className="text-[13px] leading-relaxed text-muted">
        Entwurfsmodus: {ADMIN_COMPETITION_MODE_LABELS[mode]}. Aktuell gespeichert ist
        {" "}
        {savedModeLabel}. Der gewählte Modus wird erst mit „Spielplan übernehmen“
        dauerhaft gespeichert und nicht aus dem öffentlichen Spielmodus-Text abgeleitet.
      </p>

      {championsLeague ? (
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={`${adminCardShellClass} px-3.5 py-3`}>
              <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
                Teilnehmende Teams
              </p>
              <p className="mt-1.5 text-[15px] text-ink">{participantCount}</p>
              <p className="mt-2 max-h-28 overflow-y-auto text-[13px] leading-relaxed text-muted">
                {participantNames.length === 0
                  ? "Keine bestätigten Teilnehmer mit gültiger Identität."
                  : participantNames.join(" · ")}
              </p>
            </div>
            <Field id="league-matches-per-team" label="Spiele pro Team">
              <TextInput
                id="league-matches-per-team"
                inputMode="numeric"
                value={matchesPerTeam}
                onChange={(event) => onMatchesPerTeamChange(event.target.value)}
              />
            </Field>
            <Field id="league-knockout-cutoff" label="K.-o.-Qualifikation">
              <SelectInput
                id="league-knockout-cutoff"
                value={String(knockoutCutoff)}
                onChange={(event) =>
                  onCutoffChange(
                    event.target.value === "16" ? 16 : event.target.value === "8" ? 8 : 4,
                  )
                }
              >
                <option value="4">Top 4</option>
                <option value="8">Top 8</option>
                <option value="16">Top 16</option>
              </SelectInput>
            </Field>
          </div>

          <label className={`${adminCardShellClass} flex items-start gap-3 px-3.5 py-3`}>
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4"
              checked={restrictSameClub}
              onChange={(event) => onRestrictSameClubChange(event.target.checked)}
            />
            <span className="text-[13px] leading-relaxed text-ink">
              Mannschaften desselben Vereins dürfen in der Ligaphase nicht gegeneinander spielen.
              <span className="mt-0.5 block text-[12px] text-muted">
                Der Verein wird automatisch aus hinterlegter Vereinszuordnung und Mannschaftsnamen
                erkannt – eine manuelle Zuordnung ist nicht erforderlich. Lässt sich keine gültige
                Auslosung finden, erscheint eine Fehlermeldung – die Regel wird nicht stillschweigend
                gelockert.
              </span>
            </span>
          </label>

          {restrictSameClub && clubIdentitySummary ? (
            <div
              className={`${adminCardShellClass} border-[#bcd3bf] bg-[#f1f8f2] px-3.5 py-3 text-[13px] leading-relaxed text-[#2f5d3a]`}
            >
              <p className="font-semibold text-ink">Vereinsschutz aktiv</p>
              <p className="mt-0.5 text-[12px] font-medium text-ink">
                {clubIdentitySummary.totalTeams}{" "}
                {clubIdentitySummary.totalTeams === 1 ? "Mannschaft" : "Mannschaften"} ·{" "}
                {clubIdentitySummary.recognizedClubs}{" "}
                {clubIdentitySummary.recognizedClubs === 1 ? "erkannter Verein" : "erkannte Vereine"}
                {clubIdentitySummary.multiEntryCount > 0 ? (
                  <>
                    {" "}·{" "}
                    {clubIdentitySummary.multiEntryCount}{" "}
                    {clubIdentitySummary.multiEntryCount === 1 ? "Mehrfachmeldung" : "Mehrfachmeldungen"}
                  </>
                ) : null}
              </p>
              {clubIdentityGroups.length > 0 ? (
                <ul className="mt-2 grid gap-1.5">
                  {clubIdentityGroups.map((group) => (
                    <li key={group.label}>
                      <span className="font-semibold text-ink">{group.label}:</span>{" "}
                      {group.teamNames.join(", ")}
                      <span className="mt-0.5 block text-[12px] text-muted">
                        Diese Mannschaften treffen innerhalb der Ligaphase nicht aufeinander.
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="mt-2 text-[12px] text-muted">
                Keine manuelle Vereinszuordnung erforderlich.
              </p>
            </div>
          ) : null}

          {restrictSameClub && sameClubUnverifiedCount > 0 ? (
            <div
              id="same-club-identity-block"
              className={`${adminCardShellClass} border-[#e2c48a] bg-[#fff8e8] px-3.5 py-3 text-[13px] leading-relaxed text-[#7a5a1e]`}
              role="alert"
            >
              <p>
                {sameClubUnverifiedCount}{" "}
                {sameClubUnverifiedCount === 1 ? "Mannschaft hat" : "Mannschaften haben"} keinen
                verwertbaren Namen, aus dem sich ein Verein erkennen lässt. Bitte ergänze einen
                Mannschafts- oder Vereinsnamen, damit der Vereinsschutz greifen kann.
              </p>
              {sameClubUnverifiedNames.length > 0 ? (
                <p className="mt-1 font-semibold text-ink">
                  {sameClubUnverifiedNames.join(" · ")}
                </p>
              ) : null}
              <Link
                href={participantManagementHref}
                className="mt-2 inline-flex font-semibold text-ink underline decoration-[#d7a31a] underline-offset-4 hover:text-brand-blue"
              >
                Mannschaftsnamen in der Teilnehmerverwaltung ergänzen →
              </Link>
            </div>
          ) : null}

          <dl className="grid gap-3 sm:grid-cols-2">
            <div className={`${adminCardShellClass} px-3.5 py-3`}>
              <dt className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
                Erwartete Ligabegegnungen
              </dt>
              <dd className="mt-1.5 text-[15px] text-ink">
                {countText(description.expectedLeagueMatchCount)}
              </dd>
            </div>
            <div className={`${adminCardShellClass} px-3.5 py-3`}>
              <dt className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
                Erwartete K.-o.-Spiele
              </dt>
              <dd className="mt-1.5 text-[15px] text-ink">
                {countText(description.expectedKnockoutMatchCount)}
              </dd>
              <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
                Die Zahl enthält das Spiel um Platz 3. Optionale Platzierungsspiele
                um Platz 5 und Platz 7 sind nicht enthalten. Diese K.-o.-Spiele
                werden hier nicht erzeugt und nicht gespeichert.
              </p>
            </div>
          </dl>

          {participantCount % 2 === 1 ? (
            <p className="text-[13px] leading-relaxed text-muted">
              Bei ungerader Teamzahl ist eine Ligarunde ein Zyklus und kein gemeinsamer
              Anstoß. Die Vorschau plant jede Begegnung einzeln.
            </p>
          ) : null}

          {description.message ? (
            <p className={`${adminCardShellClass} border-[#e2c48a] bg-[#fff8e8] px-3.5 py-3 text-[13px] text-[#7a5a1e]`} role="alert">
              {description.message}
            </p>
          ) : (
            <p className="text-[13px] leading-relaxed text-muted">
              Die Konfiguration ist gültig. Die Vorschau verwendet die gespeicherten
              Spielfelder und Spielparameter.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
