import { Header } from "@/components/layout/Header";
import { getAuthSession } from "@/lib/auth/session";
import { getHasActiveLiveTournamentToday } from "@/lib/db/live-queries";

type SiteHeaderProps = {
  variant?: "overlay" | "solid";
  knownLiveActive?: boolean;
};

export async function SiteHeader({ variant = "overlay", knownLiveActive }: SiteHeaderProps) {
  const [session, liveActive] = await Promise.all([
    getAuthSession(),
    knownLiveActive === undefined ? getHasActiveLiveTournamentToday().catch(() => false) : Promise.resolve(knownLiveActive),
  ]);
  return <Header variant={variant} session={session} liveActive={liveActive} />;
}
