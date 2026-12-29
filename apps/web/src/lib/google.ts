import { api } from "./api";
import type { Me } from "./types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const googleReady = Boolean(url && key);

async function client() {
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(url!, key!, { auth: { flowType: "pkce", detectSessionInUrl: true } });
}

export async function startGoogle() {
  const { error } = await (await client()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/auth/callback` } });
  if (error) throw error;
}

/** Swaps the Supabase session for ours. The guest's progress stays with the account. */
export async function finishGoogle(): Promise<Me> {
  const supabase = await client();
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw error ?? new Error("Sign-in poora nahi hua.");
  const me = await api<Me>("/auth/supabase", { body: { access_token: data.session.access_token } });
  await supabase.auth.signOut({ scope: "local" });
  return me;
}
