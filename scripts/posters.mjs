/**
 * Re-shoots the still pictures used by the world picker, the no-WebGL fallback
 * and link previews, straight from the live scenes. Run it after changing a scene:
 *
 *   npm i --no-save playwright && npx playwright install chromium
 *   npm run build && npm start &
 *   node scripts/posters.mjs [http://localhost:3000]
 */
import { writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3000";
const out = new URL("../public/posters/", import.meta.url);
// Where each world's horizon falls, so every crop can centre on it and the four line up.
const horizon = { countryside: 0.57, pixel: 0.5, storybook: 0.57, dream: 0.47 };
const hide = "main > div:not(:has(canvas)), nextjs-portal { display: none !important }";

const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
async function shoot(path, viewport, css = hide) {
  const page = await browser.newPage({ viewport });
  await page.goto(base + path);
  await page.addStyleTag({ content: css });
  await page.waitForFunction(() => getComputedStyle(document.querySelector("canvas")).opacity === "1");
  await page.waitForTimeout(600);
  const png = await page.screenshot();
  await page.close();
  return png;
}
for (const [id, at] of Object.entries(horizon)) {
  const [tall, wide] = await Promise.all([
    shoot(`/worlds/${id}`, { width: 780, height: 1120 }),
    shoot(`/worlds/${id}`, { width: 1280, height: 800 }),
  ]);
  await sharp(tall).extract({ left: 0, top: Math.round(1120 * at - 460), width: 780, height: 920 }).webp({ quality: 80 }).toFile(new URL(`${id}.webp`, out).pathname);
  await sharp(wide).webp({ quality: 80 }).toFile(new URL(`${id}-wide.webp`, out).pathname);
}
const card = await shoot("/", { width: 1200, height: 630 }, "nextjs-portal, button { display: none !important }");
await writeFile(new URL("../../src/app/opengraph-image.png", out), await sharp(card).png({ palette: true, quality: 90 }).toBuffer());
await browser.close();
