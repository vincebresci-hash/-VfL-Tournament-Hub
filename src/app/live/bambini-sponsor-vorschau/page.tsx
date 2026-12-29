import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BambiniSponsorPreview } from "@/components/live/BambiniSponsorPreview";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Bambini · Sponsorenanimation · Designvorschau",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function BambiniSponsorDesignPreview() {
  if (process.env.VERCEL_ENV !== "preview") notFound();
  return <BambiniSponsorPreview serverNowIso={new Date().toISOString()} />;
}
