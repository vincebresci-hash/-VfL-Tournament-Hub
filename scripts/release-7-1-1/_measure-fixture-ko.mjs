import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";

const { chromium, devices } = createRequire(import.meta.url)("@playwright/test");

const url = "http://127.0.0.1:3000/live/71171171-7117-4111-8111-711711711711";

let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
} catch {
  browser = await chromium.launch({ headless: true });
}
const out = [];
mkdirSync("Release-7-1-1/artifacts", { recursive: true });

for (const width of [360, 390, 414]) {
  const context = await browser.newContext({
    ...devices["Pixel 7"],
    viewport: { width, height: 844 },
    deviceScaleFactor: 2.625,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "networkidle", timeout: 90000 });
  await page.waitForTimeout(800);
  const metrics = await page.evaluate(() => {
    const doc = document.documentElement;
    const vv = window.visualViewport;
    const cards = [...document.querySelectorAll("[data-live-match-card]")].slice(0, 3).map((el) => {
      const grid = el.querySelector("[data-live-match-grid]");
      const r = el.getBoundingClientRect();
      const gr = grid?.getBoundingClientRect();
      const cs = grid ? getComputedStyle(grid) : null;
      return {
        card: el.getAttribute("data-live-match-card"),
        cardW: Math.round(r.width),
        gridDisplay: cs?.display,
        gridCols: cs?.gridTemplateColumns,
        gridW: gr ? Math.round(gr.width) : null,
      };
    });
    const ko = document.querySelector(".vflko-wrap");
    const koCs = ko ? getComputedStyle(ko) : null;
    const koR = ko?.getBoundingClientRect();
    return {
      innerWidth: window.innerWidth,
      clientWidth: doc.clientWidth,
      scrollWidth: doc.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      vvWidth: vv?.width,
      vvScale: vv?.scale,
      viewportMeta: document.querySelector('meta[name="viewport"]')?.content,
      overflow: doc.scrollWidth > doc.clientWidth + 1,
      sideBySide: document.querySelectorAll("[data-live-match-grid='side-by-side']").length,
      cards,
      ko: ko
        ? {
            w: Math.round(koR.width),
            sw: ko.scrollWidth,
            cw: ko.clientWidth,
            minW: koCs.minWidth,
            widthCss: koCs.width,
            overflowX: koCs.overflowX,
          }
        : null,
    };
  });
  out.push({ width, ...metrics });
  await page.screenshot({
    path: `Release-7-1-1/artifacts/live-fixture-${width}-after-ko-fix.png`,
    fullPage: false,
  });
  await context.close();
}

await browser.close();
writeFileSync(
  "Release-7-1-1/artifacts/dom-overflow-after-ko-fix.json",
  `${JSON.stringify(out, null, 2)}\n`,
);
console.log(JSON.stringify(out, null, 2));
