import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GoalSponsorPreview } from "@/components/live/GoalSponsorPreview";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Toranimation · Designvorschau",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

// No real match or sponsor settings are loaded or written by this design route.
export default function GoalSponsorDesignPreview() {
  if (process.env.VERCEL_ENV !== "preview") notFound();
  return <GoalSponsorPreview serverNowIso={new Date().toISOString()} />;
}
