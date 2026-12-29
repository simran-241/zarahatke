"use client";
import type { Mood } from "@/lib/art";
import type { Outcome } from "@/lib/types";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  AdditiveBlending, AmbientLight, CanvasTexture, Color, DirectionalLight, DoubleSide, Group, MathUtils, Mesh, MeshBasicMaterial,
  PerspectiveCamera, PlaneGeometry, SRGBColorSpace,
} from "three";
import { Dabba } from "./dabba";
import { Particles } from "./particles";
import { Anaar, Gem, Kulhad, Mango, Podium, Rickshaw, Ticket } from "./props";
import { Stage3D } from "./stage3d";
import { Ink, Toon } from "./toon";

export interface ShowState {
  mood: Mood; talking?: boolean; curtain: "closed" | "open"; tense?: boolean;
  /** Which act is on stage, with a key so the same tier can play twice in a row. */
  act?: { outcome: Outcome; key: string | number } | null;
  /** Where the host stands on screen: centre as a fraction from the top, height as a fraction. */
  frame: { y: number; size: number };
}

const BEAM: Record<Outcome | "none" | "tense", string> = {
  none: "#ffcf48", tense: "#e23d74", aam: "#ffb84d", khaas: "#bba0ff", hatke: "#d4f66b", zabardast: "#ff9bc5",
  anmol: "#8ee7f0", lakhon: "#ffcf48", invalid: "#6b5a7c", pending: "#fff5dc", timeout: "#1a1026",
};

/** Frames the host by shifting the projection, so the camera never dips below the stage. */
function Rig({ frame, shake }: { frame: ShowState["frame"]; shake: boolean }) {
  const now = useRef({ ...frame });
  const since = useRef(0);
  useFrame(({ camera, size, clock }, dt) => {
    const cam = camera as PerspectiveCamera;
    const k = 1 - Math.exp(-dt * 5);
    now.current.y += (frame.y - now.current.y) * k;
    now.current.size += (frame.size - now.current.size) * k;
    const visible = 3.7 / now.current.size;
    const z = visible / 2 / Math.tan(MathUtils.degToRad(cam.fov / 2));
    cam.position.set(Math.sin(clock.elapsedTime * 0.25) * 0.35, 2.5, z);
    cam.lookAt(0, 1.75, 0);
    if (shake) { since.current += dt; if (since.current < 0.5) cam.position.x += Math.sin(since.current * 70) * 0.12 * (0.5 - since.current); }
    else since.current = 0;
    cam.setViewOffset(size.width, size.height, 0, (0.5 - now.current.y) * size.height, size.width, size.height);
  });
  return null;
}

function wallTexture() {
  const s = 1024, canvas = document.createElement("canvas");
  canvas.width = canvas.height = s;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#3b1f5c"; c.fillRect(0, 0, s, s);
  c.fillStyle = "#4a2872";
  for (let i = 0; i < 24; i += 2) { c.beginPath(); c.moveTo(s / 2, s * 0.62); c.arc(s / 2, s * 0.62, s, (i / 24) * Math.PI * 2, ((i + 1) / 24) * Math.PI * 2); c.fill(); }
  c.fillStyle = "rgb(23 11 38 / 0.5)";
  for (let y = 0; y < s; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < s; x += 16) { const r = Math.max(0, (Math.hypot(x - s / 2, y - s * 0.6) / s - 0.22) * 13); c.beginPath(); c.arc(x, y, Math.min(r, 6), 0, 7); c.fill(); }
  const t = new CanvasTexture(canvas); t.colorSpace = SRGBColorSpace;
  return t;
}

/** A cusped arch, as on an old single-screen cinema, with running bulbs. */
function Arch() {
  const bulbs = useRef<Group>(null);
  const points = useMemo(() => {
    const p: [number, number][] = [];
    for (let y = 0.2; y < 3; y += 0.42) p.push([-2.5, y]);
    for (let i = 0; i <= 24; i++) { const a = Math.PI - (i / 24) * Math.PI; const cusp = Math.abs(Math.sin(a * 5)) * 0.28; p.push([Math.cos(a) * (2.5 - cusp * 0.4), 3 + Math.sin(a) * (2.2 + cusp * 0.5)]); }
    for (let y = 2.8; y > 0; y -= 0.42) p.push([2.5, y]);
    return p;
  }, []);
  useFrame(({ clock }) => bulbs.current!.children.forEach((b, i) => { b.scale.setScalar((i + Math.floor(clock.elapsedTime * 5)) % 3 ? 0.8 : 1.35); }));
  return (
    <group position={[0, 0, -2.4]}>
      <group ref={bulbs}>{points.map(([x, y], i) => <mesh key={i} position={[x, y, 0]}><sphereGeometry args={[0.095, 8, 6]} /><meshBasicMaterial color={i % 2 ? "#ffcf48" : "#fff5dc"} toneMapped={false} /></mesh>)}</group>
    </group>
  );
}

function Curtains({ state }: { state: "closed" | "open" }) {
  const left = useRef<Mesh>(null), right = useRef<Mesh>(null), top = useRef<Group>(null);
  const open = useRef(0);
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(1, 16, 60, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + 0.5) * Math.PI * 14) * 0.13);
    g.computeVertexNormals();
    return g;
  }, []);
  useFrame(({ camera, size }, dt) => {
    open.current += ((state === "open" ? 1 : 0) - open.current) * (1 - Math.exp(-dt * 2.6));
    const cam = camera as PerspectiveCamera;
    const half = Math.tan(MathUtils.degToRad(cam.fov / 2)) * (cam.position.z - 2.2) * (size.width / size.height);
    const gathered = Math.min(0.13, 0.9 / half) * 1.1;
    const width = half * MathUtils.lerp(1.06, gathered * 1.3, open.current);
    for (const [mesh, side] of [[left.current!, -1], [right.current!, 1]] as const) {
      mesh.scale.x = width;
      mesh.position.x = side * (half - width / 2 + 0.05);
      mesh.rotation.z = side * -0.012 * open.current;
    }
    top.current!.scale.x = half / 5;
  });
  return (
    <group position={[0, 0, 2.2]}>
      <mesh ref={left} geometry={geometry} position={[0, 1, 0]}><meshToonMaterial color="#e23d74" side={DoubleSide} /></mesh>
      <mesh ref={right} geometry={geometry} position={[0, 1, 0]}><meshToonMaterial color="#e23d74" side={DoubleSide} /></mesh>
      <group ref={top} position={[0, 5.55, 0.25]}>
        {Array.from({ length: 9 }, (_, i) => (
          <mesh key={i} position={[(i - 4) * 1.22, 0, i % 2 ? 0.05 : 0]} rotation={[0, 0, Math.PI]}><circleGeometry args={[0.68, 20, 0, Math.PI]} /><meshToonMaterial color={i % 2 ? "#ffcf48" : "#c22c60"} side={DoubleSide} /><Ink w={0.03} /></mesh>
        ))}
      </group>
    </group>
  );
}

function beamTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 4; canvas.height = 128;
  const c = canvas.getContext("2d")!, g = c.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "rgba(255,255,255,.8)"); g.addColorStop(1, "rgba(255,255,255,0.03)");
  c.fillStyle = g; c.fillRect(0, 0, 4, 128);
  return new CanvasTexture(canvas);
}

function Lights({ mode, outcome }: { mode: "none" | "tense" | Outcome; outcome?: Outcome }) {
  const beams = useRef<Group>(null);
  const amb = useRef<AmbientLight>(null), key = useRef<DirectionalLight>(null);
  const map = useMemo(beamTexture, []);
  const tint = useMemo(() => new Color(), []);
  const since = useRef(0);
  const last = useRef(mode);
  useFrame(({ clock }, dt) => {
    if (last.current !== mode) { last.current = mode; since.current = 0; }
    since.current += dt;
    const t = clock.elapsedTime;
    const dark = outcome === "timeout" || (outcome === "lakhon" && since.current < 0.9);
    const flash = outcome === "zabardast" && since.current < 0.5 ? Math.abs(Math.sin(since.current * 30)) * 3 : 0;
    const level = dark ? 0.06 : mode === "tense" ? 0.5 : 1;
    amb.current!.intensity += (level * 1.3 + flash - amb.current!.intensity) * 0.2;
    key.current!.intensity += (level * 1.9 - key.current!.intensity) * 0.2;
    tint.set(BEAM[mode]);
    beams.current!.children.forEach((b, i) => {
      const m = (b as Mesh).material as MeshBasicMaterial;
      m.color.lerp(tint, 0.1);
      m.opacity += ((dark ? 0 : mode === "tense" ? 0.3 : 0.2) - m.opacity) * 0.15;
      b.rotation.z = mode === "tense" ? (i - 1) * 0.16 : (i - 1) * 0.34 + Math.sin(t * 0.7 + i * 2) * (outcome ? 0.28 : 0.12);
    });
  });
  return (
    <>
      <ambientLight ref={amb} intensity={0.2} />
      <directionalLight ref={key} position={[2, 6, 6]} intensity={0.2} />
      <group ref={beams} position={[0, 8.6, -0.6]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[(i - 1) * 1.6, 0, 0]}>
            <coneGeometry args={[1.5, 9, 24, 1, true]} onUpdate={(g) => { if (!g.userData.moved) { g.translate(0, -4.5, 0); g.userData.moved = true; } }} />
            <meshBasicMaterial map={map} transparent opacity={0} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </>
  );
}

const ease = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
const spring = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-5 * x) * Math.cos(9 * x));

function useAct(fn: (t: number, group: Group, dt: number) => void) {
  const ref = useRef<Group>(null);
  const start = useRef(-1);
  useFrame(({ clock }, dt) => {
    if (start.current < 0) start.current = clock.elapsedTime;
    fn(clock.elapsedTime - start.current, ref.current!, dt);
  });
  return ref;
}

function MangoFall() {
  const drops = useMemo(() => Array.from({ length: 11 }, (_, i) => ({ x: ((i * 0.618) % 1 - 0.5) * 4.6, z: 0.9 + (i % 3) * 0.35, wait: i * 0.09, y: 7, v: 0, spin: i })), []);
  const ref = useAct((t, group, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    drops.forEach((d, i) => {
      if (t < d.wait) return;
      d.v -= 16 * dt; d.y += d.v * dt;
      if (d.y < 0.36) { d.y = 0.36; d.v = Math.abs(d.v) > 1.4 ? -d.v * 0.48 : 0; }
      if (d.v) d.spin += dt * 4;
      group.children[i].position.set(d.x, d.y, d.z);
      group.children[i].rotation.set(0.3, d.spin, Math.sin(d.spin) * 1.3);
    });
  });
  return <group ref={ref}>{drops.map((d, i) => <group key={i} position={[d.x, 9, d.z]} scale={i % 4 ? 0.62 : 0.85}><Mango /></group>)}</group>;
}

function KulhadRise() {
  const ref = useAct((t, g) => { const s = spring(t * 0.9); g.position.y = -1.3 + s * 2.3; g.rotation.y = t * 0.9; g.rotation.z = Math.sin(t * 2) * 0.08; g.scale.setScalar(0.4 + s * 1.05); });
  return <><group ref={ref} position={[0.95, 0, 1.5]}><Kulhad /></group><Particles kind="fountain" count={26} colors={["#bba0ff", "#fff5dc"]} at={[0.95, 0.2, 1.4]} size={0.07} life={1.3} /></>;
}

function RickshawDrive() {
  const ref = useAct((t, g) => {
    const p = ease(t / 1.15);
    g.position.x = -7 + p * 7.5;
    g.rotation.z = Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - 0.6) / 0.95)) * Math.PI)) * 0.42; // a small wheelie as it brakes
    g.rotation.y = -0.42 + Math.sin(t * 1.6) * 0.06;
    g.position.y = 0.02 + Math.abs(Math.sin(t * 9)) * (t < 1.2 ? 0.05 : 0.02);
  });
  return <><group ref={ref} position={[-7, 0, 1.6]} scale={1.18}><Rickshaw moving /></group><Particles kind="burst" count={46} colors={["#d4f66b", "#fff5dc", "#ffcf48"]} at={[0, 1.8, 1.6]} delay={0.95} life={1.4} /></>;
}

function AnaarBlast() {
  return (
    <>
      {[-1.5, 1.5].map((x, i) => (
        <group key={x}>
          <group position={[x, 0, 1.3]} scale={0.95}><Anaar /></group>
          <Particles kind="fountain" count={85} colors={["#ff9bc5", "#ffcf48", "#e23d74", "#fff5dc"]} at={[x, 0.8, 1.3]} delay={0.15 + i * 0.18} size={0.085} />
        </group>
      ))}
      <Particles kind="burst" count={70} at={[0, 4.3, 0]} delay={0.9} life={1.7} />
    </>
  );
}

function GemRise() {
  const rays = useRef<Group>(null);
  const ref = useAct((t, g) => {
    const s = spring(t * 0.75);
    g.position.y = -0.8 + s * 2.5 + Math.sin(t * 2) * 0.06;
    g.children[0].rotation.y = t * 1.5; g.children[0].rotation.z = 0.16;
    g.scale.setScalar(0.2 + s * 0.95);
    rays.current!.rotation.z = t * 0.35; rays.current!.scale.setScalar(s * 1.6);
  });
  return (
    <>
      <group ref={ref} position={[0, 0, 1.9]}>
        <group><Gem /></group>
        <group ref={rays} position={[0, 0, -0.9]}>
          {Array.from({ length: 10 }, (_, i) => <mesh key={i} rotation={[0, 0, (i / 10) * Math.PI * 2]}><circleGeometry args={[3, 1, -0.13, 0.26]} /><meshBasicMaterial color={i % 2 ? "#8ee7f0" : "#fff5dc"} transparent opacity={0.42} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} /></mesh>)}
        </group>
      </group>
      <Particles kind="burst" count={60} colors={["#8ee7f0", "#fff5dc", "#bba0ff"]} at={[0, 2, 1.9]} delay={0.35} life={1.6} size={0.07} />
      <Particles kind="rain" count={40} colors={["#8ee7f0", "#fff5dc"]} size={0.055} />
    </>
  );
}

function GoldenTicket() {
  const ref = useAct((t, g) => {
    const s = spring((t - 0.95) * 0.8);
    g.visible = t > 0.95;
    g.position.y = 5.5 - s * 4.55;
    g.rotation.y = Math.max(0, 1 - (t - 0.95) / 1.5) ** 2 * 14 + Math.sin(t * 1.4) * 0.3;
    g.rotation.z = Math.sin(t * 1.1) * 0.06;
  });
  return (
    <>
      <group ref={ref} position={[0, 6, 2]} scale={1.25}><Ticket gold text={["LAKHON", "MEIN EK"]} /></group>
      <Particles kind="rain" count={120} colors={["#ffcf48", "#fff5dc", "#ff8b3d"]} delay={1} size={0.085} />
      {([[-1.7, 4.4], [1.8, 4.9], [0, 5.3], [-1, 3.7], [1.3, 3.9]] as const).map(([x, y], i) => (
        <Particles key={i} kind="burst" count={56} colors={[["#ffcf48", "#fff5dc"], ["#ff9bc5", "#e23d74"], ["#d4f66b", "#fff5dc"]][i % 3]} at={[x, y, -0.8]} delay={1.1 + i * 0.55} life={1.7} />
      ))}
    </>
  );
}

function TicketCheck() {
  const ref = useAct((t, g) => { const s = spring(t); g.position.y = 4 - s * 3.1; g.rotation.y = Math.sin(t * 1.5) * 0.35; });
  return <group ref={ref} position={[0, 4, 1.8]} scale={0.95}><Ticket text={["JAANCH", "MEIN"]} /></group>;
}

const ACTS: Partial<Record<Outcome, () => React.ReactNode>> = {
  aam: MangoFall, khaas: KulhadRise, hatke: RickshawDrive, zabardast: AnaarBlast, anmol: GemRise, lakhon: GoldenTicket, pending: TicketCheck,
};
/** Some props share the floor with the host, so he steps aside or back. */
const HOST: Partial<Record<Outcome, [number, number, number]>> = { khaas: [-0.8, 0, 0], hatke: [0, 0, -0.9], anmol: [0, 0, -1.2], lakhon: [0, 0, -0.7] };

function Host({ state }: { state: ShowState }) {
  const ref = useRef<Group>(null);
  const target = (state.act && HOST[state.act.outcome]) ?? [0, 0, 0];
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-dt * 7);
    const p = ref.current!.position;
    p.x += (target[0] - p.x) * k; p.z += (target[2] - p.z) * k;
  });
  return <group ref={ref}><Dabba mood={state.mood} talking={state.talking} crowned={state.act?.outcome === "lakhon"} position={[0, 0.03, 0]} /></group>;
}

function Set() {
  const wall = useMemo(wallTexture, []);
  const { size } = useThree();
  const wide = Math.max(1, size.width / size.height);
  return (
    <>
      <mesh position={[0, 3.4, -4]} scale={[wide, 1, 1]}><planeGeometry args={[24, 24]} /><meshToonMaterial map={wall} /></mesh>
      <Arch />
      <mesh position={[0, -0.42, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[14 * wide, 48]} /><Toon color="#2a1542" /></mesh>
      <group scale={[1.22, 0.8, 1.22]}><Podium radius={2.2} /></group>
    </>
  );
}

export default function ShowScene({ state }: { state: ShowState }) {
  const outcome = state.act?.outcome;
  const Act = outcome ? ACTS[outcome] : undefined;
  return (
    <Stage3D bare camera={{ position: [0, 2.5, 18], fov: 30, near: 0.5, far: 80 }}>
      <color attach="background" args={["#170b26"]} />
      <Rig frame={state.frame} shake={outcome === "invalid"} />
      <Lights mode={outcome ?? (state.tense ? "tense" : "none")} outcome={outcome} />
      <Set />
      <Host state={state} />
      {Act && <Act key={state.act!.key} />}
      <Curtains state={state.curtain} />
    </Stage3D>
  );
}
