"use client";
import { useLayoutEffect, useMemo, useRef } from "react";
import { BackSide, BufferGeometry, Color, DataTexture, Mesh, NearestFilter, RedFormat, ShaderMaterial } from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Three flat steps of light: the models look printed, like the interface. */
const ramp = new DataTexture(new Uint8Array([120, 195, 255]), 3, 1, RedFormat);
ramp.minFilter = ramp.magFilter = NearestFilter;
ramp.needsUpdate = true;

export const INK = "#21172b";

export function Toon({ color, glow = 0 }: { color: string; glow?: number }) {
  return <meshToonMaterial color={color} gradientMap={ramp} emissive={color} emissiveIntensity={glow} />;
}

const hulls = new WeakMap<BufferGeometry, BufferGeometry>();

/** Same shape with welded corners, so the outline does not split at hard edges. */
function hullOf(geometry: BufferGeometry): BufferGeometry {
  let hull = hulls.get(geometry);
  if (!hull) {
    const bare = new BufferGeometry();
    bare.setAttribute("position", geometry.getAttribute("position"));
    if (geometry.index) bare.setIndex(geometry.index);
    hull = mergeVertices(bare, 1e-3);
    hull.computeVertexNormals();
    hulls.set(geometry, hull);
  }
  return hull;
}

const vertexShader = "uniform float w; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * w, 1.0); }";
const fragmentShader = "uniform vec3 c; void main() { gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}";
const materials = new Map<string, ShaderMaterial>();
function inkMaterial(w: number, color: string) {
  const key = `${w}|${color}`;
  if (!materials.has(key)) materials.set(key, new ShaderMaterial({ vertexShader, fragmentShader, side: BackSide, uniforms: { w: { value: w }, c: { value: new Color(color) } } }));
  return materials.get(key)!;
}

/** Inverted-hull outline. Put it inside any mesh. */
export function Ink({ w = 0.035, color = INK }: { w?: number; color?: string }) {
  const ref = useRef<Mesh>(null);
  const material = useMemo(() => inkMaterial(w, color), [w, color]);
  useLayoutEffect(() => {
    const owner = ref.current?.parent as Mesh | null;
    if (ref.current && owner?.geometry) ref.current.geometry = hullOf(owner.geometry);
  });
  return <mesh ref={ref} material={material} raycast={() => null} />;
}
