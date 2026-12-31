import type { MetadataRoute } from "next";
const site = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
export default function sitemap(): MetadataRoute.Sitemap { return ["", "/khel", "/how-to-play", "/leaderboard"].map((p) => ({ url: `${site}${p}`, changeFrequency: "daily", priority: p ? 0.6 : 1 })); }
