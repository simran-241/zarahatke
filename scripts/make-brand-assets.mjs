// Draws the app icons and the social card from the art in apps/web/src/lib/art.ts.
// Run from the repo root: node scripts/make-brand-assets.mjs
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { BRAND } from "../apps/web/src/lib/brand.ts";
import { dabbaSvg, ICONS, svgDocument } from "../apps/web/src/lib/art.ts";
const { chromium } = createRequire(new URL("../apps/web/package.json", import.meta.url))("@playwright/test");

const out = new URL("../apps/web/public/", import.meta.url).pathname;
const tv = ICONS.tv, host = svgDocument(dabbaSvg("wow"), "0 0 224 320", 448, 640);
const icon = (pad, radius) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${radius}" fill="#BBA0FF"/><g transform="translate(${pad} ${pad}) scale(${(64 - 2 * pad) / 64})">${tv}</g></svg>`;
writeFileSync(`${out}icon.svg`, icon(5, 14));

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const shoot = async (file, w, h, html) => {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(`<style>*{margin:0;box-sizing:border-box}body{width:${w}px;height:${h}px;overflow:hidden}svg{display:block}</style>${html}`);
  await page.waitForTimeout(100);
  await page.screenshot({ path: out + file, omitBackground: true });
  await page.close();
};
const sized = (svg, s) => svg.replace("<svg ", `<svg width="${s}" height="${s}" `);
await shoot("icon-180.png", 180, 180, sized(icon(6, 0), 180));
await shoot("icon-192.png", 192, 192, sized(icon(5, 14), 192));
await shoot("icon-512.png", 512, 512, sized(icon(5, 14), 512));
await shoot("icon-maskable.png", 512, 512, sized(icon(12, 0), 512));

const site = process.env.SITE_URL ?? "http://localhost:3000";
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(`${site}/how-to-play`, { waitUntil: "networkidle" });
await page.waitForTimeout(2500);
await page.evaluate(({ host, name, tagline }) => {
  const mark = document.querySelector(`header [role="img"][aria-label="${name}"]`).outerHTML;
  const card = document.createElement("div");
  card.innerHTML = `<div class="rays" style="--ray-a:#bba0ff;--ray-b:#ae8ff8;--ray-at:76% 55%;position:fixed;inset:0;z-index:9999">
    <div style="position:absolute;left:52px;top:18px" id="mark">${mark}</div>
    <p style="position:absolute;left:64px;top:462px;padding:18px 28px;border:5px solid #21172b;border-radius:22px;background:#fff5dc;color:#21172b;font:800 36px/1.12 var(--font-bricolage);box-shadow:8px 8px 0 #21172b;transform:rotate(-1.5deg)">${tagline}</p>
    <div style="position:absolute;right:50px;top:26px">${host}</div></div>`;
  document.body.append(card);
  card.querySelector("#mark > span").style.fontSize = "268px";
  card.querySelector(".rays > div:last-child svg").setAttribute("height", "620");
}, { host, name: BRAND.name, tagline: BRAND.tagline.join("<br>") });
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}og.png` });
await browser.close();
