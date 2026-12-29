export type Tier = "aam" | "khaas" | "hatke" | "zabardast" | "anmol" | "lakhon";
export type Miss = "invalid" | "pending" | "timeout";
export type Outcome = Tier | Miss;
export type LifelineSlug = "janta" | "dost" | "ishara" | "palat" | "ruko" | "double";
export type Language = "hinglish" | "en" | "hi";
export type Basis = "seeded" | "blended" | "real";
export type Board = "daily" | "weekly" | "alltime";

export interface Me {
  id: string; name: string; avatar: string; is_guest: boolean; email: string | null;
  language: Language; onboarded: boolean; joined: string;
}
export interface Rank { position: number; slug: string; name: string; min_score: number }
export interface Lifeline { slug: LifelineSlug; name: string; tagline: string; description: string }
export interface Mode { slug: string; name: string; available: boolean }
export interface GameConfig {
  tiers: { tier: Tier; min_share: number; points: number }[];
  min_sample: number; ranks: Rank[]; lifelines: Lifeline[]; modes: Mode[]; google: boolean; ai: boolean;
}
export interface Leader {
  name: string; avatar: string; score: number; place: number; games: number; answer_ms: number; is_me: boolean;
}
export interface Leaderboard { board: Board; rows: Leader[]; me: Leader | null; players: number }
export interface Streak { current: number; longest: number; played_today: boolean }
export interface HomeData {
  number: number; play_date: string; next_at: string; server_now: string; players_today: number;
  session: { id: string; status: "active" | "completed" | "left" | "expired"; score: number; answered: number } | null;
  streak: Streak; leaders: Leader[];
}
export interface PollAnswer { name: string; name_hi: string | null; share: number; tier: Tier }
export interface LiveQuestion {
  position: number; attempt: number; starts_at: string; deadline_at: string; call_ends_at: string | null;
  doubled: boolean; prompt_hinglish: string; prompt_en: string; prompt_hi: string;
  category: string; category_name: string; category_name_hi: string;
  effects: {
    janta?: { answers: PollAnswer[]; basis: Basis }; ishara?: { hint: string };
    dost?: { token: string }; ruko?: { seconds: number }; double?: object; palat?: object;
  };
}
export interface Reveal {
  position: number; verdict: "valid" | Miss; tier: Tier | null; answer: string;
  canonical: string | null; canonical_hi: string | null; share: number | null; provisional: boolean;
  basis: Basis; real_players: number; base_points: number; multiplier: number; doubled: boolean;
  points: number; total: number; answer_ms: number; popular: PollAnswer[]; rare: PollAnswer[];
  fun_fact: string | null; reaction: string; checkpoint: boolean; rank_up: Rank | null; last: boolean;
}
export interface Game {
  id: string; status: "active" | "completed" | "left" | "expired"; number: number;
  total_questions: number; seconds: number; checkpoints: number[]; score: number; rank: Rank;
  answered: { position: number; verdict: "valid" | Miss; tier: Tier | null; points: number }[];
  lifelines: { slug: LifelineSlug; used: boolean; position: number | null }[];
  live: LiveQuestion | null; reveal: Reveal | null; share_code: string | null; server_now: string;
}
export interface Scorecard {
  share_code: string; number: number; play_date: string; name: string; avatar: string; status: string;
  score: number; rank: Rank; streak: number; place: number; players: number; percentile: number | null; percentile_min_players: number;
  tiles: (Outcome | null)[];
}
export interface Achievement { slug: string; name: string; description: string; icon: string; earned_at: string | null }
export interface Results {
  card: Scorecard; earned: Achievement[]; next_at: string; server_now: string;
  rounds: {
    position: number; verdict: "valid" | Miss; tier: Tier | null; points: number; multiplier: number;
    answer: string; answer_ms: number; canonical: string | null; category: string;
    prompt_hinglish: string; prompt_en: string; prompt_hi: string;
  }[];
}
export interface Stats {
  games: number; completed: number; best: number; total: number; average: number; average_ms: number | null;
  tiers: Partial<Record<Outcome, number>>;
  categories: { slug: string; name: string; played: number; average: number }[];
  recent: { id: string; number: number; play_date: string; score: number; status: string }[];
  streak: Streak;
}
export interface FriendCall {
  player: string; avatar: string; open: boolean; expires_at: string; server_now: string;
  prompt_hinglish: string | null; prompt_en: string | null; prompt_hi: string | null;
}
