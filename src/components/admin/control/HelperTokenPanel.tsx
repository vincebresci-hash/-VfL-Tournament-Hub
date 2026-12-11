"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  issueHelperTokenAction,
  listHelperTokenRevealsAction,
  renewHelperTokenAction,
  revealHelperTokenAccessAction,
  revokeAllHelperTokensAction,
  revokeHelperTokenAction,
  type HelperTokenIssueResult,
  type HelperTokenRevealSummary,
  type HelperTokenSummary,
} from "@/lib/db/helper-token-actions";
import {
  HELPER_TOKEN_REVEAL_MINUTES,
  formatHelperRevealCountdown,
} from "@/lib/control/helper-token-reveal-constants";
import { HELPER_EXPIRY_OPTION_HOURS } from "@/lib/control/helper-field-access";
import { cn } from "@/lib/cn";
import { ControlCollapsibleFrame } from "@/components/admin/control/ControlCollapsibleFrame";

/**
 * Release 7.1B / 7.1.1 — admin panel for field helper access (QR / link).
 *
 * Multi-field: one access (one QR/link) may grant several fields; the primary field
 * is chosen server-side. Fields added later get no automatic rights.
 *
 * Plaintext lives only in React state while shown, plus a short-lived sealed
 * HttpOnly admin cookie (30 minutes absolute). Never browser storage or DB plaintext.
 */

type FieldOption = { id: string; name: string };

type HelperTokenPanelProps = {
  tournamentId: string;
  fields: FieldOption[];
  tokens: HelperTokenSummary[];
  initialReveals?: HelperTokenRevealSummary[];
  loadError?: string | null;
  locked?: boolean;
  /** Server-computed: exchange/mutations available on this deployment. */
  helperServiceAvailable?: boolean;
  /** Optional override for the unavailable banner (e.g. Preview-specific copy). */
  unavailableMessage?: string | null;
};

type IssuedAccess = {
  tokenId: string | null;
  fieldName: string;
  label: string;
  url: string;
  qrDataUrl: string | null;
  expiresAt: string;
  revealExpiresAt: string | null;
};

const EXPIRY_OPTIONS = HELPER_EXPIRY_OPTION_HOURS.map((hours) => ({
  hours,
  label: hours === 1 ? "1 Stunde" : `${hours} Stunden`,
}));

const button =
  "inline-flex h-11 items-center justify-center border px-4 text-[12px] font-semibold tracking-[0.08em] uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow disabled:cursor-not-allowed disabled:opacity-50";
const primary = `${button} border-navy bg-navy text-white hover:bg-navy-soft`;
const secondary = `${button} border-line bg-white text-ink hover:border-navy/25`;
const danger = `${button} border-red-300 bg-white text-red-800 hover:bg-red-50`;

const stateLabel: Record<HelperTokenSummary["state"], string> = {
  active: "Aktiv",
  expiring: "Bald ablaufend",
  expired: "Abgelaufen",
  revoked: "Widerrufen",
};

function formatRemaining(expiresAt: string) {
  const ms = Math.max(0, Date.parse(expiresAt) - Date.now());
  if (ms <= 0) return "0:00:00";
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

function chosenDurationHours(createdAt: string, expiresAt: string) {
  const ms = Date.parse(expiresAt) - Date.parse(createdAt);
  if (!Number.isFinite(ms) || ms <= 0) return null;
  return Math.round(ms / (60 * 60 * 1000));
}

function formatDateTime(iso: string | null) {
  if (!iso) return "–";
  return new Date(iso).toLocaleString("de-DE", {
    timeZone: "Europe/Berlin",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function printAccess(access: IssuedAccess) {
  const win = window.open("", "_blank", "width=720,height=900");
  if (!win) return;
  win.document.write(`<!doctype html><html lang="de"><head><meta charset="utf-8">
<title>Helfer-Zugang ${escapeHtml(access.fieldName)}</title>
<style>body{font-family:Arial,sans-serif;text-align:center;padding:32px;color:#070b12}
h1{font-size:28px;margin:0 0 4px}p{font-size:14px;margin:6px 0}img{width:320px;height:320px}
.url{word-break:break-all;font-size:11px;color:#444;margin-top:12px}</style></head><body>
<h1>${escapeHtml(access.fieldName)}</h1><p>${escapeHtml(access.label)}</p>
${access.qrDataUrl ? `<img src="${access.qrDataUrl}" alt="Helfer-QR">` : ""}
<p>Gültig bis ${escapeHtml(formatDateTime(access.expiresAt))}</p>
<p class="url">${escapeHtml(access.url)}</p>
<p>Nur für Helfer an den genannten Feldern. Nicht weitergeben.</p>
<script>window.onload=function(){window.print()}</script></body></html>`);
  win.document.close();
}

function pruneReveals(reveals: HelperTokenRevealSummary[], nowMs = Date.now()) {
  return reveals.filter((item) => Date.parse(item.revealExpiresAt) > nowMs);
}

export function HelperTokenPanel({
  tournamentId,
  fields,
  tokens,
  initialReveals = [],
  loadError = null,
  locked = false,
  helperServiceAvailable = true,
  unavailableMessage = null,
}: HelperTokenPanelProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selectedFieldIds, setSelectedFieldIds] = useState<string[]>(() =>
    fields[0] ? [fields[0].id] : [],
  );
  const [label, setLabel] = useState("");
  const [hours, setHours] = useState<number>(12);
  const [error, setError] = useState<string | null>(loadError);
  const [notice, setNotice] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedAccess | null>(null);
  const [copied, setCopied] = useState(false);
  const [reveals, setReveals] = useState(() => pruneReveals(initialReveals));
  const [nowMs, setNowMs] = useState(() => Date.now());

  const fieldName = (id: string) =>
    fields.find((field) => field.id === id)?.name ?? "Feld";
  /** Names of all granted fields in field order (fallback: given order). */
  const fieldNames = (ids: readonly string[]) => {
    const ordered = [
      ...fields.filter((field) => ids.includes(field.id)).map((field) => field.id),
      ...ids.filter((id) => !fields.some((field) => field.id === id)),
    ];
    return ordered.map(fieldName).join(", ");
  };
  const tokenFieldNames = (token: HelperTokenSummary) =>
    fieldNames(token.fieldIds?.length ? token.fieldIds : [token.fieldId]);
  const toggleField = (id: string) =>
    setSelectedFieldIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  const selectAllFields = () =>
    setSelectedFieldIds(fields.map((field) => field.id));
  const clearFields = () => setSelectedFieldIds([]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = Date.now();
      setNowMs(next);
      setReveals((current) => pruneReveals(current, next));
      setIssued((current) => {
        if (!current?.revealExpiresAt) return current;
        if (Date.parse(current.revealExpiresAt) > next) return current;
        return null;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function showIssued(
    result: HelperTokenIssueResult,
    fallbackFieldIds: string[],
  ) {
    if (!result.accessUrl || !result.expiresAt) return;
    let qrDataUrl: string | null = null;
    try {
      qrDataUrl = await QRCode.toDataURL(result.accessUrl, {
        margin: 2,
        width: 320,
        errorCorrectionLevel: "M",
        color: { dark: "#070b12", light: "#ffffff" },
      });
    } catch {
      qrDataUrl = null;
    }
    setCopied(false);
    const revealExpiresAt = result.revealExpiresAt ?? null;
    setIssued({
      tokenId: result.tokenId ?? null,
      fieldName: fieldNames(
        result.fieldIds?.length
          ? result.fieldIds
          : result.fieldId
            ? [result.fieldId]
            : fallbackFieldIds,
      ),
      label: result.label ?? "",
      url: result.accessUrl,
      qrDataUrl,
      expiresAt: result.expiresAt,
      revealExpiresAt,
    });
    if (result.tokenId && revealExpiresAt) {
      setReveals((current) =>
        pruneReveals([
          {
            tokenId: result.tokenId!,
            tournamentId,
            fieldId: result.fieldId ?? fallbackFieldIds[0] ?? "",
            label: result.label ?? "",
            createdAt: new Date().toISOString(),
            revealExpiresAt,
            accessExpiresAt: result.expiresAt!,
          },
          ...current.filter((item) => item.tokenId !== result.tokenId),
        ]),
      );
    }
  }

  function refreshReveals() {
    startTransition(async () => {
      const listed = await listHelperTokenRevealsAction(tournamentId);
      if (!listed.error) {
        setReveals(pruneReveals(listed.reveals));
      }
    });
  }

  function run(task: () => Promise<void>) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      await task();
      router.refresh();
      refreshReveals();
    });
  }

  function issue() {
    run(async () => {
      const result = await issueHelperTokenAction(
        tournamentId,
        fields
          .map((field) => field.id)
          .filter((id) => selectedFieldIds.includes(id)),
        label,
        hours,
      );
      if (result.error) {
        setError(result.error);
        return;
      }
      setLabel("");
      setNotice(
        `Helfer-Zugang erstellt. QR und Link sind ${HELPER_TOKEN_REVEAL_MINUTES} Minuten erneut abrufbar.`,
      );
      await showIssued(result, selectedFieldIds);
    });
  }

  function renew(token: HelperTokenSummary) {
    run(async () => {
      const result = await renewHelperTokenAction(tournamentId, token.id, hours);
      if (result.error) {
        setError(result.error);
        return;
      }
      setNotice(
        `Helfer-Zugang erneuert. Der alte Link ist ungültig. Neuer QR ${HELPER_TOKEN_REVEAL_MINUTES} Minuten abrufbar.`,
      );
      await showIssued(result, token.fieldIds?.length ? token.fieldIds : [token.fieldId]);
    });
  }

  function revoke(token: HelperTokenSummary) {
    run(async () => {
      const result = await revokeHelperTokenAction(tournamentId, token.id);
      if (result.error) {
        setError(result.error);
        return;
      }
      setIssued((current) => (current?.tokenId === token.id ? null : current));
      setReveals((current) => current.filter((item) => item.tokenId !== token.id));
      setNotice(`Zugang „${token.label}“ widerrufen.`);
    });
  }

  function disableAll() {
    if (!window.confirm("Alle Helfer-Zugänge dieses Turniers deaktivieren?")) return;
    run(async () => {
      const result = await revokeAllHelperTokensAction(tournamentId);
      if (result.error) {
        setError(result.error);
        return;
      }
      setIssued(null);
      setReveals([]);
      setNotice(`${result.revokedTokens ?? 0} Helfer-Zugang/-Zugänge deaktiviert.`);
    });
  }

  function revealAgain(tokenId: string) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await revealHelperTokenAccessAction(tournamentId, tokenId);
      if (result.error) {
        setError(result.error);
        setReveals((current) => current.filter((item) => item.tokenId !== tokenId));
        return;
      }
      await showIssued(
        result,
        result.fieldId
          ? [result.fieldId]
          : (tokens.find((token) => token.id === tokenId)?.fieldIds ?? []),
      );
      setNotice("QR und Link erneut geladen (temporäre Abrufanzeige).");
    });
  }

  async function copyUrl() {
    if (!issued) return;
    try {
      await navigator.clipboard.writeText(issued.url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const activeCount = tokens.filter(
    (token) => token.state === "active" || token.state === "expiring",
  ).length;
  const canIssue =
    !locked && helperServiceAvailable && fields.length > 0 && !pending;
  const revealByTokenId = new Map(reveals.map((item) => [item.tokenId, item]));
  const revealFieldNames = (item: HelperTokenRevealSummary) => {
    const token = tokens.find((entry) => entry.id === item.tokenId);
    return token ? tokenFieldNames(token) : fieldName(item.fieldId);
  };
  const revealCountdown =
    issued?.revealExpiresAt != null
      ? formatHelperRevealCountdown(issued.revealExpiresAt, nowMs)
      : null;

  return (
    <ControlCollapsibleFrame
      title="Helfer-Zugänge pro Feld"
      titleAs="h3"
      description="Helfer erfassen den Zwischenstand per QR/Link ohne Konto – nur für die freigegebenen Felder (ein oder mehrere). Das offizielle Ergebnis zählt erst mit „Spiel beenden“."
      ariaLabel="Helferzugänge"
      sectionProps={{
        id: "helfer-zugaenge",
        "data-helper-token-panel": "true",
        "data-helper-qr-protected": "true",
      }}
      headerActions={
        <button
          type="button"
          onClick={disableAll}
          disabled={pending || activeCount === 0}
          className={danger}
        >
          Alle deaktivieren
        </button>
      }
    >
      {!helperServiceAvailable ? (
        <p
          role="alert"
          data-helper-service-unavailable="true"
          className="mt-3 border border-amber-300 bg-amber-50 px-3 py-2 text-[13px] font-semibold text-amber-950"
        >
          {unavailableMessage?.trim() ||
            "Der Helfer-Dienst ist auf dieser Umgebung nicht verfügbar. Neue Zugänge werden nicht erstellt. Bitte eine Umgebung mit konfiguriertem Helfer-Dienst nutzen oder den Betrieb informieren."}
        </p>
      ) : null}

      {locked ? (
        <p className="mt-3 border border-line bg-surface px-3 py-2 text-[13px] font-semibold text-navy">
          Das Turnier ist abgeschlossen. Steuerung ist gesperrt.
        </p>
      ) : null}

      {fields.length === 0 ? (
        <p className="mt-3 border border-dashed border-line px-3 py-3 text-[13px] text-muted">
          Es sind noch keine Felder angelegt. Helfer-Zugänge sind pro Feld möglich.
        </p>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <fieldset
            className="grid gap-2 border border-line bg-white px-3 py-3 sm:col-span-3"
            data-helper-field-select="true"
          >
            <legend className="px-1 text-[12px] font-semibold text-ink">
              Felder (mindestens eines)
            </legend>
            <div className="flex flex-wrap gap-2">
              {fields.map((field) => {
                const checked = selectedFieldIds.includes(field.id);
                return (
                  <label
                    key={field.id}
                    className={cn(
                      "inline-flex min-h-11 cursor-pointer items-center gap-2 border px-3 text-[14px] font-normal text-ink",
                      checked
                        ? "border-navy bg-surface"
                        : "border-line bg-white hover:border-navy/25",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleField(field.id)}
                      className="h-4 w-4 accent-navy"
                    />
                    {field.name}
                  </label>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={selectAllFields}
                disabled={selectedFieldIds.length === fields.length}
                className={secondary}
              >
                Alle auswählen
              </button>
              <button
                type="button"
                onClick={clearFields}
                disabled={selectedFieldIds.length === 0}
                className={secondary}
              >
                Auswahl löschen
              </button>
              <span className="text-[12px] text-muted" aria-live="polite">
                {selectedFieldIds.length === 0
                  ? "Bitte mindestens ein Feld auswählen."
                  : `${selectedFieldIds.length} von ${fields.length} Feld(ern) ausgewählt. Später angelegte Felder sind nicht enthalten.`}
              </span>
            </div>
          </fieldset>
          <label className="grid gap-1 text-[12px] font-semibold text-ink">
            Bezeichnung
            <input
              value={label}
              maxLength={80}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="z. B. Helfer Vormittag"
              className="h-11 border border-line bg-white px-3 text-[14px] font-normal"
            />
          </label>
          <label className="grid gap-1 text-[12px] font-semibold text-ink">
            Gültigkeit
            <select
              value={hours}
              onChange={(event) => setHours(Number(event.target.value))}
              className="h-11 border border-line bg-white px-3 text-[14px] font-normal"
            >
              {EXPIRY_OPTIONS.map((option) => (
                <option key={option.hours} value={option.hours}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={issue}
            disabled={
              !canIssue ||
              label.trim().length === 0 ||
              selectedFieldIds.length === 0
            }
            className={primary}
          >
            Zugang erstellen
          </button>
        </div>
      )}

      {error ? (
        <p role="alert" className="mt-3 border border-red-300 bg-red-50 px-3 py-2 text-[13px] font-semibold text-red-800">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="mt-3 border border-brand-yellow bg-[#fff8e0] px-3 py-2 text-[13px] font-semibold text-navy">
          {notice}
        </p>
      ) : null}

      {issued ? (
        <div
          className="mt-4 grid gap-4 border border-brand-yellow bg-[#fff8e0] p-4 sm:grid-cols-[auto_1fr]"
          data-helper-issued="true"
          data-helper-reveal-expires-at={issued.revealExpiresAt ?? undefined}
        >
          {issued.qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- data URL QR
            <img
              src={issued.qrDataUrl}
              alt={`Helfer-QR für ${issued.fieldName}`}
              width={200}
              height={200}
              className="h-[200px] w-[200px] border border-line bg-white"
            />
          ) : null}
          <div className="min-w-0">
            <p className="text-[12px] font-semibold tracking-[0.1em] text-navy uppercase">
              {issued.fieldName} · {issued.label}
            </p>
            <p className="mt-1 text-[13px] text-muted">
              Helfer-Gültigkeit bis {formatDateTime(issued.expiresAt)}. Link und QR bleiben
              bis dahin mehrfach nutzbar (Browser schließen, Smartphone sperren, erneut
              scannen). Die Admin-Anzeige ist {HELPER_TOKEN_REVEAL_MINUTES} Minuten ab
              Erstellung erneut abrufbar — Reload verlängert diese Frist nicht.
            </p>
            {revealCountdown && issued.revealExpiresAt ? (
              <p
                className="mt-2 text-[13px] font-semibold tabular-nums text-navy"
                data-helper-reveal-countdown="true"
              >
                Anzeige noch verfügbar: {revealCountdown}
              </p>
            ) : null}
            <p className="mt-2 break-all border border-line bg-white px-3 py-2 text-[12px] text-ink">
              {issued.url}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={copyUrl} className={secondary}>
                {copied ? "Kopiert" : "Link kopieren"}
              </button>
              <button type="button" onClick={() => printAccess(issued)} className={secondary}>
                Drucken
              </button>
              <button
                type="button"
                onClick={() => setIssued(null)}
                className={secondary}
                data-helper-reveal-hide="true"
              >
                Ausblenden
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {!issued && reveals.length > 0 ? (
        <div
          className="mt-4 border border-line bg-surface px-3 py-3"
          data-helper-reveal-available="true"
        >
          <p className="text-[13px] font-semibold text-navy">
            Temporäre QR-Anzeige noch verfügbar
          </p>
          <ul className="mt-2 grid gap-2">
            {reveals.map((item) => (
              <li
                key={item.tokenId}
                className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <p className="text-[13px] text-ink">
                  {revealFieldNames(item)} · {item.label} · noch{" "}
                  <span className="font-semibold tabular-nums">
                    {formatHelperRevealCountdown(item.revealExpiresAt, nowMs)}
                  </span>
                </p>
                <button
                  type="button"
                  disabled={pending || locked}
                  onClick={() => revealAgain(item.tokenId)}
                  className={secondary}
                  data-helper-reveal-show="true"
                >
                  QR erneut anzeigen
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-5">
        <p className="mb-2 text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
          Zugänge ({activeCount} aktiv)
        </p>
        {tokens.length === 0 ? (
          <p className="text-[13px] text-muted">Noch keine Helfer-Zugänge erstellt.</p>
        ) : (
          <ul className="grid gap-2">
            {tokens.map((token) => {
              const reveal = revealByTokenId.get(token.id);
              const canReveal =
                Boolean(reveal) &&
                (token.state === "active" || token.state === "expiring") &&
                (!issued || issued.tokenId !== token.id);
              return (
                <li
                  key={token.id}
                  className={cn(
                    "flex flex-col gap-2 border px-3 py-3 sm:flex-row sm:items-center sm:justify-between",
                    token.state === "active" || token.state === "expiring"
                      ? "border-line bg-white"
                      : "border-line bg-surface text-muted",
                  )}
                  data-helper-token-state={token.state}
                >
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-ink">
                      {tokenFieldNames(token)} · {token.label}
                    </p>
                    <p className="text-[12px] text-muted">
                      {stateLabel[token.state]}
                      {chosenDurationHours(token.createdAt, token.expiresAt) != null
                        ? ` · gewählt ${chosenDurationHours(token.createdAt, token.expiresAt)} h`
                        : ""}
                      {" · "}erstellt {formatDateTime(token.createdAt)}
                      {" · "}gültig bis {formatDateTime(token.expiresAt)}
                      {token.state === "active" || token.state === "expiring"
                        ? ` · verbleibend ${formatRemaining(token.expiresAt)}`
                        : ""}
                      {" · "}zuletzt genutzt {formatDateTime(token.lastUsedAt)}
                      {reveal
                        ? ` · QR-Anzeige ${formatHelperRevealCountdown(reveal.revealExpiresAt, nowMs)}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {canReveal ? (
                      <button
                        type="button"
                        disabled={pending || locked}
                        onClick={() => revealAgain(token.id)}
                        className={secondary}
                        data-helper-reveal-show="true"
                      >
                        QR anzeigen
                      </button>
                    ) : null}
                    {token.state !== "revoked" ? (
                      <button
                        type="button"
                        disabled={pending || locked || !helperServiceAvailable}
                        onClick={() => renew(token)}
                        className={secondary}
                      >
                        Erneuern
                      </button>
                    ) : null}
                    {token.state === "active" || token.state === "expiring" ? (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => revoke(token)}
                        className={danger}
                      >
                        Widerrufen
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </ControlCollapsibleFrame>
  );
}
