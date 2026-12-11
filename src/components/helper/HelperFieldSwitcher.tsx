import Link from "next/link";
import { cn } from "@/lib/cn";
import type { HelperFieldSwitcherItem } from "@/lib/control/helper-field-access";
import { helperOverviewPath } from "@/lib/control/helper-tokens";

/**
 * Release 7.1.1 P1 — compact field picker for multi-field helper access.
 *
 * Pure navigation between the fields the session already grants: plain links to
 * `/helper/feld/{id}` and optional overview (no token exchange, no session
 * extension, no mutation). The server page re-checks membership on every
 * request. Single-field access renders nothing.
 */

type HelperFieldSwitcherProps = {
  fields: HelperFieldSwitcherItem[];
  /** Active field id, or `__overview__` when on the multi-field overview. */
  activeFieldId: string;
  overviewHref?: string;
};

const badgeLabel = { live: "Live", paused: "Pause" } as const;

export function HelperFieldSwitcher({
  fields,
  activeFieldId,
  overviewHref = helperOverviewPath(),
}: HelperFieldSwitcherProps) {
  if (fields.length < 2) {
    return null;
  }

  const overviewActive = activeFieldId === "__overview__";

  return (
    <nav
      aria-label="Feld wechseln"
      data-helper-field-switcher="true"
      className="mx-auto mb-4 w-full max-w-7xl"
    >
      <p className="mb-2 text-[10px] font-semibold tracking-[0.14em] text-helper-muted uppercase">
        Meine Felder
      </p>
      <ul className="flex flex-wrap gap-2">
        <li>
          <Link
            href={overviewHref}
            prefetch={false}
            aria-current={overviewActive ? "page" : undefined}
            data-helper-overview-link="true"
            className={cn(
              "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[14px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow",
              overviewActive
                ? "border-brand-yellow bg-helper-panel text-helper-panel-ink"
                : "border-helper-line bg-helper-card text-helper-ink hover:border-helper-ink/40",
            )}
          >
            Übersicht
          </Link>
        </li>
        {fields.map((field) => {
          const active = field.id === activeFieldId;
          return (
            <li key={field.id}>
              <Link
                href={`/helper/feld/${field.id}`}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                data-helper-field-link={field.id}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[14px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow",
                  active
                    ? "border-brand-yellow bg-helper-panel text-helper-panel-ink"
                    : "border-helper-line bg-helper-card text-helper-ink hover:border-helper-ink/40",
                )}
              >
                <span>{field.name}</span>
                {field.state ? (
                  <span
                    data-helper-field-badge={field.state}
                    className={cn(
                      "inline-flex h-5 items-center rounded-full px-2 text-[10px] font-semibold tracking-[0.08em] uppercase",
                      field.state === "live"
                        ? "bg-brand-yellow text-navy"
                        : "border border-current/40 bg-transparent",
                    )}
                  >
                    {badgeLabel[field.state]}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
