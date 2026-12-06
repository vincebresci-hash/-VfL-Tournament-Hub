"use client";

import { useId, useState, type ReactNode } from "react";
import { IconChevron } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

type ControlCollapsibleFrameProps = {
  title: string;
  titleAs?: "h2" | "h3";
  description?: string;
  ariaLabel: string;
  defaultOpen?: boolean;
  headerActions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Forwarded onto the outer section (e.g. data-control-time="true"). */
  sectionProps?: Record<string, string>;
};

/**
 * Shared collapsible shell for Control HQ side panels.
 * Defaults to open so authenticated E2E / Owner Preview still see content.
 */
export function ControlCollapsibleFrame({
  title,
  titleAs = "h2",
  description,
  ariaLabel,
  defaultOpen = true,
  headerActions,
  children,
  className,
  sectionProps,
}: ControlCollapsibleFrameProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const TitleTag = titleAs;

  return (
    <section
      className={cn("border border-line bg-white p-4 sm:p-5", className)}
      aria-label={ariaLabel}
      {...sectionProps}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <button
          type="button"
          className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((current) => !current)}
          data-control-collapse-toggle="true"
        >
          <div className="min-w-0 flex-1">
            <TitleTag className="font-display text-2xl font-bold tracking-wide text-navy uppercase">
              {title}
            </TitleTag>
            {description ? (
              <p className="mt-2 max-w-2xl text-[14px] leading-6 text-muted">
                {description}
              </p>
            ) : null}
          </div>
          <IconChevron
            className={cn(
              "mt-1 h-5 w-5 shrink-0 text-brand-blue transition-transform",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </button>
        {headerActions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {headerActions}
          </div>
        ) : null}
      </header>

      <div
        id={panelId}
        role="region"
        aria-label={title}
        hidden={!open}
        className={cn("mt-4 grid gap-4", !open && "hidden")}
        data-control-collapse-body={open ? "open" : "closed"}
      >
        {children}
      </div>
    </section>
  );
}
