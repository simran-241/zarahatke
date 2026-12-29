"use client";
import { BRAND } from "@/lib/brand";
import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type ReactNode } from "react";
import { CanvasTexture, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, Shape, SRGBColorSpace, Vector2 } from "three";
import { Ink, INK, Toon } from "./toon";

const PURPLE = "#33244a", CREAM = "#fff5dc", YELLOW = "#ffcf48", PINK = "#ff9bc5", LIME = "#d4f66b", LAV = "#bba0ff", RANI = "#e23d74", GENDA = "#ff8b3d";

export function Floating({ children, position, speed = 1, tilt = 0.25, scale = 1 }: {
  children: ReactNode; position: [number, number, number]; speed?: number; tilt?: number; scale?: number;
}) {
  const ref = useRef<Group>(null);
  const phase = position[0] * 2 + position[1];
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * speed + phase;
    ref.current!.position.y = position[1] + Math.sin(t) * 0.13;
    ref.current!.rotation.set(Math.sin(t * 0.7) * tilt, Math.sin(t * 0.5) * tilt * 2, Math.cos(t * 0.6) * tilt);
  });
  return <group ref={ref} position={position} scale={scale}>{children}</group>;
}

export function Cassette() {
  const reels = useRef<Group>(null);
  useFrame((_, dt) => reels.current!.children.forEach((r) => { r.rotation.z -= dt * 2; }));
  return (
    <group>
      <RoundedBox args={[1.7, 1.08, 0.24]} radius={0.08} smoothness={3}><Toon color={LAV} /><Ink /></RoundedBox>
      <mesh position={[0, 0.08, 0.125]}><boxGeometry args={[1.42, 0.68, 0.02]} /><Toon color={CREAM} /></mesh>
      <mesh position={[0, 0.32, 0.14]}><boxGeometry args={[1.42, 0.1, 0.02]} /><Toon color={RANI} /></mesh>
      <mesh position={[0, 0, 0.14]}><boxGeometry args={[0.98, 0.32, 0.02]} /><Toon color={PURPLE} /></mesh>
      <group ref={reels}>
        {[-0.3, 0.3].map((x) => (
          <group key={x} position={[x, 0, 0.155]}>
            {[0, 1, 2].map((i) => <mesh key={i} rotation={[0, 0, (i * Math.PI) / 3]}><boxGeometry args={[0.26, 0.055, 0.02]} /><meshBasicMaterial color={CREAM} /></mesh>)}
          </group>
        ))}
      </group>
      <mesh position={[0, -0.44, 0.13]}><boxGeometry args={[0.95, 0.18, 0.06]} /><Toon color={YELLOW} /><Ink w={0.02} /></mesh>
    </group>
  );
}

export function Kulhad({ steam = true }: { steam?: boolean }) {
  const cup = useMemo(() => new LatheGeometry([[0, 0], [0.36, 0], [0.4, 0.05], [0.44, 0.5], [0.56, 0.94], [0.6, 1.02], [0.54, 1.02], [0.46, 0.86]].map(([x, y]) => new Vector2(x, y)), 24), []);
  const puffs = useRef<Group>(null);
  useFrame(({ clock }) => puffs.current?.children.forEach((p, i) => {
    const t = (clock.elapsedTime * 0.45 + i / 4) % 1;
    p.position.set(Math.sin(t * 6 + i * 2) * 0.16, 1.05 + t * 1.1, 0);
    p.scale.setScalar(Math.sin(t * Math.PI) * 0.17 + 0.001);
  }));
  return (
    <group position={[0, -0.5, 0]}>
      <mesh geometry={cup}><meshToonMaterial color={GENDA} side={DoubleSide} /><Ink /></mesh>
      {[0.32, 0.4].map((y) => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.43 + (y - 0.32) * 0.2, 0.018, 6, 28]} /><meshBasicMaterial color="#b9531f" /></mesh>)}
      <mesh position={[0, 0.88, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.48, 24]} /><meshBasicMaterial color="#9a5a34" /></mesh>
      {steam && <group ref={puffs}>{[0, 1, 2, 3].map((i) => <mesh key={i}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color={CREAM} transparent opacity={0.85} /></mesh>)}</group>}
    </group>
  );
}

function extrude(points: [number, number][], depth: number) {
  const s = new Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  const geometry = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

/** Faces +x. */
export function Rickshaw({ moving = false }: { moving?: boolean }) {
  const [hood, base, wind] = useMemo(() => [
    extrude([[-0.95, 0.62], [-0.98, 1.1], [-0.82, 1.5], [-0.45, 1.64], [0.4, 1.62], [0.62, 1.42], [0.52, 1.38], [-0.4, 1.42], [-0.46, 0.62]], 1.0),
    extrude([[-0.98, 0.26], [-0.98, 0.66], [-0.3, 0.68], [-0.2, 0.42], [0.5, 0.42], [0.6, 0.82], [0.86, 0.78], [1.02, 0.44], [0.98, 0.24]], 0.92),
    extrude([[0.56, 0.8], [0.5, 1.4], [0.6, 1.4], [0.7, 0.82]], 0.86),
  ], []);
  const wheels = useRef<Group>(null);
  const body = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    if (!moving) return;
    wheels.current!.children.forEach((w) => { w.rotation.z -= dt * 12; });
    body.current!.position.y = Math.abs(Math.sin(clock.elapsedTime * 18)) * 0.03;
  });
  return (
    <group>
      <group ref={body}>
        <mesh geometry={hood}><Toon color={YELLOW} glow={0.08} /><Ink /></mesh>
        <mesh geometry={base}><Toon color="#7ac74f" /><Ink /></mesh>
        <mesh geometry={wind}><Toon color="#8ee7f0" /><Ink w={0.025} /></mesh>
        <mesh position={[-0.5, 0.72, 0]}><boxGeometry args={[0.55, 0.16, 0.8]} /><Toon color={RANI} /><Ink w={0.02} /></mesh>
        <mesh position={[0, 0.53, 0.5]}><boxGeometry args={[1.9, 0.06, 0.03]} /><Toon color={YELLOW} /></mesh>
        <mesh position={[1.0, 0.58, 0]}><sphereGeometry args={[0.13, 14, 10]} /><Toon color={CREAM} glow={0.5} /><Ink w={0.025} /></mesh>
        <mesh position={[0.18, 1.62, 0]}><boxGeometry args={[0.34, 0.1, 0.4]} /><Toon color={PINK} /><Ink w={0.02} /></mesh>
      </group>
      <group ref={wheels}>
        {([[0.78, 0.25, 0], [-0.62, 0.25, 0.42], [-0.62, 0.25, -0.42]] as [number, number, number][]).map((p) => (
          <group key={p.join()} position={p}>
            <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.25, 0.25, 0.15, 18]} /><Toon color={PURPLE} /><Ink w={0.025} /></mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.1, 0.1, 0.18, 6]} /><Toon color={CREAM} /></mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

export function Tiffin() {
  return (
    <group position={[0, -0.6, 0]}>
      {[PINK, CREAM, LAV].map((c, i) => (
        <group key={c} position={[0, 0.2 + i * 0.38, 0]}>
          <mesh><cylinderGeometry args={[0.46, 0.46, 0.34, 24]} /><Toon color={c} /><Ink w={0.03} /></mesh>
          <mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.49, 0.49, 0.05, 24]} /><Toon color="#d9cfe6" /></mesh>
        </group>
      ))}
      <mesh position={[0, 1.16, 0]}><torusGeometry args={[0.44, 0.05, 8, 20, Math.PI]} /><Toon color="#d9cfe6" /><Ink w={0.03} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.5, 0.62, 0]}><boxGeometry args={[0.07, 1.12, 0.14]} /><Toon color="#d9cfe6" /><Ink w={0.02} /></mesh>)}
    </group>
  );
}

const mangoShape = new LatheGeometry([[0, -0.62], [0.2, -0.58], [0.42, -0.38], [0.5, -0.05], [0.44, 0.24], [0.28, 0.46], [0.12, 0.55], [0, 0.56]].map(([x, y]) => new Vector2(x, y)), 20);
{
  const p = mangoShape.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getY(i) ** 2 * 0.36);
  mangoShape.computeVertexNormals();
}
export function Mango() {
  return (
    <group>
      <mesh geometry={mangoShape}><Toon color={YELLOW} glow={0.12} /><Ink /></mesh>
      <mesh position={[0.12, 0.62, 0]} rotation={[0, 0, -0.4]}><cylinderGeometry args={[0.025, 0.035, 0.18, 6]} /><Toon color={PURPLE} /></mesh>
      <mesh position={[0.36, 0.72, 0]} rotation={[0, 0, -0.3]} scale={[0.26, 0.05, 0.12]}><sphereGeometry args={[1, 12, 8]} /><Toon color="#7ac74f" /><Ink w={0.14} /></mesh>
    </group>
  );
}

function ticketFace(text: string[], base: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512; canvas.height = 256;
  const c = canvas.getContext("2d")!;
  const font = getComputedStyle(document.documentElement).getPropertyValue("--font-bricolage") || "sans-serif";
  c.fillStyle = base; c.fillRect(0, 0, 512, 256);
  c.strokeStyle = INK; c.lineWidth = 7; c.strokeRect(40, 26, 432, 204);
  c.setLineDash([12, 12]); c.beginPath(); c.moveTo(372, 26); c.lineTo(372, 230); c.stroke();
  c.fillStyle = INK; c.textAlign = "center"; c.textBaseline = "middle";
  c.font = `800 70px ${font}`;
  text.forEach((line, i) => c.fillText(line, 206, 128 + (i - (text.length - 1) / 2) * 72, 310));
  c.save(); c.translate(424, 128); c.rotate(-Math.PI / 2); c.font = `800 40px ${font}`; c.fillText("ADMIT 1", 0, 0); c.restore();
  const t = new CanvasTexture(canvas); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export function Ticket({ gold = false, text = BRAND.name.toUpperCase().split(" ") }: { gold?: boolean; text?: string[] }) {
  const label = text.join("|");
  const [geometry, face] = useMemo(() => {
    const s = new Shape();
    const w = 1.1, h = 0.55, r = 0.14;
    s.moveTo(-w, -h); s.lineTo(w, -h); s.lineTo(w, -r); s.absarc(w, 0, r, -Math.PI / 2, Math.PI / 2, true); s.lineTo(w, h); s.lineTo(-w, h); s.lineTo(-w, r); s.absarc(-w, 0, r, Math.PI / 2, -Math.PI / 2, true); s.closePath();
    const geo = new ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false, curveSegments: 8 });
    geo.translate(0, 0, -0.035);
    return [geo, ticketFace(label.split("|"), gold ? YELLOW : PINK)];
  }, [gold, label]);
  return (
    <group>
      <mesh geometry={geometry}><Toon color={gold ? YELLOW : PINK} glow={gold ? 0.45 : 0} /><Ink /></mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[0, 0, s * 0.045]} rotation={[0, s < 0 ? Math.PI : 0, 0]}>
          <planeGeometry args={[1.86, 1.0]} /><meshBasicMaterial map={face} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

export function Gem() {
  return (
    <group>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.52, 0.92, 0.42, 8, 1]} /><meshStandardMaterial color="#b9f6fb" flatShading metalness={0.1} roughness={0.15} emissive="#58c4d6" emissiveIntensity={0.35} /><Ink w={0.04} /></mesh>
      <mesh position={[0, -0.57, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.92, 1.12, 8, 1]} /><meshStandardMaterial color="#8ee7f0" flatShading metalness={0.1} roughness={0.15} emissive="#3fa9bd" emissiveIntensity={0.4} /><Ink w={0.04} /></mesh>
    </group>
  );
}

export function Anaar() {
  return (
    <group>
      <mesh position={[0, 0.42, 0]}><cylinderGeometry args={[0.12, 0.5, 0.84, 16]} /><Toon color={PINK} /><Ink /></mesh>
      <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.33, 0.43, 0.2, 16]} /><Toon color={YELLOW} /></mesh>
      <mesh position={[0, 0.62, 0]}><cylinderGeometry args={[0.2, 0.26, 0.1, 16]} /><Toon color={LIME} /></mesh>
    </group>
  );
}

export function Podium({ radius = 1.7 }: { radius?: number }) {
  const n = 16;
  return (
    <group>
      <mesh position={[0, -0.18, 0]}><cylinderGeometry args={[radius, radius * 1.04, 0.36, 40]} /><Toon color={RANI} /><Ink w={0.045} /></mesh>
      <mesh position={[0, 0.01, 0]}><cylinderGeometry args={[radius * 0.9, radius * 0.9, 0.05, 40]} /><Toon color={YELLOW} /></mesh>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return <mesh key={i} position={[Math.cos(a) * radius * 1.04, -0.18, Math.sin(a) * radius * 1.04]}><sphereGeometry args={[0.085, 10, 8]} /><Toon color={i % 2 ? CREAM : YELLOW} glow={0.6} /></mesh>;
      })}
    </group>
  );
}
