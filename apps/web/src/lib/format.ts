import type { Basis, Scorecard } from "./types";
import { BRAND } from "./brand";
import { LOOKS } from "./tiers";

/** Indian digit grouping: 1,00,000. */
export const points = (n: number) => n.toLocaleString("en-IN");

export const showNo = (n: number) => String(n).padStart(3, "0");

export function percent(share: number): string {
  const value = share * 100;
  if (value > 0 && value < 0.1) return "<0.1%";
  return `${value < 10 ? Number(value.toFixed(1)) : Math.round(value)}%`;
}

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
