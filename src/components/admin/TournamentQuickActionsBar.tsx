"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import {
  adminCompactPrimaryButtonClass,
  adminCompactSecondaryButtonClass,
} from "@/components/admin/AdminPanel";
import {
  TOURNAMENT_QUICK_ACTION_DEFS,
  buildTournamentQuickActionHref,
  isQuickActionAllowed,
  publicLivePath,
  type TournamentQuickActionCapabilities,
  type TournamentQuickActionDef,
  type TournamentQuickActionTarget,
} from "@/lib/admin/tournament-quick-actions";
import { getSiteUrl } from "@/lib/site";
import { cn } from "@/lib/cn";

type TournamentQuickActionsBarProps = {
  target: TournamentQuickActionTarget;
  capabilities: TournamentQuickActionCapabilities;
  className?: string;
  compact?: boolean;
};

function audienceDataAttr(def: TournamentQuickActionDef): string {
  if (def.audience === "helper-admin") return "helper-protected";
  if (def.audience === "public") return "public";
  return "admin";
}

export function TournamentQuickActionsBar({
  target,
  capabilities,
  className,
}: TournamentQuickActionsBarProps) {
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const allowed = TOURNAMENT_QUICK_ACTION_DEFS.filter((def) =>
    isQuickActionAllowed(def, capabilities),
  );
  const alwaysPrimary = allowed.filter((def) => def.primary);
  const widePrimary = allowed.filter((def) => !def.primary && def.primaryWide);
  const mehr = allowed.filter((def) => !def.primary);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function copyLiveLink() {
    const url = `${getSiteUrl()}${publicLivePath(target.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopyNotice("Live-Link kopiert.");
    } catch {
      setCopyNotice("Kopieren fehlgeschlagen.");
    }
    window.setTimeout(() => setCopyNotice(null), 2500);
    setOpen(false);
  }

  function renderAction(
    def: TournamentQuickActionDef,
    opts: { inMenu: boolean; wideOnly?: boolean },
  ) {
    const href = buildTournamentQuickActionHref(def.id, target);
    const className = opts.inMenu
      ? "block w-full px-3 py-2 text-left text-[12px] font-semibold tracking-[0.04em] text-ink uppercase hover:bg-surface"
      : def.id === "spielsteuerung"
        ? adminCompactPrimaryButtonClass
        : adminCompactSecondaryButtonClass;

    const dataAudience = audienceDataAttr(def);
    const wideClass = opts.wideOnly ? "hidden xl:inline-flex" : undefined;
    const menuOnlyWide = opts.inMenu ? "xl:hidden" : undefined;

    if (def.kind === "copy") {
      return (
        <button
          key={`${def.id}-${opts.inMenu ? "menu" : "bar"}`}
          type="button"
          className={cn(className, wideClass, menuOnlyWide)}
          data-quick-action={def.id}
          data-action-audience={dataAudience}
          onClick={() => void copyLiveLink()}
        >
          {def.label}
        </button>
      );
    }

    if (!href) return null;

    const external = def.kind === "external";
    return (
      <Link
        key={`${def.id}-${opts.inMenu ? "menu" : "bar"}`}
        href={href}
        className={cn(className, opts.inMenu && "no-underline", wideClass, menuOnlyWide)}
        data-quick-action={def.id}
        data-action-audience={dataAudience}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {def.label}
        {def.audience === "helper-admin" && opts.inMenu ? (
          <span className="mt-0.5 block text-[10px] font-medium normal-case tracking-normal text-muted">
            Geschützt · Admin-Helferzugang
          </span>
        ) : null}
        {def.id === "public-qr" && opts.inMenu ? (
          <span className="mt-0.5 block text-[10px] font-medium normal-case tracking-normal text-muted">
            Öffentlicher Live-QR (kein Helfer-Token)
          </span>
        ) : null}
      </Link>
    );
  }

  return (
    <div
      ref={rootRef}
      className={cn("flex min-w-0 flex-col gap-2", className)}
      data-testid="tournament-quick-actions"
    >
      <div className="flex flex-wrap items-center gap-2">
        {alwaysPrimary.map((def) => renderAction(def, { inMenu: false }))}
        {widePrimary.map((def) =>
          renderAction(def, { inMenu: false, wideOnly: true }),
        )}
        {mehr.length > 0 ? (
          <div className="relative">
            <button
              type="button"
              className={adminCompactSecondaryButtonClass}
              aria-expanded={open}
              aria-controls={menuId}
              data-testid="tournament-quick-actions-mehr"
              onClick={() => setOpen((value) => !value)}
            >
              Mehr
            </button>
            {open ? (
              <div
                id={menuId}
                role="menu"
                className="absolute right-0 z-20 mt-1 w-60 overflow-hidden rounded-lg border border-line bg-white shadow-[0_8px_24px_rgba(16,24,40,0.12)]"
              >
                {mehr.map((def) => (
                  <div key={def.id} role="menuitem">
                    {renderAction(def, { inMenu: true })}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
      {copyNotice ? (
        <p
          className="text-[12px] text-ink"
          role="status"
          data-testid="live-link-copy-status"
        >
          {copyNotice}
        </p>
      ) : null}
    </div>
  );
}
