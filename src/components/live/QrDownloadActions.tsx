"use client";

import Link from "next/link";

export function QrDownloadActions({
  publicId,
  baseName,
  svg,
  pngDataUrl,
}: {
  publicId: string;
  baseName: string;
  svg: string;
  pngDataUrl: string;
}) {
  const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const button = "inline-flex h-11 min-w-[132px] items-center justify-center rounded-md bg-navy px-4 text-[12px] font-semibold tracking-[0.08em] text-white uppercase hover:bg-navy-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow";
  const secondary = "inline-flex h-11 min-w-[132px] items-center justify-center rounded-md border border-line bg-white px-4 text-[12px] font-semibold tracking-[0.08em] text-ink uppercase hover:border-navy/25 hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow";
  return (
    <div className="flex flex-wrap gap-2">
      <a href={pngDataUrl} download={`${baseName}.png`} className={button}>QR als PNG</a>
      <a href={svgUrl} download={`${baseName}.svg`} className={secondary}>QR als SVG</a>
      <Link href={`/live/${publicId}/poster/a4`} target="_blank" className={secondary}>A4-Plakat</Link>
      <Link href={`/live/${publicId}/poster/a3`} target="_blank" className={secondary}>A3-Plakat</Link>
    </div>
  );
}
