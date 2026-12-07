"use client";

import { cn } from "@/lib/cn";

export type LiveNavSection = {
  id: string;
  label: string;
};

export function LiveStickyNav({ sections }: { sections: LiveNavSection[] }) {
  if (sections.length < 2) return null;

  return (
    <nav
      aria-label="Live-Bereiche"
      className="sticky top-0 z-30 border-b border-line bg-surface/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-surface/80"
    >
      <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto overscroll-x-contain px-4 py-2 sm:px-6 lg:px-8 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {sections.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center rounded-md px-3 py-2.5 text-[12px] font-semibold tracking-[0.06em] text-ink uppercase",
              "hover:bg-white hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow",
            )}
          >
            {section.label}
          </a>
        ))}
      </div>
    </nav>
  );
}
