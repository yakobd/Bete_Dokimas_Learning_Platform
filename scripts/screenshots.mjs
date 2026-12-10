// Full-page screenshots at phone and desktop widths, for checking layouts.
//
//   npm run shots                          (pages below, on http://localhost:3030)
//   npm run shots -- am en/dev/ui          (specific paths; no leading slash,
//                                           because Git Bash turns "/am" into a
//                                           Windows folder path)
//   BASE_URL=http://localhost:3100 npm run shots
//
// Needs the app running (npm run dev, or npm run build && npm start).
// Uses the Microsoft Edge already installed on Windows, so no browser
// download is needed. Images go to screenshots/ (ignored by git).
import fs from "node:fs";
import { chromium } from "@playwright/test";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3030";
const args = process.argv.slice(2);
const paths = (args.length ? args : ["am", "en"]).map((p) => (p.startsWith("/") ? p : `/${p}`));
const widths = [360, 390, 1280];

fs.mkdirSync("screenshots", { recursive: true });
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? "msedge" });

try {
  for (const width of widths) {
    const isPhone = width < 800;
    const context = await browser.newContext({
      viewport: { width, height: isPhone ? 800 : 900 },
      deviceScaleFactor: isPhone ? 2 : 1,
      isMobile: isPhone,
      hasTouch: isPhone,
    });
    const page = await context.newPage();
    for (const p of paths) {
      const response = await page.goto(BASE_URL + p, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      const name = `${p.replace(/^\//, "").replace(/[/?=&]/g, "_") || "root"}-${width}.png`;
      await page.screenshot({ path: `screenshots/${name}`, fullPage: true });
      const warn = overflow > 0 ? `  HORIZONTAL OVERFLOW ${overflow}px` : "";
      console.log(`${response?.status()} ${p} @${width}px -> screenshots/${name}${warn}`);
    }
    await context.close();
  }
} finally {
  await browser.close();
}
