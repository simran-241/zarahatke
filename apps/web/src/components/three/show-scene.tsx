"use client";
import type { Mood } from "@/lib/art";
import type { Outcome } from "@/lib/types";
import { useFrame, useThree } from "@react-three/fiber";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useMemo, useRef, type RefObject } from "react";
import {
  AdditiveBlending, AmbientLight, CanvasTexture, Color, DirectionalLight, DoubleSide, Group, MathUtils, Mesh, MeshBasicMaterial,
  PerspectiveCamera, PlaneGeometry, RepeatWrapping, SRGBColorSpace,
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

/** Everything the cinematic timelines move that is not a scene object. */
interface Cues { y: number; size: number; push: number; roll: number; jolt: number; level: number; beam: number; focus: number; flash: number }

/** Frames the host by shifting the projection, so the camera never dips below the stage. */
function Rig({ cues }: { cues: RefObject<Cues> }) {
  useFrame(({ camera, size, clock }) => {
    const cam = camera as PerspectiveCamera, q = cues.current, t = clock.elapsedTime;
    const visible = 3.7 / (q.size * (1 + q.push));
    const z = visible / 2 / Math.tan(MathUtils.degToRad(cam.fov / 2));
    cam.position.set(Math.sin(t * 0.25) * 0.35 * (1 - q.focus) + Math.sin(t * 70) * q.jolt, 2.5 - q.focus * 0.7, z);
    cam.lookAt(0, 1.75, 0);
    cam.rotateZ(q.roll + Math.cos(t * 63) * q.jolt * 0.06);
    cam.setViewOffset(size.width, size.height, 0, (0.5 - q.y) * size.height, size.width, size.height);
  });
  return null;
}

/** One director for camera, light and suspense. Each change of scene is a GSAP timeline. */
function useDirector(state: ShowState): RefObject<Cues> {
  const cues = useRef<Cues>({ ...state.frame, push: 0, roll: 0, jolt: 0, level: 0.15, beam: 0, focus: 0, flash: 0 });
  const outcome = state.act?.outcome;
  useGSAP(() => {
    const q = cues.current;
    gsap.to(q, { y: state.frame.y, size: state.frame.size, duration: 0.8, ease: "power3.out" });
    const tl = gsap.timeline();
    if (state.tense) {
      // The lock: light drains, beams close in, and the camera creeps forward in heartbeats.
      tl.to(q, { level: 0.42, beam: 0.36, focus: 1, duration: 0.45, ease: "power2.in" })
        .to(q, { push: 0.1, duration: 0.16, ease: "power4.out" }, 0.3).to(q, { push: 0.06, duration: 0.3 })
        .to(q, { push: 0.2, duration: 0.16, ease: "power4.out" }, 0.85).to(q, { push: 0.15, duration: 0.26 })
        .to(q, { push: 0.3, duration: 0.14, ease: "power4.out" }, 1.3).to(q, { push: 0.42, duration: 0.6, ease: "power1.in" });
    } else {
      const slam = (time: number, force = 0.09) => tl.set(q, { jolt: force }, time).to(q, { jolt: 0, duration: 0.45, ease: "power2.out" }, time);
      tl.to(q, { push: 0, focus: 0, roll: 0, duration: outcome ? 0.35 : 0.7, ease: "back.out(1.6)" }, 0);
      if (outcome === "timeout") tl.to(q, { level: 0.7, beam: 0.05, duration: 0.05, repeat: 5, yoyo: true }, 0).to(q, { level: 0.05, beam: 0, duration: 0.12 }, 0.32);
      else if (outcome === "lakhon") {
        tl.to(q, { level: 0.04, beam: 0, duration: 0.1 }, 0).to(q, { push: 0.14, duration: 0.8, ease: "power1.in" }, 0.1)
          .to(q, { level: 1.15, beam: 0.34, flash: 3, duration: 0.09 }, 0.95).to(q, { flash: 0, push: 0, duration: 0.8, ease: "power2.out" }, 1.05);
        slam(0.95, 0.14);
      } else {
        tl.to(q, { level: 1, beam: 0.22, duration: 0.3 }, 0);
        if (outcome === "aam") [0.5, 0.72, 0.95].forEach((t) => slam(t, 0.025));
        if (outcome === "hatke") { tl.to(q, { roll: 0.035, duration: 0.5, ease: "power2.in" }, 0.2).to(q, { roll: 0, duration: 0.7, ease: "elastic.out(1, 0.4)" }, 0.9); slam(0.9, 0.07); }
        if (outcome === "zabardast") { tl.to(q, { flash: 2.6, duration: 0.05, repeat: 5, yoyo: true }, 0.12).set(q, { flash: 0 }); slam(0.15, 0.06); slam(0.9, 0.08); }
        if (outcome === "anmol") tl.to(q, { push: 0.1, duration: 2.4, ease: "sine.inOut" }, 0.2).to(q, { flash: 1.6, duration: 0.12 }, 0.45).to(q, { flash: 0, duration: 0.9 }, 0.57);
        if (outcome === "invalid") { slam(0, 0.13); tl.to(q, { level: 0.5, duration: 0.2 }, 0); }
      }
    }
  }, [state.frame.y, state.frame.size, state.tense, outcome, state.act?.key]);
  return cues;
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
  const cloth = useRef({ open: 0, sway: 0 });
  useGSAP(() => {
    const c = cloth.current;
    gsap.timeline()
      .to(c, state === "open" ? { open: -0.03, duration: 0.18, ease: "power2.out" } : { open: 0.95, duration: 0.05 })
      .to(c, { open: state === "open" ? 1 : 0, duration: state === "open" ? 1.35 : 0.95, ease: state === "open" ? "power3.inOut" : "bounce.out" })
      .fromTo(c, { sway: 1 }, { sway: 0, duration: 1.6, ease: "elastic.out(1, 0.25)" }, "<0.5");
  }, [state]);
  const folds = useThree(({ size }) => Math.max(6, Math.round((size.width / size.height) * 14)));
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(1, 16, folds * 8, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + 0.5) * Math.PI * 2 * folds) * 0.13);
    g.computeVertexNormals();
    return g;
  }, [folds]);
  const velvet = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 64; canvas.height = 4;
    const c = canvas.getContext("2d")!;
    ([["#e23d74", 0, 64], ["#b8285a", 34, 22], ["#7d1840", 48, 7], ["#f4608f", 10, 7]] as const).forEach(([color, x, w]) => { c.fillStyle = color; c.fillRect(x, 0, w, 4); });
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace; t.wrapS = RepeatWrapping; t.repeat.x = folds;
    return t;
  }, [folds]);
  useFrame(({ camera, size }) => {
    const { open, sway } = cloth.current;
    const cam = camera as PerspectiveCamera;
    const half = Math.tan(MathUtils.degToRad(cam.fov / 2)) * (cam.position.z - 2.2) * (size.width / size.height);
    const gathered = Math.min(0.13, 0.9 / half) * 1.1;
    const width = half * MathUtils.lerp(1.06, gathered * 1.3, open);
    for (const [mesh, side] of [[left.current!, -1], [right.current!, 1]] as const) {
      mesh.scale.x = width;
      mesh.position.x = side * (half - width / 2 + 0.05);
      mesh.rotation.z = side * (-0.012 * open + sway * 0.05);
    }
    top.current!.scale.x = half / 5;
  });
  return (
    <group position={[0, 0, 2.2]}>
      <mesh ref={left} geometry={geometry} position={[0, 1, 0]}><meshToonMaterial map={velvet} side={DoubleSide} /></mesh>
      <mesh ref={right} geometry={geometry} position={[0, 1, 0]}><meshToonMaterial map={velvet} side={DoubleSide} /></mesh>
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

function Lights({ mode, cues }: { mode: "none" | "tense" | Outcome; cues: RefObject<Cues> }) {
  const beams = useRef<Group>(null);
  const amb = useRef<AmbientLight>(null), key = useRef<DirectionalLight>(null);
  const map = useMemo(beamTexture, []);
  const tint = useMemo(() => new Color(), []);
  useFrame(({ clock }) => {
    const q = cues.current, t = clock.elapsedTime;
    amb.current!.intensity = q.level * 1.15 + q.flash;
    key.current!.intensity = q.level * 2.1;
    tint.set(BEAM[mode]);
    beams.current!.children.forEach((b, i) => {
      const m = (b as Mesh).material as MeshBasicMaterial;
      m.color.lerp(tint, 0.12);
      m.opacity = q.beam;
      const wander = (i - 1) * 0.34 + Math.sin(t * 0.7 + i * 2) * 0.2;
      b.rotation.z = MathUtils.lerp(wander, (i - 1) * 0.17, q.focus);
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

/** Plays a GSAP timeline on a group for as long as the act is on stage. */
function useAct(build: (group: Group, tl: gsap.core.Timeline) => void) {
  const ref = useRef<Group>(null);
  useGSAP(() => { build(ref.current!, gsap.timeline()); }, []);
  return ref;
}

function MangoFall() {
  const drops = useMemo(() => Array.from({ length: 11 }, (_, i) => ({ x: ((i * 0.618) % 1 - 0.5) * 4.6, z: 0.9 + (i % 3) * 0.35, size: i % 4 ? 0.62 : 0.85 })), []);
  const ref = useAct((g, tl) => g.children.forEach((m, i) => {
    tl.fromTo(m.position, { y: 8 }, { y: 0.4 * drops[i].size + 0.08, duration: 1.15, ease: "bounce.out" }, i * 0.085)
      .fromTo(m.rotation, { z: i, x: 0.3 }, { z: i % 2 ? 1.25 : -1.25, duration: 1.3, ease: "power2.out" }, i * 0.085)
      .fromTo(m.scale, { y: drops[i].size * 1.25 }, { y: drops[i].size, duration: 0.7, ease: "elastic.out(1, 0.3)" }, i * 0.085 + 0.42);
  }));
  return <><group ref={ref}>{drops.map((d, i) => <group key={i} position={[d.x, 9, d.z]} scale={d.size}><Mango /></group>)}</group>
    <Particles kind="burst" count={36} colors={["#7ac74f", "#ff8b3d"]} at={[0, 0.4, 1.3]} delay={0.5} life={0.9} size={0.08} /></>;
}

function KulhadRise() {
  const ref = useAct((g, tl) => {
    tl.fromTo(g.position, { y: -1.6 }, { y: 1.02, duration: 1.1, ease: "elastic.out(1, 0.55)" }, 0.05)
      .fromTo(g.scale, { x: 0.5, y: 0.5, z: 0.5 }, { x: 1.45, y: 1.45, z: 1.45, duration: 0.9, ease: "back.out(2)" }, 0.05)
      .to(g.rotation, { y: Math.PI * 2, duration: 7, ease: "none", repeat: -1 }, 0).to(g.rotation, { z: 0.09, duration: 0.9, ease: "sine.inOut", yoyo: true, repeat: -1 }, 0);
  });
  return <><group ref={ref} position={[0.95, -1.6, 1.5]}><Kulhad /></group><Particles kind="fountain" count={34} colors={["#bba0ff", "#fff5dc"]} at={[0.95, 0.2, 1.4]} size={0.07} life={1.3} /></>;
}

function RickshawDrive() {
  const ref = useAct((g, tl) => {
    tl.fromTo(g.position, { x: -7 }, { x: 0.35, duration: 1.05, ease: "power3.out" }, 0)
      .to(g.rotation, { z: 0.46, duration: 0.3, ease: "power2.out" }, 0.5).to(g.rotation, { z: 0, duration: 0.55, ease: "bounce.out" }, 0.82)
      .fromTo(g.rotation, { y: 0.1 }, { y: -0.46, duration: 0.7, ease: "back.out(2.5)" }, 0.55)
      .to(g.position, { y: 0.05, duration: 0.07, yoyo: true, repeat: -1, ease: "sine.inOut" }, 0);
  });
  return <><group ref={ref} position={[-7, 0, 1.6]} scale={1.18}><Rickshaw moving /></group>
    <Particles kind="burst" count={40} colors={["#c9b6de", "#fff5dc"]} at={[-0.9, 0.2, 1.7]} delay={0.6} life={0.9} size={0.12} />
    <Particles kind="burst" count={60} colors={["#d4f66b", "#fff5dc", "#ffcf48"]} at={[0, 1.9, 1.6]} delay={0.88} life={1.5} /></>;
}

function AnaarBlast() {
  const ref = useAct((g, tl) => g.children.forEach((pot, i) => {
    tl.from(pot.position, { y: 4, duration: 0.35, ease: "bounce.out" }, 0).to(pot.scale, { x: 1.06, y: 0.9, z: 1.06, duration: 0.06, yoyo: true, repeat: 40 }, 0.2 + i * 0.18);
  }));
  return (
    <>
      <group ref={ref}>{[-1.5, 1.5].map((x) => <group key={x} position={[x, 0, 1.3]} scale={0.95}><Anaar /></group>)}</group>
      {[-1.5, 1.5].map((x, i) => <Particles key={x} kind="fountain" count={95} colors={["#ff9bc5", "#ffcf48", "#e23d74", "#fff5dc"]} at={[x, 0.8, 1.3]} delay={0.2 + i * 0.18} size={0.085} />)}
      <Particles kind="burst" count={80} at={[0, 4.3, 0]} delay={0.9} life={1.7} />
    </>
  );
}

function GemRise() {
  const rays = useRef<Group>(null);
  const ref = useAct((g, tl) => {
    tl.fromTo(g.position, { y: -1 }, { y: 1.72, duration: 1.3, ease: "elastic.out(1, 0.6)" }, 0.1)
      .fromTo(g.scale, { x: 0.15, y: 0.15, z: 0.15 }, { x: 1.12, y: 1.12, z: 1.12, duration: 1, ease: "back.out(1.8)" }, 0.1)
      .fromTo(g.children[0].rotation, { y: -9 }, { y: 0, duration: 1.6, ease: "power3.out" }, 0.1)
      .to(g.children[0].rotation, { y: Math.PI * 2, duration: 4.5, ease: "none", repeat: -1 }, 1.7)
      .fromTo(rays.current!.scale, { x: 0, y: 0 }, { x: 1.6, y: 1.6, duration: 0.8, ease: "expo.out" }, 0.4)
      .to(rays.current!.rotation, { z: Math.PI * 2, duration: 18, ease: "none", repeat: -1 }, 0)
      .to(g.position, { y: 1.84, duration: 1.4, ease: "sine.inOut", yoyo: true, repeat: -1 }, 1.4);
  });
  return (
    <>
      <group ref={ref} position={[0, -1, 1.9]}>
        <group rotation={[0, 0, 0.16]}><Gem /></group>
        <group ref={rays} position={[0, 0, -0.9]}>
          {Array.from({ length: 10 }, (_, i) => <mesh key={i} rotation={[0, 0, (i / 10) * Math.PI * 2]}><circleGeometry args={[3, 1, -0.13, 0.26]} /><meshBasicMaterial color={i % 2 ? "#8ee7f0" : "#fff5dc"} transparent opacity={0.42} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} /></mesh>)}
        </group>
      </group>
      <Particles kind="burst" count={70} colors={["#8ee7f0", "#fff5dc", "#bba0ff"]} at={[0, 2, 1.9]} delay={0.45} life={1.6} size={0.07} />
      <Particles kind="rain" count={46} colors={["#8ee7f0", "#fff5dc"]} size={0.055} />
    </>
  );
}

function GoldenTicket() {
  const ref = useAct((g, tl) => {
    tl.set(g, { visible: false }, 0).set(g, { visible: true }, 0.95)
      .fromTo(g.position, { y: 6 }, { y: 0.95, duration: 1.3, ease: "elastic.out(1, 0.6)" }, 0.95)
      .fromTo(g.rotation, { y: 16 }, { y: 0, duration: 1.7, ease: "power3.out" }, 0.95)
      .to(g.rotation, { y: 0.32, duration: 1.1, ease: "sine.inOut", yoyo: true, repeat: -1 }, 2.7)
      .to(g.rotation, { z: 0.06, duration: 1.5, ease: "sine.inOut", yoyo: true, repeat: -1 }, 2.7);
  });
  return (
    <>
      <group ref={ref} position={[0, 6, 2]} scale={1.25}><Ticket gold text={["LAKHON", "MEIN EK"]} /></group>
      <Particles kind="rain" count={130} colors={["#ffcf48", "#fff5dc", "#ff8b3d"]} delay={1} size={0.085} />
      {([[-1.7, 4.4], [1.8, 4.9], [0, 5.3], [-1, 3.7], [1.3, 3.9]] as const).map(([x, y], i) => (
        <Particles key={i} kind="burst" count={60} colors={[["#ffcf48", "#fff5dc"], ["#ff9bc5", "#e23d74"], ["#d4f66b", "#fff5dc"]][i % 3]} at={[x, y, -0.8]} delay={1.1 + i * 0.55} life={1.7} />
      ))}
    </>
  );
}

function TicketCheck() {
  const ref = useAct((g, tl) => {
    tl.fromTo(g.position, { y: 5 }, { y: 0.95, duration: 0.9, ease: "back.out(1.5)" }).fromTo(g.rotation, { y: -0.4 }, { y: 0.4, duration: 1.8, ease: "sine.inOut", yoyo: true, repeat: -1 }, 0);
  });
  return <><group ref={ref} position={[0, 5, 1.8]} scale={0.95}><Ticket text={["JAANCH", "MEIN"]} /></group><Particles kind="burst" count={26} colors={["#fff5dc", "#ff9bc5"]} at={[0, 1.4, 1.6]} delay={0.35} life={1} /></>;
}

/** Television snow falling out of the set. */
function Snow() {
  return <Particles kind="burst" count={80} colors={["#fff5dc", "#6b5a7c", "#21172b"]} at={[0, 2.2, 0.8]} delay={0.02} life={1.1} size={0.08} />;
}

/** Sparks from the fuse box, then darkness. */
function Fuse() {
  return <Particles kind="burst" count={34} colors={["#ffcf48", "#fff5dc"]} at={[1.6, 3.4, 0.4]} delay={0.05} life={1} size={0.05} />;
}

const ACTS: Partial<Record<Outcome, () => React.ReactNode>> = {
  aam: MangoFall, khaas: KulhadRise, hatke: RickshawDrive, zabardast: AnaarBlast, anmol: GemRise, lakhon: GoldenTicket, pending: TicketCheck, invalid: Snow, timeout: Fuse,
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

/** The edge of the stage and the front row, watching in the dark. */
function Pit({ width }: { width: number }) {
  const heads = useRef<Group>(null);
  const row = useMemo(() => {
    const n = Math.min(26, Math.ceil(width / 0.95));
    return Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * 0.95, y: Math.sin(i * 2.4) * 0.12, bun: i % 3 === 1 }));
  }, [width]);
  useFrame(({ clock }) => heads.current!.children.forEach((h, i) => { h.position.y = row[i].y + Math.abs(Math.sin(clock.elapsedTime * 1.6 + i * 1.9)) * 0.07; h.rotation.z = Math.sin(clock.elapsedTime * 0.9 + i) * 0.05; }));
  return (
    <group position={[0, 0, 3.1]}>
      <mesh position={[0, -8.6, 0]}><planeGeometry args={[80, 16]} /><meshBasicMaterial color="#341b52" /></mesh>
      <mesh position={[0, -0.62, 0.02]}><planeGeometry args={[80, 0.16]} /><meshBasicMaterial color="#ffcf48" /></mesh>
      <mesh position={[0, -0.76, 0.02]}><planeGeometry args={[80, 0.1]} /><meshBasicMaterial color="#e23d74" /></mesh>
      <group position={[0, -1.75, 0.5]}>
        <group ref={heads}>
          {row.map(({ x, bun }, i) => (
            <group key={i} position={[x, 0, 0]}>
              <mesh><sphereGeometry args={[0.33, 14, 10]} /><meshBasicMaterial color="#170b26" /></mesh>
              <mesh position={[0, -0.72, 0]} scale={[1, 1.1, 0.4]}><sphereGeometry args={[0.52, 14, 10]} /><meshBasicMaterial color="#170b26" /></mesh>
              {bun && <mesh position={[0.05, 0.36, 0]}><sphereGeometry args={[0.15, 10, 8]} /><meshBasicMaterial color="#170b26" /></mesh>}
            </group>
          ))}
        </group>
        <mesh position={[0, -7.9, 0.1]}><planeGeometry args={[80, 14]} /><meshBasicMaterial color="#170b26" /></mesh>
      </group>
    </group>
  );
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
      <Pit width={9 * wide} />
    </>
  );
}

export default function ShowScene({ state }: { state: ShowState }) {
  return (
    <Stage3D bare camera={{ position: [0, 2.5, 18], fov: 30, near: 0.5, far: 80 }}>
      <color attach="background" args={["#170b26"]} />
      <Show state={state} />
    </Stage3D>
  );
}

function Show({ state }: { state: ShowState }) {
  const cues = useDirector(state);
  const outcome = state.act?.outcome;
  const Act = outcome ? ACTS[outcome] : undefined;
  return (
    <>
      <Rig cues={cues} />
      <Lights mode={outcome ?? (state.tense ? "tense" : "none")} cues={cues} />
      <Set />
      <Host state={state} />
      {Act && <Act key={state.act!.key} />}
      <Curtains state={state.curtain} />
    </>
  );
}
