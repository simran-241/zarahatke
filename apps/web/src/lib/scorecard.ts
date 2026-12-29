"use client";
import { dabbaSvg, ICONS, svgDocument } from "./art";
import { BRAND } from "./brand";
import { points, showNo } from "./format";
import { LOOKS } from "./tiers";
import type { Scorecard } from "./types";

export type CardFormat = "story" | "whatsapp";
export const CARD_SIZE: Record<CardFormat, [number, number]> = { story: [1080, 1920], whatsapp: [1080, 1080] };

const INK = "#21172b", CREAM = "#fff5dc", LAV = "#bba0ff", YELLOW = "#ffcf48", LIME = "#d4f66b", PINK = "#ff9bc5", RANI = "#e23d74";

const loadSvg = (svg: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error("art failed to load"));
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
});

const fontVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Everything on the ticket comes from the public scorecard, which holds no questions or answers. */
export async function drawScorecard(card: Scorecard, format: CardFormat): Promise<Blob> {
  const [W, H] = CARD_SIZE[format];
  const story = format === "story";
  const display = fontVar("--font-bricolage"), body = fontVar("--font-grotesk");
  // The font stack ends in a metric fallback that needs Arial. Android has none, and then load() rejects.
  await Promise.allSettled([document.fonts.load(`800 80px ${display}`), document.fonts.load(`700 40px ${body}`)]);
  const used = [...new Set(card.tiles.filter((t) => t !== null))];
  const [host, ...icons] = await Promise.all([
    loadSvg(svgDocument(dabbaSvg(card.score >= 2250 ? "wow" : "happy"), "0 0 224 320", 672, 960)),
    ...used.map((t) => loadSvg(svgDocument(ICONS[LOOKS[t].icon], "0 0 64 64", 256, 256))),
  ]);
  const iconOf = new Map(used.map((t, i) => [t, icons[i]]));

  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d")!;
  c.lineJoin = "round";

  const text = (value: string, x: number, y: number, size: number, o: { font?: string; weight?: number; color?: string; align?: CanvasTextAlign; stroke?: number; shadow?: number; max?: number; stretch?: CanvasFontStretch } = {}) => {
    // Assigning `font` resets the stretch, so the two are always set together.
    const set = (px: number) => { c.font = `${o.weight ?? 800} ${px}px ${o.font ?? display}`; if ("fontStretch" in c) c.fontStretch = o.stretch ?? "normal"; };
    set(size);
    c.textAlign = o.align ?? "left"; c.textBaseline = "alphabetic";
    if (o.max) { const w = c.measureText(value).width; if (w > o.max) set((size * o.max) / w); }
    if (o.stroke) {
      c.strokeStyle = INK; c.lineWidth = o.stroke;
      if (o.shadow) { c.fillStyle = INK; c.strokeText(value, x + o.shadow, y + o.shadow); c.fillText(value, x + o.shadow, y + o.shadow); }
      c.strokeText(value, x, y);
    }
    c.fillStyle = o.color ?? INK; c.fillText(value, x, y);
  };
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string, line = 6, shadow = 0) => {
    if (shadow) { c.fillStyle = INK; c.beginPath(); c.roundRect(x + shadow, y + shadow, w, h, r); c.fill(); }
    c.fillStyle = fill; c.strokeStyle = INK; c.lineWidth = line; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); c.stroke();
  };

  // Poster sky: flat rays and halftone, no gradients.
  const cx = W / 2, cy = story ? 560 : 330;
  c.fillStyle = LAV; c.fillRect(0, 0, W, H);
  c.fillStyle = "#a888f5";
  for (let i = 0; i < 28; i += 2) { c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, 2200, (i / 28) * Math.PI * 2, ((i + 1) / 28) * Math.PI * 2); c.fill(); }
  c.fillStyle = "rgb(33 23 43 / 0.2)";
  for (let y = 0; y < H; y += 22) for (let x = (y / 22) % 2 ? 11 : 0; x < W; x += 22) { const r = Math.max(0, Math.abs(y - H / 2) / (H / 2) - 0.45) * 13; if (r > 0.5) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }

  // Wordmark: one letter steps out of the queue.
  const wordmark = (x: number, y: number, s: number) => {
    c.save(); c.translate(x, y);
    c.save(); c.rotate(-0.05); text(BRAND.wordmark.top.toUpperCase(), s * 0.05, -s * 0.74, s * 0.46, { color: CREAM, stroke: s * 0.09, shadow: s * 0.03, stretch: "condensed" }); c.restore();
    let at = 0;
    for (const { char, color, walks: out = false, leans } of BRAND.wordmark.letters) {
      c.font = `800 ${s}px ${display}`; if ("fontStretch" in c) c.fontStretch = "condensed";
      const w = c.measureText(char).width;
      if (out) {
        at += s * 0.05;
        c.strokeStyle = INK; c.lineWidth = s * 0.055; c.lineCap = "round";
        for (const [dx, foot] of [[0.36, -1], [0.6, 1]]) {
          c.beginPath(); c.moveTo(at + w * dx, -s * 0.16); c.lineTo(at + w * (dx + foot * 0.09), s * 0.02); c.stroke();
          c.fillStyle = RANI; c.beginPath(); c.ellipse(at + w * (dx + foot * 0.17), s * 0.03, s * 0.075, s * 0.04, 0, 0, 7); c.fill(); c.lineWidth = s * 0.025; c.stroke(); c.lineWidth = s * 0.055;
        }
      }
      c.save(); c.translate(at + w / 2, out ? -s * 0.15 : 0); if (out) c.rotate(0.13); if (leans) c.rotate(0.1);
      text(char, -w / 2, 0, s, { color, stroke: s * 0.1, shadow: s * 0.035, stretch: "condensed" }); c.restore();
      at += w + s * (out ? 0.05 : -0.005);
    }
    c.restore();
    return at;
  };

  const tx = 70, tw = W - 140, ty = story ? 610 : 296, th = story ? 1010 : 672;
  if (story) {
    wordmark(66, 470, 236);
    c.save(); c.translate(790, 214); c.rotate(0.06); c.drawImage(host, -20, 0, 300, 428); c.restore();
  } else {
    wordmark(56, 246, 172);
    c.drawImage(host, 772, 26, 216, 308);
  }

  // The ticket, with punched ends.
  const cut = 34, tear = ty + th * (story ? 0.79 : 0.775);
  const outline = () => {
    c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx + tw, ty); c.lineTo(tx + tw, tear - cut); c.arc(tx + tw, tear, cut, -Math.PI / 2, Math.PI / 2, true);
    c.lineTo(tx + tw, ty + th); c.lineTo(tx, ty + th); c.lineTo(tx, tear + cut); c.arc(tx, tear, cut, Math.PI / 2, -Math.PI / 2, true); c.closePath();
  };
  c.save(); c.translate(16, 16); outline(); c.fillStyle = INK; c.fill(); c.restore();
  outline(); c.fillStyle = CREAM; c.fill(); c.strokeStyle = INK; c.lineWidth = 8; c.stroke();
  c.save(); outline(); c.clip(); c.fillStyle = PINK; c.fillRect(tx, tear, tw, th); c.fillStyle = RANI; c.fillRect(tx, ty, tw, story ? 104 : 78); c.restore();
  c.setLineDash([16, 14]); c.lineWidth = 6; c.beginPath(); c.moveTo(tx + cut + 14, tear); c.lineTo(tx + tw - cut - 14, tear); c.stroke(); c.setLineDash([]);
  c.beginPath(); c.moveTo(tx, ty + (story ? 104 : 78)); c.lineTo(tx + tw, ty + (story ? 104 : 78)); c.stroke();
  outline(); c.lineWidth = 8; c.stroke();

  const pad = tx + 46, right = tx + tw - 46;
  const headSize = story ? 54 : 42, headY = ty + (story ? 72 : 54);
  text("AAJ KA HATKE", pad, headY, headSize, { color: CREAM, stretch: "condensed" });
  text(`SHOW NO. ${showNo(card.number)}`, right, headY, headSize, { color: YELLOW, align: "right", stretch: "condensed" });

  const scoreY = ty + (story ? 330 : 226);
  text(points(card.score), pad - 4, scoreY, story ? 226 : 158, { color: YELLOW, stroke: story ? 20 : 15, shadow: story ? 9 : 7, stretch: "condensed", max: 560 });
  text("points", pad + 4, scoreY + (story ? 76 : 55), story ? 40 : 30, { font: body, weight: 700 });
  c.save(); c.translate(right - (story ? 160 : 150), scoreY - (story ? 70 : 52)); c.rotate(0.07);
  const rw = story ? 350 : 316, rh = story ? 190 : 138;
  box(-rw / 2, -rh / 2, rw, rh, 20, LIME, 7, 8);
  text("PADVI", 0, -rh / 2 + (story ? 50 : 38), story ? 30 : 24, { font: body, weight: 700, align: "center" });
  text(card.rank.name, 0, story ? 46 : 32, story ? 62 : 48, { align: "center", stretch: "condensed", max: rw - 40 });
  c.restore();

  const gap = story ? 20 : 14, size = (right - pad - gap * 4) / 5, rowH = story ? size * 0.92 : size * 0.58, gridY = scoreY + (story ? 104 : 72);
  card.tiles.forEach((tile, i) => {
    const x = pad + (i % 5) * (size + gap), y = gridY + Math.floor(i / 5) * (rowH + gap);
    const look = tile && LOOKS[tile];
    box(x, y, size, rowH, 16, look?.color ?? "#e9ddc4", 6, 5);
    if (tile) { const s = Math.min(size, rowH) * 0.78; c.drawImage(iconOf.get(tile)!, x + (size - s) / 2, y + (rowH - s) / 2, s, s); }
  });

  const facts: [string, string][] = [["STREAK", `${card.streak} din`]];
  facts.push(card.percentile !== null ? ["PERCENTILE", `Top ${Math.max(1, 100 - card.percentile)}%`] : ["AAJ KA STHAAN", `#${card.place} / ${card.players}`]);
  facts.push(["KHILADI", card.name]);
  const fw = (right - pad) / 3, fy = tear + (story ? 82 : 56);
  facts.forEach(([label, value], i) => {
    const x = pad + fw * i;
    text(label, x, fy, story ? 27 : 22, { font: body, weight: 700 });
    text(value, x, fy + (story ? 66 : 52), story ? 56 : 44, { stretch: "condensed", max: fw - 24 });
  });

  if (story) {
    c.save(); c.translate(W / 2, 1742); c.rotate(-0.025); box(-440, -62, 880, 124, 22, YELLOW, 7, 9);
    text(BRAND.challenge, 0, 19, 56, { align: "center", stretch: "condensed", max: 810 }); c.restore();
    text(location.host, W / 2, 1862, 36, { font: body, weight: 700, align: "center" });
  } else text(`${BRAND.challenge}  ${location.host}`, W / 2, 1040, 32, { font: body, weight: 700, align: "center", max: 940 });

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"));
}

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
