"use client";
import { useEffect } from "react";
import { HeroScene } from "./scenes";

/**
 * Mounting point for the opening world.
 *
 * `launching` turns true when the player starts the show. The world then plays its transition and
 * calls `onArrived` exactly once; the page navigates to `/play`, where the stage opens with its
 * curtains closed. A world without a transition calls `onArrived` at once.
 */
export interface HomeWorldProps {
  launching: boolean;
  onArrived: () => void;
}

export function HomeWorld({ launching, onArrived }: HomeWorldProps) {
  useEffect(() => { if (launching) onArrived(); }, [launching, onArrived]);
  return <HeroScene />;
}
