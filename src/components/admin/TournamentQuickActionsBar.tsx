"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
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
import {
  MEHR_MENU_MAX_HEIGHT_PX,
  MEHR_MENU_WIDTH_PX,
  computeMehrMenuPosition,
  mehrMenuItemVisibilityClass,
  resolveMehrMenuDefs,
} from "@/lib/admin/tournament-quick-actions-menu";
import { getSiteUrl } from "@/lib/site";
import { cn } from "@/lib/cn";

type TournamentQuickActionsBarProps = {
  target: TournamentQuickActionTarget;
  capabilities: TournamentQuickActionCapabilities;
  className?: string;
  compact?: boolean;
};

type MehrMenuPos = {
  top: number;
  left: number;
  maxHeight: number;
};

function audienceDataAttr(def: TournamentQuickActionDef): string {
  if (def.audience === "helper-admin") return "helper-protected";
  if (def.audience === "public") return "public";
  return "admin";
}

function measureMehrMenuPos(
  trigger: HTMLButtonElement | null,
  menuEl: HTMLDivElement | null,
): MehrMenuPos | null {
  const anchor = trigger?.getBoundingClientRect();
  if (!anchor) return null;
  const measured = menuEl?.offsetHeight ?? 220;
  return computeMehrMenuPosition(anchor, measured, {
    width: window.innerWidth,
    height: window.innerHeight,
  });
}

export function TournamentQuickActionsBar({
  target,
  capabilities,
  className,
}: TournamentQuickActionsBarProps) {
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<MehrMenuPos | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const allowed = TOURNAMENT_QUICK_ACTION_DEFS.filter((def) =>
    isQuickActionAllowed(def, capabilities),
  );
  const alwaysPrimary = allowed.filter((def) => def.primary);
  const widePrimary = allowed.filter((def) => !def.primary && def.primaryWide);
  const mehr = resolveMehrMenuDefs(capabilities);

  const closeMenu = useCallback(() => {
    setOpen(false);
    setMenuPos(null);
  }, []);

  const openMenu = useCallback(() => {
    const next = measureMehrMenuPos(triggerRef.current, menuRef.current);
    setMenuPos(next);
    setOpen(true);
    // Remeasure after portal mount so flip uses real menu height.
    window.requestAnimationFrame(() => {
      const refined = measureMehrMenuPos(triggerRef.current, menuRef.current);
      if (refined) setMenuPos(refined);
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      const node = event.target as Node;
      if (rootRef.current?.contains(node)) return;
      if (menuRef.current?.contains(node)) return;
      closeMenu();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") closeMenu();
    }
    function onReposition() {
      const next = measureMehrMenuPos(triggerRef.current, menuRef.current);
      if (next) setMenuPos(next);
    }
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, closeMenu]);

  async function copyLiveLink() {
    const url = `${getSiteUrl()}${publicLivePath(target.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopyNotice("Live-Link kopiert.");
    } catch {
      setCopyNotice("Kopieren fehlgeschlagen.");
    }
    window.setTimeout(() => setCopyNotice(null), 2500);
    closeMenu();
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
    // Only wide-inline actions fold out of Mehr at xl+ — never hide overflow-only items.
    const menuOnlyWide =
      opts.inMenu && def.primaryWide ? mehrMenuItemVisibilityClass(def) : undefined;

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

  const menu =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            data-testid="tournament-quick-actions-mehr-menu"
            className="fixed z-[200] overflow-y-auto rounded-lg border border-line bg-white shadow-[0_8px_24px_rgba(16,24,40,0.12)]"
            style={{
              width: MEHR_MENU_WIDTH_PX,
              top: menuPos?.top ?? 0,
              left: menuPos?.left ?? 0,
              maxHeight: menuPos?.maxHeight ?? MEHR_MENU_MAX_HEIGHT_PX,
              visibility: menuPos ? "visible" : "hidden",
            }}
          >
            {mehr.map((def) => (
              <div key={def.id} role="menuitem">
                {renderAction(def, { inMenu: true })}
              </div>
            ))}
          </div>,
          document.body,
        )
      : null;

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
              ref={triggerRef}
              type="button"
              className={adminCompactSecondaryButtonClass}
              aria-expanded={open}
              aria-haspopup="menu"
              aria-controls={menuId}
              data-testid="tournament-quick-actions-mehr"
              onClick={() => {
                if (open) closeMenu();
                else openMenu();
              }}
            >
              Mehr
            </button>
            {menu}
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
