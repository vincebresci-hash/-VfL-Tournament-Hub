import { chromium } from "@playwright/test";
import path from "node:path";
import { pathToFileURL } from "node:url";

const fixture = pathToFileURL(
  path.resolve("Release-7-0.5/screens/juniorinnen-fixture.html"),
).href;

const viewports = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
];

const browser = await chromium.launch();
for (const vp of viewports) {
  const page = await browser.newPage({
    viewport: { width: vp.width, height: vp.height },
  });
  await page.goto(fixture);
  await page.waitForSelector("img");
  await page.waitForFunction(() =>
    [...document.images].every((img) => img.complete && img.naturalWidth > 0),
  );
  const out = `Release-7-0.5/screens/r705-juniorinnen-both-${vp.name}.png`;
  await page.screenshot({ path: out, fullPage: true });
  console.log("shot", out);
  await page.close();
}
await browser.close();
