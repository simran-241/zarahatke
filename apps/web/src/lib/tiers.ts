import type { Outcome, Tier } from "./types";

export interface Look {
  name: string; meaning: string; color: string; text: string; icon: string; square: string;
}

export const LOOKS: Record<Outcome, Look> = {
  aam: { name: "Aam", meaning: "Common", color: "#FFF5DC", text: "#21172B", icon: "mango", square: "🟧" },
  khaas: { name: "Khaas", meaning: "Uncommon", color: "#BBA0FF", text: "#21172B", icon: "kulhad", square: "🟪" },
  hatke: { name: "Hatke", meaning: "Rare", color: "#D4F66B", text: "#21172B", icon: "rickshaw", square: "🟩" },
  zabardast: { name: "Zabardast", meaning: "Epic", color: "#FF9BC5", text: "#21172B", icon: "anaar", square: "🟥" },
  anmol: { name: "Anmol", meaning: "Legendary", color: "#8EE7F0", text: "#21172B", icon: "gem", square: "💎" },
  lakhon: { name: "Lakhon Mein Ek", meaning: "Ultra rare", color: "#FFCF48", text: "#21172B", icon: "crown", square: "👑" },
  invalid: { name: "Nahi Chala", meaning: "Not valid", color: "#4A3B58", text: "#FFF5DC", icon: "nosignal", square: "⬛" },
  pending: { name: "Jaanch Mein", meaning: "Being checked", color: "#E9DDC4", text: "#21172B", icon: "lens", square: "⬜" },
  timeout: { name: "Batti Gul", meaning: "Time up", color: "#4A3B58", text: "#FFF5DC", icon: "bulb", square: "⬛" },
};

export const TIER_ORDER: Tier[] = ["aam", "khaas", "hatke", "zabardast", "anmol", "lakhon"];

export const outcomeOf = (r: { verdict: string; tier: Tier | null }): Outcome =>
  r.tier ?? (r.verdict as Outcome);
