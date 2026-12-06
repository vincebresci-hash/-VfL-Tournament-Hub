import { formatBerlinClock } from "@/lib/schedule/datetime";
import { cn } from "@/lib/cn";
import {
  LIVE_MESSAGE_CATEGORY_LABELS,
  type LiveMessageCategory,
  type PublicLiveMessage,
} from "@/types/live-messages";

/**
 * Release 7.1E — published PUBLIC live messages (pinned first).
 *
 * Only `PublicLiveMessage` DTOs are accepted: they carry no scoping or
 * author data. Text is rendered as plain text (React-escaped); never inject
 * message content as raw HTML.
 */

const toneByCategory: Record<LiveMessageCategory, string> = {
  emergency: "border-red-400 bg-red-50 text-red-900",
  delay: "border-brand-yellow bg-[#fff8e0] text-navy",
  info: "border-line bg-white text-ink",
  helper: "border-line bg-white text-ink",
  system: "border-line bg-surface text-ink",
};

export function LiveMessagesBanner({ messages }: { messages: PublicLiveMessage[] }) {
  if (messages.length === 0) {
    return null;
  }

  return (
    <section
      className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6"
      aria-label="Hinweise der Turnierleitung"
      data-live-messages="public"
    >
      <ul className="grid gap-2">
        {messages.map((message) => (
          <li
            key={message.id}
            data-live-message={message.id}
            data-live-message-pinned={message.pinned ? "true" : "false"}
            role={message.category === "emergency" ? "alert" : undefined}
            className={cn(
              "border-l-4 border px-4 py-3",
              toneByCategory[message.category],
            )}
          >
            <p className="flex flex-wrap items-center gap-2 text-[10px] font-semibold tracking-[0.12em] uppercase">
              <span>{LIVE_MESSAGE_CATEGORY_LABELS[message.category]}</span>
              {message.pinned ? <span aria-label="Angeheftet">· Angeheftet</span> : null}
              <span className="font-normal tracking-normal text-muted normal-case">
                {formatBerlinClock(message.publishedAt)}
              </span>
            </p>
            <h2 className="mt-1 font-display text-lg font-bold tracking-wide uppercase">
              {message.title}
            </h2>
            <p className="mt-1 text-[14px] leading-6 whitespace-pre-line">{message.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
