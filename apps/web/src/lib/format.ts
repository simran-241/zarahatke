import type { Basis, Scorecard } from "./types";
import { BRAND } from "./brand";
import { LOOKS } from "./tiers";

/** Indian digit grouping: 1,00,000. */
export const points = (n: number) => n.toLocaleString("en-IN");

export const showNo = (n: number) => String(n).padStart(3, "0");

/**
 * Rounds down: whole numbers from 10%, one decimal below. A share just under a band's edge must not
 * be shown as the edge itself, so band edges have to be whole percents (or tenths, below 10%).
 */
export function percent(share: number): string {
  const tenths = Math.floor(share * 1000 + 1e-9); // the nudge undoes float noise such as 0.29 * 100
  if (share > 0 && tenths === 0) return "<0.1%";
  return `${tenths < 100 ? tenths / 10 : Math.floor(tenths / 10)}%`;
}

/** The same figure for use inside a sentence. */
export const percentWords = (share: number) => percent(share).replace(/^<(.*)/, "$1 se kam");

export const percentileText = (card: Pick<Scorecard, "percentile">) =>
  card.percentile === null ? "Abhi tay nahi" : `${card.percentile}% se aage`;

/** Seeded figures are editorial guesses. Every percentage on screen carries one of these labels. */
export const basisLabel = (basis: Basis, players: number): { short: string; long: string } => ({
  seeded: { short: "Andaza", long: "Yeh hamara andaza hai (estimate). Kaafi log khel lenge, tab asli aankde dikhenge." },
  blended: { short: "Andaza + asli", long: `${points(players)} khiladiyon ke jawab aur hamare andaze ka mix.` },
  real: { short: "Asli aankde", long: `${points(players)} khiladiyon ke asli jawab.` },
})[basis];

export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

export function shareText(card: Scorecard, url: string): string {
  const squares = card.tiles.map((t) => (t ? LOOKS[t].square : "▫️"));
  return [
    `${BRAND.name} #${showNo(card.number)}`,
    `${points(card.score)} points · ${card.rank.name}`,
    ...(card.streak > 1 ? [`${card.streak} din ki streak`] : []),
    squares.slice(0, 5).join(""),
    squares.slice(5).join(""),
    BRAND.challenge,
    url,
  ].join("\n");
}
