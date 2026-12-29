import { describe, expect, it } from "vitest";
import { BRAND } from "@/lib/brand";
import { basisLabel, clock, percent, points, shareText } from "@/lib/format";
import type { Scorecard } from "@/lib/types";

const card = {
  share_code: "abcd2345", number: 7, play_date: "2027-01-04", name: "Nawabi", avatar: "tv", status: "completed", score: 6850,
  rank: { position: 5, slug: "x", name: "Dimaag Ka Baadshah", min_score: 5000 }, streak: 3, place: 1, players: 1, percentile: null,
  tiles: ["aam", "lakhon", "khaas", "pending", "hatke", "zabardast", "anmol", "invalid", "timeout", null],
} as unknown as Scorecard;

describe("format", () => {
  it("groups digits the Indian way", () => expect(points(123456)).toBe("1,23,456"));
  it("shows small shares without pretending precision", () => {
    expect(percent(0.0004)).toBe("<0.1%");
    expect(percent(0.0223)).toBe("2.2%");
    expect(percent(0.284)).toBe("28%");
    expect(percent(0)).toBe("0%");
  });
  it("labels seeded figures as estimates", () => {
    expect(basisLabel("seeded", 0).short).toBe("Andaza");
    expect(basisLabel("real", 1200).long).toContain("1,200");
  });
  it("counts down in hours, minutes and seconds", () => expect(clock(3_725_000)).toBe("01:02:05"));
  it("shares ten squares, the brand name and the link", () => {
    const lines = shareText(card, "https://example.in/s/abcd2345").split("\n");
    expect(lines[0]).toBe(`${BRAND.name} #007`);
    const squares = [...lines[3].replace(/\uFE0F/g, ""), ...lines[4].replace(/\uFE0F/g, "")];
    expect(squares).toHaveLength(10);
    expect(lines.at(-1)).toBe("https://example.in/s/abcd2345");
  });
});
