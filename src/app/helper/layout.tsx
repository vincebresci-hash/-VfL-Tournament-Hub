import type { ReactNode } from "react";

/**
 * Scopes helper theme tokens (incl. OS dark adaptation) to /helper only.
 * Must not wrap Admin/Public/Live — see globals.css [data-helper-theme].
 */
export default function HelperLayout({ children }: { children: ReactNode }) {
  return <div data-helper-theme="true">{children}</div>;
}
