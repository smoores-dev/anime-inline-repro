import { chromium } from "@playwright/test";

// Run from a folder that resolves @playwright/test (e.g. the pitter-patter-editor repo).
// Usage: node measure.mjs [serveUrl] [--no-cdn]

const args = process.argv.slice(2);
const BASE = args.find((a) => !a.startsWith("--")) || "http://localhost:8123/";

const variants = [
  ["5.0.0 local", "./anime-unpatched/dist/modules/index.js"],
  ["5.0.0 local + patch", "./anime-patched/dist/modules/index.js"],
  ["5.0.0 cdn", null],
];
const list = args.includes("--no-cdn") ? variants.filter(([, src]) => src) : variants;

const browser = await chromium.launch();
for (const [label, src] of list) {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const url = src ? `${BASE}?loop=0&src=${encodeURIComponent(src)}` : `${BASE}?loop=0`;
  page.on("pageerror", (e) => console.log(`  [${label}] pageerror:`, String(e).slice(0, 160)));
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#go", { timeout: 30_000 });
  await page.waitForTimeout(500);
  await page.click("#go");
  await page.waitForFunction(() => window.__result, null, { timeout: 30_000 });
  const r = await page.evaluate(() => window.__result);
  console.log(
    `${label.padEnd(21)} label left its chip by ${String(r.labelOffsetFromChip).padStart(9)}, ` +
    `chip left its line by ${String(r.chipOffsetFromItsLine).padStart(8)}, ` +
    `label position: ${r.innerLabelPositionsWithinAnimation.join("/")} -> ${r.verdict}`
  );
  await page.close();
}
await browser.close();
