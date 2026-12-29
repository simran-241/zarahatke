"use client";
import { Outlines } from "@react-three/drei";
import { DataTexture, NearestFilter, RedFormat } from "three";

/** Three flat steps of light: the models look printed, like the interface. */
const ramp = new DataTexture(new Uint8Array([140, 215, 255]), 3, 1, RedFormat);
ramp.minFilter = ramp.magFilter = NearestFilter;
ramp.needsUpdate = true;

export const INK = "#21172b";

export function Toon({ color, glow = 0 }: { color: string; glow?: number }) {
  return <meshToonMaterial color={color} gradientMap={ramp} emissive={color} emissiveIntensity={glow} />;
}

/** Inverted-hull outline. Put it inside any mesh. */
export const Ink = ({ w = 0.035, color = INK }: { w?: number; color?: string }) => <Outlines thickness={w} color={color} />;
