"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createLiveMessageAction,
  deleteLiveMessageDraftAction,
  previewLiveMessageAction,
  publishLiveMessageAction,
  setLiveMessageExpiryAction,
  setLiveMessagePinnedAction,
  updateLiveMessageAction,
  withdrawLiveMessageAction,
  type LiveMessageActionResult,
  type LiveMessagePreview,
} from "@/lib/db/live-message-actions";
import { datetimeLocalToIso, isoToDatetimeLocal } from "@/lib/schedule/datetime";
import { formatPredictionDateTime } from "@/lib/control/time-predictions";
import { cn } from "@/lib/cn";
import {
  LIVE_MESSAGE_AUDIENCES,
  LIVE_MESSAGE_AUDIENCE_LABELS,
  LIVE_MESSAGE_BODY_MAX,
  LIVE_MESSAGE_CATEGORIES,
  LIVE_MESSAGE_CATEGORY_LABELS,
  LIVE_MESSAGE_STATUS_LABELS,
  LIVE_MESSAGE_TITLE_MAX,
  type LiveMessageAudience,
  type LiveMessageCategory,
  type LiveMessageInput,
  type LiveMessageRecord,
  type LiveMessageStatus,
} from "@/types/live-messages";

/**
 * Release 7.1E — live messages on the Steuerung page: full admin CRUD/history.
 *
 * Messages are created as DRAFT; "Veröffentlichen" is always an explicit click.
 * The preview shows exactly who will see the message (public / helpers / one field).
 */

type FieldOption = { id: string; name: string };

type LiveMessagesPanelProps = {
  tournamentId: string;
  messages: LiveMessageRecord[];
  fields: FieldOption[];
  ready: boolean;
  loadError: string | null;
  /** Server timestamp at render time (for the scheduled/expired labels). */
  serverNowIso: string;
};

type FormState = {
  category: LiveMessageCategory;
  audience: LiveMessageAudience;
  fieldId: string;
  title: string;
  body: string;
  pinned: boolean;
  publishAt: string;
  expiresAt: string;
  surfaceLive: boolean;
  surfaceArena: boolean;
};

const emptyForm: FormState = {
  category: "info",
  audience: "public",
  fieldId: "",
  title: "",
  body: "",
  pinned: false,
  publishAt: "",
  expiresAt: "",
  surfaceLive: true,
  surfaceArena: false,
};

const button =
  "inline-flex h-10 items-center justify-center border px-3 text-[12px] font-semibold tracking-[0.08em] uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow disabled:cursor-not-allowed disabled:opacity-50";
const primary = `${button} border-navy bg-navy text-white hover:bg-navy-soft`;
const secondary = `${button} border-line bg-white text-ink hover:border-navy/25`;
const danger = `${button} border-red-300 bg-white text-red-800 hover:bg-red-50`;
const input =
  "w-full border border-line bg-white px-3 py-2 text-[14px] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-yellow";
const label = "grid gap-1 text-[12px] font-semibold text-navy";

function toInput(form: FormState): LiveMessageInput {
  return {
    category: form.category,
    audience: form.audience,
    fieldId: form.audience === "fields" ? form.fieldId || null : null,
    title: form.title,
    body: form.body,
    pinned: form.pinned,
    publishAt: form.publishAt ? datetimeLocalToIso(form.publishAt) : null,
    expiresAt: form.expiresAt ? datetimeLocalToIso(form.expiresAt) : null,
    surfaceLive: form.surfaceLive,
    surfaceArena: form.surfaceArena,
  };
}

function fromMessage(message: LiveMessageRecord): FormState {
  return {
    category: message.category,
    audience: message.audience,
    fieldId: message.fieldId ?? "",
    title: message.title,
    body: message.body,
    pinned: message.pinned,
    publishAt: isoToDatetimeLocal(message.publishAt),
    expiresAt: isoToDatetimeLocal(message.expiresAt),
    surfaceLive: message.surfaceLive,
    surfaceArena: message.surfaceArena,
  };
}

function liveState(message: LiveMessageRecord, nowMs: number) {
  if (message.status === "draft") return "Entwurf";
  if (message.status === "withdrawn") return "Zurückgezogen";
  if (message.publishAt && Date.parse(message.publishAt) > nowMs) return "Geplant";
  if (message.expiresAt && Date.parse(message.expiresAt) <= nowMs) return "Abgelaufen";
  return "Live";
}

type MessageActionKind =
  | "publish"
  | "withdraw"
  | "pin"
  | "unpin"
  | "delete"
  | "clear-expiry"
  | "expire-now";

function MessageRow({
  message,
  fields,
  nowMs,
  pending,
  onEdit,
  onAction,
}: {
  message: LiveMessageRecord;
  fields: FieldOption[];
  nowMs: number;
  pending: boolean;
  onEdit: (message: LiveMessageRecord) => void;
  onAction: (kind: MessageActionKind, message: LiveMessageRecord) => void;
}) {
  const state = liveState(message, nowMs);
  const fieldName = message.fieldId
    ? (fields.find((field) => field.id === message.fieldId)?.name ?? "Feld")
    : null;

  return (
    <li
      className={cn(
        "grid gap-2 border px-3 py-3",
        state === "Live" ? "border-brand-yellow bg-[#fff8e0]" : "border-line bg-white",
      )}
      data-live-message-row={message.id}
      data-live-message-status={message.status}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
            {LIVE_MESSAGE_CATEGORY_LABELS[message.category]} ·{" "}
            {LIVE_MESSAGE_AUDIENCE_LABELS[message.audience]}
            {fieldName ? ` · ${fieldName}` : ""}
            {message.pinned ? " · Angeheftet" : ""}
          </p>
          <p className="mt-1 text-[15px] font-semibold text-navy">{message.title}</p>
        </div>
        <span className="shrink-0 border border-line bg-white px-2 py-1 text-[11px] font-semibold tracking-[0.08em] uppercase">
          {state}
        </span>
      </div>
      <p className="text-[13px] leading-5 whitespace-pre-line text-ink">{message.body}</p>
      <p className="text-[12px] text-muted">
        Erstellt {formatPredictionDateTime(message.createdAt)}
        {message.publishAt ? ` · Veröffentlichung ${formatPredictionDateTime(message.publishAt)}` : ""}
        {message.expiresAt ? ` · Läuft ab ${formatPredictionDateTime(message.expiresAt)}` : ""}
        {message.withdrawnAt ? ` · Zurückgezogen ${formatPredictionDateTime(message.withdrawnAt)}` : ""}
        {message.surfaceArena ? " · Arena-Flag" : ""}
      </p>
      <div className="flex flex-wrap gap-2">
        {message.status !== "withdrawn" ? (
          <button type="button" className={secondary} disabled={pending} onClick={() => onEdit(message)}>
            Bearbeiten
          </button>
        ) : null}
        {message.status !== "published" ? (
          <button
            type="button"
            className={primary}
            disabled={pending}
            onClick={() => onAction("publish", message)}
            data-live-message-action="publish"
          >
            {message.status === "withdrawn" ? "Erneut veröffentlichen" : "Veröffentlichen"}
          </button>
        ) : (
          <button
            type="button"
            className={danger}
            disabled={pending}
            onClick={() => onAction("withdraw", message)}
            data-live-message-action="withdraw"
          >
            Zurückziehen
          </button>
        )}
        {message.status !== "withdrawn" ? (
          <button
            type="button"
            className={secondary}
            disabled={pending}
            onClick={() => onAction(message.pinned ? "unpin" : "pin", message)}
          >
            {message.pinned ? "Lösen" : "Anheften"}
          </button>
        ) : null}
        {message.status === "published" && message.expiresAt === null ? (
          <button type="button" className={secondary} disabled={pending} onClick={() => onAction("expire-now", message)}>
            Jetzt ablaufen lassen
          </button>
        ) : null}
        {message.status !== "withdrawn" && message.expiresAt ? (
          <button type="button" className={secondary} disabled={pending} onClick={() => onAction("clear-expiry", message)}>
            Ablauf entfernen
          </button>
        ) : null}
        {message.status === "draft" ? (
          <button type="button" className={danger} disabled={pending} onClick={() => onAction("delete", message)}>
            Entwurf löschen
          </button>
        ) : null}
      </div>
    </li>
  );
}

export function LiveMessagesPanel({
  tournamentId,
  messages,
  fields,
  ready,
  loadError,
  serverNowIso,
}: LiveMessagesPanelProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [preview, setPreview] = useState<LiveMessagePreview["preview"] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmWithdraw, setConfirmWithdraw] = useState<LiveMessageRecord | null>(null);

  const nowMs = Date.parse(serverNowIso);
  const groups: Array<{ status: LiveMessageStatus; title: string }> = [
    { status: "published", title: "Veröffentlicht" },
    { status: "draft", title: "Entwürfe" },
    { status: "withdrawn", title: "Verlauf (zurückgezogen)" },
  ];

  function patch(update: Partial<FormState>) {
    setForm((current) => ({ ...current, ...update }));
    setPreview(null);
  }

  function reset() {
    setForm(emptyForm);
    setEditingId(null);
    setPreview(null);
  }

  function finish(outcome: LiveMessageActionResult, okNotice: string, clearForm = false) {
    if (outcome.error) {
      setError(outcome.error);
      return false;
    }
    setNotice(okNotice);
    if (clearForm) reset();
    router.refresh();
    return true;
  }

  function runPreview() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const outcome = await previewLiveMessageAction(tournamentId, toInput(form));
      if (outcome.error || !outcome.preview) {
        setPreview(null);
        setError(outcome.error ?? "Vorschau nicht verfügbar.");
        return;
      }
      setPreview(outcome.preview);
    });
  }

  function save() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const outcome = editingId
        ? await updateLiveMessageAction(tournamentId, editingId, toInput(form))
        : await createLiveMessageAction(tournamentId, toInput(form));
      finish(
        outcome,
        editingId
          ? "Änderungen gespeichert."
          : "Entwurf gespeichert. Er ist noch nicht sichtbar – bitte bewusst veröffentlichen.",
        true,
      );
    });
  }

  function run(kind: MessageActionKind, message: LiveMessageRecord) {
    if (kind === "withdraw") {
      setConfirmWithdraw(message);
      return;
    }
    setError(null);
    setNotice(null);
    startTransition(async () => {
      switch (kind) {
        case "publish":
          finish(await publishLiveMessageAction(tournamentId, message.id), "Nachricht veröffentlicht.");
          break;
        case "pin":
        case "unpin":
          finish(
            await setLiveMessagePinnedAction(tournamentId, message.id, kind === "pin"),
            kind === "pin" ? "Nachricht angeheftet." : "Nachricht gelöst.",
          );
          break;
        case "expire-now":
          finish(
            await setLiveMessageExpiryAction(tournamentId, message.id, new Date().toISOString()),
            "Nachricht läuft jetzt ab.",
          );
          break;
        case "clear-expiry":
          finish(
            await setLiveMessageExpiryAction(tournamentId, message.id, null),
            "Ablauf entfernt.",
          );
          break;
        case "delete":
          finish(await deleteLiveMessageDraftAction(tournamentId, message.id), "Entwurf gelöscht.");
          break;
      }
    });
  }

  function confirmWithdrawNow() {
    const target = confirmWithdraw;
    if (!target) return;
    setConfirmWithdraw(null);
    setError(null);
    setNotice(null);
    startTransition(async () => {
      finish(await withdrawLiveMessageAction(tournamentId, target.id), "Nachricht zurückgezogen.");
    });
  }

  function edit(message: LiveMessageRecord) {
    setEditingId(message.id);
    setForm(fromMessage(message));
    setPreview(null);
    setError(null);
    setNotice(null);
  }

  return (
    <section
      className="grid gap-4 border border-line bg-white p-4 sm:p-5"
      data-live-messages-panel="true"
      aria-label="Live-Nachrichten"
    >
      <header>
        <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-blue uppercase">
          Release 7.1 · Live-Nachrichten
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-navy uppercase">
          Hinweise &amp; Meldungen
        </h2>
        <p className="mt-2 max-w-2xl text-[14px] leading-6 text-muted">
          Nachrichten starten immer als Entwurf. „Öffentlich“ erscheint auf der Live-Seite;
          „Alle Helfer“ und „Nur ein Feld“ sind nie öffentlich sichtbar.
        </p>
      </header>

      {!ready ? (
        <p className="border border-line bg-surface px-4 py-3 text-[14px] text-muted">
          Die Live-Nachrichten sind noch nicht eingerichtet (Migration ausstehend).
        </p>
      ) : (
        <>
          {loadError ? (
            <p role="alert" className="border border-red-300 bg-red-50 px-4 py-3 text-[14px] font-semibold text-red-800">
              {loadError}
            </p>
          ) : null}

          <div className="grid gap-3 border border-line bg-surface p-3 sm:p-4" data-live-message-form="true">
            <p className="text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
              {editingId ? "Nachricht bearbeiten" : "Neue Nachricht"}
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className={label}>
                Kategorie
                <select
                  className={input}
                  value={form.category}
                  onChange={(event) => patch({ category: event.target.value as LiveMessageCategory })}
                >
                  {LIVE_MESSAGE_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {LIVE_MESSAGE_CATEGORY_LABELS[category]}
                    </option>
                  ))}
                </select>
              </label>
              <label className={label}>
                Zielgruppe
                <select
                  className={input}
                  value={form.audience}
                  onChange={(event) =>
                    patch({
                      audience: event.target.value as LiveMessageAudience,
                      fieldId: event.target.value === "fields" ? form.fieldId : "",
                    })
                  }
                >
                  {LIVE_MESSAGE_AUDIENCES.map((audience) => (
                    <option key={audience} value={audience}>
                      {LIVE_MESSAGE_AUDIENCE_LABELS[audience]}
                    </option>
                  ))}
                </select>
              </label>
              {form.audience === "fields" ? (
                <label className={label}>
                  Feld
                  <select
                    className={input}
                    value={form.fieldId}
                    onChange={(event) => patch({ fieldId: event.target.value })}
                  >
                    <option value="">Feld wählen…</option>
                    {fields.map((field) => (
                      <option key={field.id} value={field.id}>
                        {field.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
            <label className={label}>
              Titel ({form.title.length}/{LIVE_MESSAGE_TITLE_MAX})
              <input
                className={input}
                value={form.title}
                maxLength={LIVE_MESSAGE_TITLE_MAX}
                onChange={(event) => patch({ title: event.target.value })}
              />
            </label>
            <label className={label}>
              Text ({form.body.length}/{LIVE_MESSAGE_BODY_MAX}) – reiner Text, kein HTML
              <textarea
                className={cn(input, "min-h-24")}
                value={form.body}
                maxLength={LIVE_MESSAGE_BODY_MAX}
                onChange={(event) => patch({ body: event.target.value })}
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={label}>
                Veröffentlichung planen (optional, Berlin)
                <input
                  type="datetime-local"
                  className={input}
                  value={form.publishAt}
                  onChange={(event) => patch({ publishAt: event.target.value })}
                />
              </label>
              <label className={label}>
                Läuft ab (optional, Berlin)
                <input
                  type="datetime-local"
                  className={input}
                  value={form.expiresAt}
                  onChange={(event) => patch({ expiresAt: event.target.value })}
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-4 text-[13px] text-ink">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={form.pinned} onChange={(event) => patch({ pinned: event.target.checked })} />
                Anheften
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.surfaceLive}
                  onChange={(event) => patch({ surfaceLive: event.target.checked })}
                />
                Auf Live-Seite zeigen
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.surfaceArena}
                  onChange={(event) => patch({ surfaceArena: event.target.checked })}
                />
                Arena vormerken (Release 7.2, noch ohne Anzeige)
              </label>
            </div>

            {preview ? (
              <div className="grid gap-1 border border-navy/30 bg-white p-3" data-live-message-preview="true">
                <p className="text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
                  Vorschau · {preview.categoryLabel} · {preview.audienceLabel}
                </p>
                <p className="text-[16px] font-bold text-navy">{preview.title}</p>
                <p className="text-[14px] leading-6 whitespace-pre-line">{preview.body}</p>
                <p className="text-[12px] font-semibold text-navy">{preview.visibility}</p>
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="border border-red-300 bg-red-50 px-4 py-3 text-[14px] font-semibold text-red-800">
                {error}
              </p>
            ) : null}
            {notice ? (
              <p role="status" className="border border-line bg-white px-4 py-3 text-[14px] font-semibold text-navy">
                {notice}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <button type="button" className={secondary} disabled={pending} onClick={runPreview} data-live-message-action="preview">
                Vorschau
              </button>
              <button type="button" className={primary} disabled={pending} onClick={save} data-live-message-action="save">
                {editingId ? "Änderungen speichern" : "Als Entwurf speichern"}
              </button>
              {editingId ? (
                <button type="button" className={secondary} disabled={pending} onClick={reset}>
                  Abbrechen
                </button>
              ) : null}
            </div>
          </div>

          {groups.map((group) => {
            const rows = messages.filter((message) => message.status === group.status);
            return (
              <div key={group.status} className="grid gap-2" data-live-message-group={group.status}>
                <p className="text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
                  {group.title} ({rows.length})
                </p>
                {rows.length === 0 ? (
                  <p className="text-[13px] text-muted">
                    Keine Einträge mit Status „{LIVE_MESSAGE_STATUS_LABELS[group.status]}“.
                  </p>
                ) : (
                  <ul className="grid gap-2">
                    {rows.map((message) => (
                      <MessageRow
                        key={message.id}
                        message={message}
                        fields={fields}
                        nowMs={nowMs}
                        pending={pending}
                        onEdit={edit}
                        onAction={run}
                      />
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </>
      )}

      {confirmWithdraw ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4" data-withdraw-dialog="true">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="withdraw-title"
            className="w-full max-w-md border border-line bg-white p-5"
          >
            <h3 id="withdraw-title" className="font-display text-xl font-bold tracking-wide text-navy uppercase">
              Nachricht zurückziehen?
            </h3>
            <p className="mt-3 text-[14px] leading-6 text-ink">
              „{confirmWithdraw.title}“ verschwindet sofort für alle Empfänger. Sie bleibt im Verlauf
              und kann erneut veröffentlicht werden.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" className={danger} disabled={pending} onClick={confirmWithdrawNow}>
                Ja, zurückziehen
              </button>
              <button type="button" className={secondary} onClick={() => setConfirmWithdraw(null)}>
                Abbrechen
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
