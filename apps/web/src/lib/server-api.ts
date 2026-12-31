import type { Scorecard } from "./types";

export async function fetchScorecard(code: string): Promise<Scorecard | null> {
  if (!/^[a-z0-9]{4,16}$/.test(code)) return null;
  try {
    const origin = process.env.API_URL ?? "http://127.0.0.1:8000";
    const response = await fetch(new URL(`/api/scorecards/${code}`, origin), {
      cache: "no-store",
      headers: process.env.API_PROXY_SECRET ? { "x-zara-origin": process.env.API_PROXY_SECRET } : {},
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}
