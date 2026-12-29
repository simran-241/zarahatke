"use client";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, Object3D, type InstancedMesh } from "three";

type Kind = "fountain" | "burst" | "rain";
const CONFETTI = ["#ffcf48", "#ff9bc5", "#d4f66b", "#bba0ff", "#fff5dc", "#e23d74"];

/** Small paper bits with simple physics. All state lives outside React. */
export function Particles({ kind, count = 90, colors = CONFETTI, at = [0, 0, 0], delay = 0, size = 0.09, life = 1.6 }: {
  kind: Kind; count?: number; colors?: string[]; at?: [number, number, number]; delay?: number; size?: number; life?: number;
}) {
  const ref = useRef<InstancedMesh>(null);
  const start = useRef(-1);
  const bits = useMemo(() => Array.from({ length: count }, (_, i) => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: -1, wait: kind === "burst" ? 0 : (i / count) * (kind === "rain" ? 2.4 : life), spin: Math.random() * 6 })), [count, kind, life]);
  const dummy = useMemo(() => new Object3D(), []);
  useEffect(() => {
    const c = new Color();
    bits.forEach((_, i) => ref.current!.setColorAt(i, c.set(colors[i % colors.length])));
    ref.current!.instanceColor!.needsUpdate = true;
  }, [bits, colors]);
  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    if (start.current < 0) start.current = clock.elapsedTime;
    const t = clock.elapsedTime - start.current - delay;
    bits.forEach((b, i) => {
      if (t > b.wait && (b.age < 0 || (b.age > life && kind !== "burst"))) {
        b.age = 0;
        const a = Math.random() * Math.PI * 2;
        if (kind === "fountain") Object.assign(b, { x: 0, y: 0, z: 0, vx: Math.cos(a) * (0.3 + Math.random()), vy: 6 + Math.random() * 3.2, vz: Math.sin(a) * 0.7 });
        if (kind === "rain") Object.assign(b, { x: (Math.random() - 0.5) * 8, y: 7 + Math.random() * 2, z: (Math.random() - 0.5) * 3, vx: 0, vy: -1.6 - Math.random(), vz: 0 });
        if (kind === "burst") {
          const up = Math.acos(2 * Math.random() - 1), s = 3.2 + Math.random() * 1.2;
          Object.assign(b, { x: 0, y: 0, z: 0, vx: Math.sin(up) * Math.cos(a) * s, vy: Math.cos(up) * s, vz: Math.sin(up) * Math.sin(a) * s });
        }
      }
      let scale = 0;
      if (b.age >= 0 && (kind !== "burst" || b.age < life)) {
        b.age += dt;
        if (kind === "fountain") b.vy -= 9 * dt;
        if (kind === "burst") { b.vx *= 1 - 1.6 * dt; b.vy = b.vy * (1 - 1.6 * dt) - 1.4 * dt; b.vz *= 1 - 1.6 * dt; }
        if (kind === "rain") { b.x += Math.sin(b.age * 3 + b.spin) * dt; b.age = b.y < -1 ? life + 1 : Math.min(b.age, life * 0.5); }
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        scale = kind === "rain" ? 1 : Math.max(0, 1 - b.age / life);
      }
      dummy.position.set(at[0] + b.x, at[1] + b.y, at[2] + b.z);
      dummy.rotation.set(b.spin + b.age * 5, b.spin * 2 + b.age * 7, b.spin);
      dummy.scale.set(size * scale, size * scale * 1.5, 0.02 * scale + 0.0001);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} /><meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}
