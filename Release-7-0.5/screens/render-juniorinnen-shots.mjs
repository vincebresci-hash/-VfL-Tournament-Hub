import sharp from "sharp";
import { mkdir, readFile, writeFile } from "node:fs/promises";

await mkdir("Release-7-0.5/screens", { recursive: true });

const u11 = await readFile("public/juniorinnen-sommercup-u11.webp");
const u13 = await readFile("public/juniorinnen-sommercup-u13.webp");

const layouts = [
  { name: "desktop", canvasW: 1440, canvasH: 900, cols: 2, gap: 24, pad: 40 },
  { name: "tablet", canvasW: 768, canvasH: 1024, cols: 2, gap: 16, pad: 24 },
  { name: "mobile", canvasW: 390, canvasH: 844, cols: 1, gap: 16, pad: 16 },
];

for (const layout of layouts) {
  const contentW = layout.canvasW - layout.pad * 2;
  const cellW = Math.floor(
    (contentW - layout.gap * (layout.cols - 1)) / layout.cols,
  );
  const cellH = Math.round(cellW * (1086 / 1448));
  const images = [u11, u13];
  const composites = [];
  for (let i = 0; i < images.length; i += 1) {
    const col = i % layout.cols;
    const row = Math.floor(i / layout.cols);
    const left = layout.pad + col * (cellW + layout.gap);
    const top = layout.pad + 56 + row * (cellH + layout.gap + 28);
    const resized = await sharp(images[i])
      .resize(cellW, cellH, { fit: "cover" })
      .png()
      .toBuffer();
    composites.push({ input: resized, left, top });
  }

  const titleSvg = Buffer.from(`
    <svg width="${layout.canvasW}" height="48" xmlns="http://www.w3.org/2000/svg">
      <text x="${layout.pad}" y="32" font-family="Segoe UI, sans-serif" font-size="22" fill="#111">
        Juniorinnen Sommercup 2027 – 4:3 object-cover (${layout.name})
      </text>
    </svg>
  `);

  const captionH = 24;
  const captions = ["juniorinnen-sommercup-u11", "juniorinnen-sommercup-u13"];
  for (let i = 0; i < captions.length; i += 1) {
    const col = i % layout.cols;
    const row = Math.floor(i / layout.cols);
    const left = layout.pad + col * (cellW + layout.gap);
    const top = layout.pad + 56 + row * (cellH + layout.gap + 28) + cellH + 4;
    const svg = Buffer.from(`
      <svg width="${cellW}" height="${captionH}" xmlns="http://www.w3.org/2000/svg">
        <text x="0" y="16" font-family="Segoe UI, sans-serif" font-size="12" fill="#333">${captions[i]}</text>
      </svg>
    `);
    composites.push({ input: svg, left, top });
  }

  const out = `Release-7-0.5/screens/r705-juniorinnen-both-${layout.name}.png`;
  await sharp({
    create: {
      width: layout.canvasW,
      height: layout.canvasH,
      channels: 3,
      background: "#f6f7f9",
    },
  })
    .composite([{ input: titleSvg, left: 0, top: layout.pad - 8 }, ...composites])
    .png()
    .toFile(out);
  console.log("wrote", out);
}
