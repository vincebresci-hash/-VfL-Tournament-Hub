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
      className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/80"
    >
      <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-2 sm:px-6 lg:px-8">
        {sections.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className={cn(
              "shrink-0 rounded-md px-3 py-2 text-[12px] font-semibold tracking-[0.06em] text-ink uppercase",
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
