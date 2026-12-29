import type { Scorecard } from "./types";

export async function fetchScorecard(code: string): Promise<Scorecard | null> {
  if (!/^[a-z0-9]{4,16}$/.test(code)) return null;
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://127.0.0.1:8000"}/api/scorecards/${code}`, { next: { revalidate: 60 } });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}
