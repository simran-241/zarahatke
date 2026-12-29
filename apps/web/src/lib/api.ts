import useSWR from "swr";
import type { Me } from "./types";

export class ApiError extends Error {
  constructor(public code: string, message: string, public status: number) {
    super(message);
  }
}

export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: init?.method ?? (init?.body === undefined ? "GET" : "POST"),
      headers: { "x-zara": "1", ...(init?.body === undefined ? {} : { "content-type": "application/json" }) },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError("offline", "Network gul hai. Internet check karke phir try karo.", 0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(data?.code ?? "server", data?.message ?? "Server se awaaz nahi aa rahi. Phir se try karo.", response.status);
  }
  return data as T;
}

export const useApi = <T,>(path: string | null, options?: { refreshInterval?: number }) =>
  useSWR<T, ApiError>(path, (p: string) => api<T>(p), { revalidateOnFocus: false, shouldRetryOnError: false, ...options });

export const useMe = () => useApi<Me | null>("/me");

/** Guests are created only when someone does something worth remembering. */
export const ensurePlayer = () => api<Me>("/auth/guest", { method: "POST" });
