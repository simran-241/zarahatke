"use client";
import type { Mood } from "@/lib/art";
import { buzz, sound } from "@/lib/sound";
import { useFrame, useThree } from "@react-three/fiber";
import { useRef, useState } from "react";
import type { Group } from "three";
import { Dabba } from "./dabba";
import { Cassette, Floating, Kulhad, Mango, Podium, Rickshaw, Ticket, Tiffin } from "./props";
import { Stage3D } from "./stage3d";

function Lap() {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    const a = -clock.elapsedTime * 0.55;
    ref.current!.position.set(Math.cos(a) * 2.45, -0.45, Math.sin(a) * 1.9);
    ref.current!.rotation.y = -a + Math.PI / 2;
  });
  return <group ref={ref} scale={0.72}><Rickshaw moving /></group>;
}

function World() {
  const [mood, setMood] = useState<Mood>("happy");
  const { width, height } = useThree((s) => s.viewport);
  const scale = Math.min(width / 6.6, height / 5.4);
  const poke = () => {
    const next: Mood[] = ["wow", "love", "think", "static"];
    setMood((m) => next[(next.indexOf(m) + 1) % next.length]);
    sound.reveal("khaas"); buzz(20);
    setTimeout(() => setMood("happy"), 1900);
  };
  return (
    <group scale={scale} position={[0, -height * 0.36, 0]}>
      <Podium />
      <group onClick={poke} onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
        <Dabba mood={mood} talking={mood === "happy"} position={[0, 0.03, 0]} scale={1.08} />
      </group>
      <Lap />
      <Floating position={[-2.35, 2.75, -0.5]} scale={0.78} speed={1.1}><Cassette /></Floating>
      <Floating position={[2.4, 3.05, -0.4]} scale={0.7} speed={0.9}><Ticket /></Floating>
      <Floating position={[-2.55, 1.15, 0.2]} scale={0.72} tilt={0.12}><Kulhad /></Floating>
      <Floating position={[2.55, 1.5, 0.1]} scale={0.68} tilt={0.15} speed={1.2}><Tiffin /></Floating>
      <Floating position={[1.62, 4.15, -0.8]} scale={0.55} speed={1.3}><Mango /></Floating>
    </group>
  );
}

export default function HeroScene() {
  return <Stage3D camera={{ position: [0, 1.1, 11], fov: 32 }}><World /></Stage3D>;
}
