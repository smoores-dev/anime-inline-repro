import { chromium } from "@playwright/test";

const BASE = "http://localhost:8123/";
const variants = [
  ["local unpatched 4.5.0", "./anime-unpatched/dist/modules/index.js"],
  ["local patched 4.5.0", "./anime-patched/dist/modules/index.js"],
];
if (!process.argv.includes("--no-cdn")) variants.push(["cdn 4.5.0", null]);

const browser = await chromium.launch();
for (const [label, src] of variants) {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const url = src ? `${BASE}?src=${encodeURIComponent(src)}` : BASE;
  page.on("pageerror", (e) => console.log(`  [${label}] pageerror:`, String(e).slice(0, 160)));
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#go", { timeout: 20_000 });
  await page.waitForTimeout(500);
  await page.click("#go");
  await page.waitForFunction(() => window.__result, null, { timeout: 20_000 });
  const r = await page.evaluate(() => window.__result);
  console.log(
    `${label.padEnd(22)} offset=${r.maxChipOffsetFromItsOwnLine.padStart(8)}` +
    ` range=[${r.min},${r.max}] labelPos=${JSON.stringify(r.innerLabelPositionsWithinAnimation)} -> ${r.verdict}`
  );
  await page.close();
}
await browser.close();
