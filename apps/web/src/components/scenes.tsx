"use client";
import { useWants3D } from "@/lib/settings";
import type { Outcome } from "@/lib/types";
import { LOOKS } from "@/lib/tiers";
import { motion } from "framer-motion";
import dynamic from "next/dynamic";
import { Component, type ReactNode } from "react";
import { DabbaJi, Icon } from "./art";
import type { ShowState } from "./three/show-scene";

const Hero3D = dynamic(() => import("./three/hero-scene"), { ssr: false, loading: () => <HeroDrawn /> });
const Show3D = dynamic(() => import("./three/show-scene"), { ssr: false, loading: () => <div className="size-full bg-stage-deep" /> });

/** A lost graphics context or a blocked GPU must never take the game down with it. */
class Safe extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export function HeroDrawn() {
  const bits: [string, string, number][] = [["cassette", "left-[4%] top-[12%] -rotate-12", 76], ["ticket", "right-[4%] top-[8%] rotate-12", 80], ["kulhad", "left-[7%] bottom-[22%] rotate-6", 66], ["tiffin", "right-[7%] bottom-[26%] -rotate-6", 68], ["mango", "right-[24%] top-[2%] rotate-12", 48]];
  return (
    <div className="relative mx-auto size-full max-w-xl" aria-hidden>
      {bits.map(([name, place, size], i) => <span key={name} className={`absolute ${place}`}><span className="bob block" style={{ animationDelay: `${i * -0.7}s` }}><Icon name={name} size={size} /></span></span>)}
      <DabbaJi className="absolute inset-x-0 bottom-0 mx-auto h-full" />
    </div>
  );
}

export function HeroScene() {
  const wants = useWants3D();
  if (wants === undefined) return <div className="size-full" />;
  return wants ? <Safe fallback={<HeroDrawn />}><Hero3D /></Safe> : <HeroDrawn />;
}

/** The same show, drawn: used without WebGL, with reduced motion, or with Lite graphics. */
function ShowDrawn({ state }: { state: ShowState }) {
  const outcome: Outcome | undefined = state.act?.outcome;
  const dark = outcome === "timeout";
  return (
    <div className="relative size-full overflow-hidden bg-stage-deep">
      <div className="rays absolute inset-0 transition-opacity duration-300" style={{ ["--ray-a" as string]: "#3b1f5c", ["--ray-b" as string]: "#4a2872", ["--ray-at" as string]: `50% ${state.frame.y * 100}%`, opacity: dark ? 0.12 : state.tense ? 0.5 : 1 }} />
      <div className="halftone absolute inset-0 [--dot:rgb(23_11_38/0.5)] [mask-image:radial-gradient(circle_at_50%_30%,transparent_20%,#000)]" />
      <div className="absolute inset-x-0 flex justify-center" style={{ top: `${(state.frame.y - state.frame.size / 2) * 100}%`, height: `${state.frame.size * 100}%` }}>
        <DabbaJi mood={state.mood} className={`h-full ${dark ? "opacity-30" : ""}`} />
        {outcome && !dark && (
          <motion.span key={state.act!.key} className="absolute bottom-0 h-[62%]" initial={{ scale: 0, rotate: -30, x: "-60%" }} animate={{ scale: 1, rotate: 0, x: "75%" }} transition={{ type: "spring", stiffness: 220, damping: 14 }}>
            <Icon name={LOOKS[outcome].icon} size={200} className="h-full w-auto" />
          </motion.span>
        )}
      </div>
      {(["left", "right"] as const).map((side) => (
        <motion.div key={side} className="absolute inset-y-0 border-ink bg-rani [background-image:repeating-linear-gradient(90deg,transparent_0_18px,rgb(33_23_43/0.28)_18px_26px)]" style={{ [side]: 0, borderInlineWidth: 3 }}
          initial={false} animate={{ width: state.curtain === "open" ? "7%" : "51%" }} transition={{ duration: 0.9, ease: [0.7, 0, 0.2, 1] }} />
      ))}
    </div>
  );
}

export function ShowScene({ state }: { state: ShowState }) {
  const wants = useWants3D();
  if (wants === undefined) return <div className="size-full bg-stage-deep" />;
  return wants ? <Safe fallback={<ShowDrawn state={state} />}><Show3D state={state} /></Safe> : <ShowDrawn state={state} />;
}
