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
  /** denser layout for dashboard rows */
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
  compact = false,
}: TournamentQuickActionsBarProps) {
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const allowed = TOURNAMENT_QUICK_ACTION_DEFS.filter((def) =>
    isQuickActionAllowed(def, capabilities),
  );
  const primary = allowed.filter((def) => def.primary);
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

  function renderAction(def: TournamentQuickActionDef, inMenu: boolean) {
    const href = buildTournamentQuickActionHref(def.id, target);
    const className = inMenu
      ? "block w-full px-3 py-2 text-left text-[12px] font-semibold tracking-[0.04em] text-ink uppercase hover:bg-surface"
      : def.id === "spielsteuerung" || def.id === "oeffnen"
        ? adminCompactPrimaryButtonClass
        : adminCompactSecondaryButtonClass;

    const dataAudience = audienceDataAttr(def);

    if (def.kind === "copy") {
      return (
        <button
          key={def.id}
          type="button"
          className={className}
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
        key={def.id}
        href={href}
        className={cn(className, inMenu && "no-underline")}
        data-quick-action={def.id}
        data-action-audience={dataAudience}
        {...(external
          ? { target: "_blank", rel: "noopener noreferrer" }
          : {})}
      >
        {def.label}
        {def.audience === "helper-admin" && inMenu ? (
          <span className="mt-0.5 block text-[10px] font-medium normal-case tracking-normal text-muted">
            Geschützt · Admin-Helferzugang
          </span>
        ) : null}
        {def.audience === "public" && def.id === "public-qr" && inMenu ? (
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
      className={cn(
        "flex min-w-0 flex-col gap-2",
        compact ? "" : "",
        className,
      )}
      data-testid="tournament-quick-actions"
    >
      <div className="flex flex-wrap items-center gap-2">
        {primary.map((def) => renderAction(def, false))}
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
                className="absolute right-0 z-20 mt-1 w-56 overflow-hidden rounded-lg border border-line bg-white shadow-[0_8px_24px_rgba(16,24,40,0.12)]"
              >
                {mehr.map((def) => (
                  <div key={def.id} role="menuitem">
                    {renderAction(def, true)}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
      {copyNotice ? (
        <p className="text-[12px] text-ink" role="status" data-testid="live-link-copy-status">
          {copyNotice}
        </p>
      ) : null}
    </div>
  );
}
