"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Release 7.1.1 — brief highlight when a live score text actually changes.
 * Skips first paint, match switches, and prefers-reduced-motion.
 */

type LiveScoreFlashProps = {
  matchId: string;
  score: string;
  enabled?: boolean;
  className?: string;
  children?: ReactNode;
};

const FLASH_MS = 800;

export function LiveScoreFlash({
  matchId,
  score,
  enabled = true,
  className,
  children,
}: LiveScoreFlashProps) {
  const [flash, setFlash] = useState(false);
  const prev = useRef<{ matchId: string; score: string } | null>(null);

  useEffect(() => {
    const previous = prev.current;
    prev.current = { matchId, score };

    if (!enabled || !previous) {
      return;
    }
    if (previous.matchId !== matchId) {
      return;
    }
    if (previous.score === score) {
      return;
    }

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      return;
    }

    // Defer setState out of the synchronous effect body (react-hooks/set-state-in-effect).
    const startId = window.setTimeout(() => setFlash(true), 0);
    const endId = window.setTimeout(() => setFlash(false), FLASH_MS);
    return () => {
      window.clearTimeout(startId);
      window.clearTimeout(endId);
    };
  }, [enabled, matchId, score]);

  return (
    <span
      className={cn(
        className,
        flash && "rounded-sm bg-brand-yellow/70 ring-2 ring-brand-yellow transition-colors",
      )}
      data-score-flash={flash ? "true" : undefined}
    >
      {children ?? score}
    </span>
  );
}
