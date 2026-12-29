"use client";
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Settings {
  theme: "auto" | "day" | "night";
  effects: boolean;
  music: boolean;
  volume: number;
  haptics: boolean;
  motion: "auto" | "reduced" | "full";
  graphics: "auto" | "lite";
}

export const useSettings = create<Settings & { set: (patch: Partial<Settings>) => void }>()(
  persist(
    (set) => ({
      theme: "auto", effects: true, music: true, volume: 0.7, haptics: true, motion: "auto", graphics: "auto",
      set: (patch) => set(patch),
    }),
    { name: "zara-settings", partialize: ({ set: _, ...rest }) => rest },
  ),
);

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const media = matchMedia(query);
      media.addEventListener("change", notify);
      return () => media.removeEventListener("change", notify);
    },
    () => matchMedia(query).matches,
    () => false,
  );
}

export function useIsNight(): boolean {
  const theme = useSettings((s) => s.theme);
  const system = useMedia("(prefers-color-scheme: dark)");
  return theme === "auto" ? system : theme === "night";
}

export function useStill(): boolean {
  const motion = useSettings((s) => s.motion);
  const system = useMedia("(prefers-reduced-motion: reduce)");
  return motion === "auto" ? system : motion === "reduced";
}

let webgl: boolean | undefined;
function hasWebgl(): boolean {
  if (webgl === undefined) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      webgl = Boolean(gl);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

/** undefined while unknown (server render), then whether to load the 3D scenes. */
export function useWants3D(): boolean | undefined {
  const graphics = useSettings((s) => s.graphics);
  const still = useStill();
  const able = useSyncExternalStore(() => () => {}, hasWebgl, () => undefined);
  return able === undefined ? undefined : able && !still && graphics === "auto";
}
