import { cn } from "@/lib/cn";
import {
  LIVE_MESSAGE_CATEGORY_LABELS,
  type HelperLiveMessage,
  type LiveMessageCategory,
} from "@/types/live-messages";

/**
 * Release 7.1E — messages for ONE field helper: public + helpers + this
 * field's own messages. The list is prepared server-side by `listForHelper`.
 */

const toneByCategory: Record<LiveMessageCategory, string> = {
  emergency: "border-helper-danger-border bg-helper-danger-bg text-helper-danger-ink",
  delay: "border-brand-yellow bg-helper-notice-bg text-helper-ink",
  info: "border-helper-line bg-helper-card text-helper-ink",
  helper: "border-helper-accent bg-helper-card text-helper-ink",
  system: "border-helper-line bg-helper-surface text-helper-ink",
};

function scopeLabel(message: HelperLiveMessage) {
  if (message.audience === "fields") return "Nur dieses Feld";
  if (message.audience === "helpers") return "Nur Helfer";
  return "Öffentlich";
}

export function HelperMessages({ messages }: { messages: HelperLiveMessage[] }) {
  if (messages.length === 0) {
    return null;
  }

  return (
    <section
      className="grid gap-2"
      aria-label="Nachrichten der Turnierleitung"
      data-helper-messages="true"
    >
      <h2 className="font-display text-xl font-bold tracking-wide text-helper-heading uppercase">
        Nachrichten
      </h2>
      <ul className="grid gap-2">
        {messages.map((message) => (
          <li
            key={message.id}
            data-helper-message={message.id}
            data-helper-message-audience={message.audience}
            role={message.category === "emergency" ? "alert" : undefined}
            className={cn("border border-l-4 px-4 py-3", toneByCategory[message.category])}
          >
            <p className="flex flex-wrap items-center gap-2 text-[10px] font-semibold tracking-[0.12em] uppercase">
              <span>{LIVE_MESSAGE_CATEGORY_LABELS[message.category]}</span>
              <span className="font-normal text-helper-muted">· {scopeLabel(message)}</span>
              {message.pinned ? <span>· Angeheftet</span> : null}
            </p>
            <h3 className="mt-1 text-[16px] font-bold">{message.title}</h3>
            <p className="mt-1 text-[15px] leading-6 whitespace-pre-line">{message.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
