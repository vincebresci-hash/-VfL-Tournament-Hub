import QRCode from "qrcode";
import { getSiteUrl } from "@/lib/site";

export function tournamentLivePath(tournamentId: string) {
  return `/live/${tournamentId}`;
}

export function tournamentLiveUrl(tournamentId: string) {
  return `${getSiteUrl()}${tournamentLivePath(tournamentId)}`;
}

export async function buildTournamentQr(tournamentId: string, width = 960) {
  const url = tournamentLiveUrl(tournamentId);
  const options = {
    errorCorrectionLevel: "H" as const,
    margin: 4,
    width,
    color: { dark: "#061a3a", light: "#ffffff" },
  };
  const [svg, pngDataUrl] = await Promise.all([
    QRCode.toString(url, { ...options, type: "svg" }),
    QRCode.toDataURL(url, { ...options, type: "image/png" }),
  ]);
  return { url, svg, pngDataUrl };
}

export function qrDownloadName(tournamentName: string) {
  const safe = tournamentName
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return `${safe || "turnier"}-live-qr`;
}
