import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BRAND } from "@/lib/brand";
import { basisLabel, clock, percent, percentileText, percentWords, points, shareText } from "@/lib/format";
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
    expect(percentWords(0.0004)).toBe("0.1% se kam");
    expect(percent(0.29)).toBe("29%"); // 28.999999999999996 in floating point
  });
  it("never shows a percentage from a different band than the tier", () => {
    const folder = path.join(process.cwd(), "../../supabase/migrations");
    const configs = readdirSync(folder).sort().flatMap((f) =>
      [...readFileSync(path.join(folder, f), "utf8").matchAll(/"tier":\s*"\w+",\s*"min_share":\s*([\d.]+)/g)].map((m) => Number(m[1])));
    const edges = configs.slice(-6);
    expect(edges).toEqual([0.25, 0.15, 0.07, 0.03, 0.01, 0]);
    const band = (share: number) => edges.findIndex((edge) => share >= edge);
    const near = edges.slice(0, -1).flatMap((e) => [e, e - 1e-7, e - 0.0001, e - 0.0004, e - 0.0005, e - 0.004, e - 0.005, e + 1e-7]);
    const sweep = Array.from({ length: 20_001 }, (_, i) => i / 20_000);
    for (const share of [...near, ...sweep]) {
      const label = percent(share);
      const shown = label.startsWith("<") ? 0 : Number(label.replace("%", "")) / 100;
      expect(band(shown + 1e-12), `${share} is shown as ${label}`).toBe(band(share));
    }
    expect([percent(0.0099), percent(0.0296), percent(0.0697), percent(0.1496), percent(0.246)]).toEqual(["0.9%", "2.9%", "6.9%", "14%", "24%"]);
  });
  it("shows a percentile only once there is one", () => {
    expect(percentileText({ percentile: null })).toBe("Abhi tay nahi");
    expect(percentileText({ percentile: 96 })).toBe("96% se aage");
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
