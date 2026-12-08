"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Release 7.1B — exchanges the one-time `?token=` for an HttpOnly session
 * cookie, then replaces the URL so the token never stays in the address bar,
 * history or a shared screenshot. The plaintext token is never logged.
 */
export function HelperTokenExchange({ token }: { token: string }) {
  const router = useRouter();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) {
      return;
    }
    started.current = true;

    // Strip the token from the visible URL immediately (before any network).
    window.history.replaceState(null, "", "/helper");

    void (async () => {
      try {
        const response = await fetch("/api/helper/exchange", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          credentials: "same-origin",
          body: JSON.stringify({ token }),
        });
        const payload = (await response.json().catch(() => null)) as {
          ok?: boolean;
          redirectTo?: string;
          error?: string;
        } | null;

        if (!response.ok || !payload?.ok || !payload.redirectTo) {
          setError(
            payload?.error ??
              "Der Helfer-Link konnte nicht eingelöst werden. Bitte den QR-Code erneut scannen.",
          );
          return;
        }
        router.replace(payload.redirectTo);
      } catch {
        setError(
          "Keine Verbindung zum Server. Bitte Internet prüfen und den QR-Code erneut scannen.",
        );
      }
    })();
  }, [router, token]);

  if (error) {
    return (
      <p
        role="alert"
        className="border border-helper-danger-border bg-helper-danger-bg px-4 py-4 text-[15px] font-semibold text-helper-danger-ink"
      >
        {error}
      </p>
    );
  }

  return (
    <p className="text-[15px] text-helper-muted" aria-live="polite">
      Zugang wird geprüft …
    </p>
  );
}
