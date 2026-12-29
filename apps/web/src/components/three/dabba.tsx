"use client";
import type { Mood } from "@/lib/art";
import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { CanvasTexture, CatmullRomCurve3, Group, Object3D, SRGBColorSpace, Vector3, type InstancedMesh } from "three";
import { Ink, Toon } from "./toon";

const W = 512, H = 416;
const LIME = "#d4f66b", CREAM = "#fff5dc", PINK = "#ff9bc5";

/** The face is a tiny broadcast: drawn at 12 frames a second with scanlines. */
function drawFace(c: CanvasRenderingContext2D, mood: Mood, t: number, talking: boolean) {
  c.fillStyle = mood === "off" ? "#0c0612" : "#24183a";
  c.fillRect(0, 0, W, H);
  if (mood === "off") {
    const r = Math.max(2, 10 - t * 4);
    c.fillStyle = CREAM; c.beginPath(); c.arc(W / 2, H / 2, r, 0, 7); c.fill();
    return;
  }
  if (mood === "static") {
    const bars = [CREAM, "#ffcf48", "#8ee7f0", LIME, PINK, "#e23d74", "#bba0ff"];
    bars.forEach((b, i) => { c.fillStyle = b; c.fillRect((i * W) / 7, 0, W / 7 + 1, H * 0.76); });
    for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 16) if (Math.random() < 0.28) { c.fillStyle = Math.random() < 0.5 ? "#0c0612" : CREAM; c.globalAlpha = 0.6; c.fillRect(x, y, 16, 5); }
    c.globalAlpha = 1;
    return;
  }
  c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = LIME; c.fillStyle = LIME; c.lineWidth = 22;
  const blink = t % 3.4 < 0.14;
  const lx = 158, rx = 354, ey = 150;
  const line = (...p: number[]) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  const arc = (x: number, y: number, r: number, a: number, b: number) => { c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); };
  const heart = (x: number, y: number, s: number) => {
    c.fillStyle = PINK; c.beginPath(); c.moveTo(x, y + s); c.bezierCurveTo(x - s * 1.900, y - s * 0.4, x - s * 0.8, y - s * 1.500, x, y - s * 0.4);
    c.bezierCurveTo(x + s * 0.8, y - s * 1.500, x + s * 1.900, y - s * 0.4, x, y + s); c.fill(); c.fillStyle = LIME;
  };
  if (blink && mood !== "love") { line(lx - 24, ey, lx + 24, ey); line(rx - 24, ey, rx + 24, ey); }
  else if (mood === "wow") { arc(lx, ey + 18, 36, Math.PI * 1.08, Math.PI * 1.92); arc(rx, ey + 18, 36, Math.PI * 1.08, Math.PI * 1.92); }
  else if (mood === "love") { const s = 34 + Math.sin(t * 9) * 5; heart(lx, ey, s); heart(rx, ey, s); }
  else if (mood === "shock") { c.lineWidth = 15; arc(lx, ey, 32, 0, 7); arc(rx, ey, 32, 0, 7); }
  else {
    const look = mood === "think" ? Math.sin(t * 1.5) * 20 : Math.sin(t * 0.7) * 6;
    const lift = mood === "think" ? -16 : 0;
    line(lx + look, ey - 22 + lift, lx + look, ey + 18 + lift); line(rx + look, ey - 22 + lift, rx + look, ey + 18 + lift);
    c.lineWidth = 14;
    if (mood === "think") line(rx - 34, 78, rx + 44, 58);
    if (mood === "sad") { line(lx - 40, 104, lx + 24, 78); line(rx + 40, 104, rx - 24, 78); }
  }
  c.lineWidth = 18; c.strokeStyle = CREAM; // the moustache is the only thing that never changes channel
  const m = 244 + (talking ? Math.sin(t * 22) * 5 : 0);
  c.beginPath(); c.moveTo(256, m); c.bezierCurveTo(226, m - 24, 180, m - 16, 152, m + 4); c.bezierCurveTo(132, m + 18, 106, m + 8, 108, m - 22); c.stroke();
  c.beginPath(); c.moveTo(256, m); c.bezierCurveTo(286, m - 24, 332, m - 16, 360, m + 4); c.bezierCurveTo(380, m + 18, 406, m + 8, 404, m - 22); c.stroke();
  c.strokeStyle = LIME;
  const open = talking ? Math.abs(Math.sin(t * 14)) * 30 : 0;
  if (mood === "wow" || mood === "love" || mood === "shock" || open > 6) {
    c.fillStyle = "#e23d74"; c.lineWidth = 12; c.beginPath();
    c.ellipse(256, 308, mood === "shock" ? 24 : 52, mood === "wow" || mood === "love" ? 32 : Math.max(16, open), 0, 0, 7); c.fill(); c.stroke();
  } else if (mood === "sad") arc(256, 344, 42, Math.PI * 1.15, Math.PI * 1.85);
  else if (mood === "think") line(222, 306, 290, 300);
  else arc(256, 280, 50, Math.PI * 0.14, Math.PI * 0.86);
  c.fillStyle = "rgb(12 6 18 / 0.22)";
  for (let y = 0; y < H; y += 8) c.fillRect(0, y, W, 3);
  c.fillStyle = "rgb(255 245 220 / 0.07)"; c.fillRect(0, (t * 130) % H, W, 46);
}

function Garland() {
  const ref = useRef<InstancedMesh>(null);
  const n = 26;
  useEffect(() => {
    const o = new Object3D();
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1)) * Math.PI;
      o.position.set(-Math.cos(a) * 0.5, -Math.sin(a) * 0.62, 0.1 + Math.sin(a) * 0.42);
      o.scale.setScalar(i % 2 ? 0.105 : 0.085);
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
    }
    ref.current!.instanceMatrix.needsUpdate = true;
  }, []);
  return <instancedMesh ref={ref} args={[undefined, undefined, n]}><icosahedronGeometry args={[1, 0]} /><Toon color="#ff8b3d" glow={0.15} /></instancedMesh>;
}

function Arm({ side, hand }: { side: 1 | -1; hand: "wave" | "mic" }) {
  const curve = useMemo(() => new CatmullRomCurve3(hand === "mic"
    ? [new Vector3(0, 0, 0), new Vector3(side * 0.42, -0.22, 0.22), new Vector3(side * 0.52, 0.12, 0.62)]
    : [new Vector3(0, 0, 0), new Vector3(side * 0.5, -0.16, 0.05), new Vector3(side * 0.74, 0.34, 0.16)]), [hand, side]);
  const end = curve.points[2];
  return (
    <group>
      <mesh><tubeGeometry args={[curve, 14, 0.115, 10]} /><Toon color="#bba0ff" /><Ink /></mesh>
      <group position={end}>
        <mesh><sphereGeometry args={[0.165, 16, 12]} /><Toon color={CREAM} /><Ink /></mesh>
        {hand === "mic" && (
          <group position={[0, 0.12, 0.04]} rotation={[0.35, 0, side * -0.3]}>
            <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.07, 0.05, 0.42, 12]} /><Toon color="#33244a" /><Ink /></mesh>
            <mesh position={[0, 0.34, 0]}><sphereGeometry args={[0.15, 16, 12]} /><Toon color="#ffcf48" /><Ink /></mesh>
          </group>
        )}
      </group>
    </group>
  );
}

export function Dabba({ mood = "happy", talking = false, crowned = false, ...props }: {
  mood?: Mood; talking?: boolean; crowned?: boolean; position?: [number, number, number]; scale?: number; rotation?: [number, number, number];
}) {
  const root = useRef<Group>(null);
  const head = useRef<Group>(null);
  const wave = useRef<Group>(null);
  const crown = useRef<Group>(null);
  const started = useRef(0);
  const last = useRef(0);
  const { texture, c } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    return { texture: tex, c: canvas.getContext("2d")! };
  }, []);
  useEffect(() => { started.current = -1; }, [mood]);
  useEffect(() => () => texture.dispose(), [texture]);

  useFrame(({ clock, pointer }) => {
    const t = clock.elapsedTime;
    if (started.current < 0) started.current = t;
    const since = t - started.current;
    if (t - last.current > 1 / 12) {
      last.current = t;
      drawFace(c, mood, mood === "off" ? since : t, talking);
      texture.needsUpdate = true;
    }
    const big = mood === "wow" || mood === "love";
    const hop = big ? Math.abs(Math.sin(since * 7)) * 0.32 * Math.exp(-since * 0.5) : 0;
    root.current!.position.y = hop + Math.sin(t * 1.8) * 0.02;
    root.current!.scale.y = 1 + Math.sin(t * 3.6) * 0.012 - (hop < 0.03 && big ? 0.05 * Math.exp(-since) : 0);
    const droop = mood === "sad" || mood === "off" ? 0.28 : 0;
    head.current!.rotation.x += (droop - pointer.y * 0.12 - head.current!.rotation.x) * 0.08;
    head.current!.rotation.y += (pointer.x * 0.3 - head.current!.rotation.y) * 0.08;
    head.current!.rotation.z = Math.sin(t * 1.3) * 0.035 + (mood === "think" ? 0.1 : 0) + (mood === "static" ? Math.sin(t * 40) * 0.02 : 0);
    wave.current!.rotation.z = droop ? -1.5 : Math.sin(t * (big ? 13 : 4)) * (big ? 0.35 : 0.14);
    if (crown.current) {
      const p = Math.min(1, Math.max(0, (since - 1.6) * 1.6));
      crown.current.position.y = 1.02 + (1 - p) ** 2 * 3;
      crown.current.visible = p > 0;
    }
  });

  return (
    <group {...props}>
      <group ref={root}>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.24, 0, 0]}>
            <mesh position={[0, 0.28, 0]}><cylinderGeometry args={[0.1, 0.1, 0.5, 10]} /><Toon color="#33244a" /><Ink /></mesh>
            <mesh position={[0, 0.07, 0.1]} scale={[0.17, 0.11, 0.29]}><sphereGeometry args={[1, 16, 10]} /><Toon color="#e23d74" /><Ink w={0.18} /></mesh>
            <mesh position={[0, 0.17, 0.37]} rotation={[0.6, 0, 0]}><coneGeometry args={[0.05, 0.17, 8]} /><Toon color="#e23d74" /><Ink /></mesh>
          </group>
        ))}
        <mesh position={[0, 0.93, 0]}><cylinderGeometry args={[0.42, 0.62, 1, 20]} /><Toon color="#bba0ff" /><Ink /></mesh>
        <mesh position={[0, 0.93, 0.515]} rotation={[-0.2, 0, 0]}><boxGeometry args={[0.05, 0.98, 0.03]} /><Toon color="#33244a" /></mesh>
        {[1.2, 0.96, 0.72].map((y, i) => <mesh key={y} position={[0.09, y, 0.5 + i * 0.05]}><sphereGeometry args={[0.045, 10, 8]} /><Toon color="#ffcf48" glow={0.2} /></mesh>)}
        <group position={[0, 1.42, 0.02]}><Garland /></group>
        <group position={[-0.42, 1.25, 0]}><Arm side={-1} hand="mic" /></group>
        <group ref={wave} position={[0.42, 1.25, 0]}><Arm side={1} hand="wave" /></group>

        <group ref={head} position={[0, 2.2, 0.05]}>
          <RoundedBox args={[2.1, 1.62, 1.15]} radius={0.24} smoothness={4}><Toon color="#ffcf48" /><Ink w={0.045} /></RoundedBox>
          <RoundedBox args={[1.5, 1.24, 0.75]} radius={0.2} smoothness={3} position={[0, 0, -0.5]}><Toon color="#ff8b3d" /><Ink w={0.045} /></RoundedBox>
          <RoundedBox args={[1.58, 1.34, 0.12]} radius={0.055} smoothness={3} position={[-0.17, 0, 0.56]}><Toon color={CREAM} /><Ink w={0.025} /></RoundedBox>
          <mesh position={[-0.17, 0, 0.632]}><planeGeometry args={[1.4, 1.16]} /><meshBasicMaterial map={texture} toneMapped={false} /></mesh>
          {[0.42, 0.1].map((y, i) => (
            <mesh key={y} position={[0.84, y, 0.6]} rotation={[Math.PI / 2, 0.6 + i, 0]}><cylinderGeometry args={[0.11, 0.13, 0.14, 14]} /><Toon color={i ? CREAM : "#ff9bc5"} /><Ink w={0.025} /></mesh>
          ))}
          {[-0.2, -0.32, -0.44].map((y) => <mesh key={y} position={[0.84, y, 0.585]}><boxGeometry args={[0.24, 0.045, 0.03]} /><Toon color="#33244a" /></mesh>)}
          {[-1, 1].map((s) => (
            <group key={s} position={[s * 0.12, 0.78, -0.1]} rotation={[0, 0, s * -0.55]}>
              <mesh position={[0, 0.42, 0]}><cylinderGeometry args={[0.03, 0.04, 0.86, 8]} /><Toon color="#33244a" /></mesh>
              <mesh position={[0, 0.9, 0]}><sphereGeometry args={[0.1, 14, 10]} /><Toon color="#ff9bc5" glow={0.2} /><Ink w={0.03} /></mesh>
            </group>
          ))}
          {crowned && (
            <group ref={crown} position={[0, 1.02, 0.1]} visible={false}>
              <mesh><cylinderGeometry args={[0.52, 0.46, 0.26, 20, 1, true]} /><meshToonMaterial color="#ffcf48" emissive="#ffcf48" emissiveIntensity={0.4} side={2} /><Ink w={0.03} /></mesh>
              {Array.from({ length: 7 }, (_, i) => {
                const a = (i / 7) * Math.PI * 2 + Math.PI / 2;
                return (
                  <group key={i} position={[Math.cos(a) * 0.5, 0.26, Math.sin(a) * 0.5]}>
                    <mesh><coneGeometry args={[0.14, 0.34, 4]} /><Toon color="#ffcf48" glow={0.4} /><Ink w={0.025} /></mesh>
                    <mesh position={[0, 0.2, 0]}><sphereGeometry args={[0.065, 10, 8]} /><Toon color="#ff9bc5" glow={0.3} /></mesh>
                  </group>
                );
              })}
            </group>
          )}
        </group>
      </group>
    </group>
  );
}
