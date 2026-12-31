"use client";
import { useEnglish } from "@/lib/language";
import { LOOKS } from "@/lib/tiers";
import { buzz, sound } from "@/lib/sound";
import type { Tier } from "@/lib/types";
import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { Icon } from "./art";

const SWEETS: [string, Tier, number][] = [["Gulab Jamun", "aam", 100], ["Jalebi", "khaas", 250], ["Ghevar", "hatke", 500], ["Sandesh", "zabardast", 750], ["Bal Mithai", "anmol", 1000], ["Khaja", "lakhon", 2000]];

/** A worked example with made-up rarities, and labelled as one. */
export function RarityDemo({ onTry }: { onTry?: () => void }) {
  const en = useEnglish();
  const [pick, setPick] = useState<number | null>(null);
  const chosen = pick === null ? null : SWEETS[pick];
  const look = chosen && LOOKS[chosen[1]];
  return (
    <div className="border-[3px] border-ink bg-cream p-4 text-ink shadow-[7px_7px_0_#21172b]">
      <p className="text-sm font-bold text-ink/70">{en ? "Try an example. Tap one." : "Udaharan. Kisi ek ko chhuo."}</p>
      <p className="mt-1 font-display text-2xl font-extrabold leading-tight">{en ? "Name an Indian sweet" : "Koi bhi Indian mithai batao"}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {SWEETS.map(([name, tier], i) => (
          <li key={name}><button type="button" aria-pressed={pick === i} onClick={() => { setPick(i); sound.reveal(tier); buzz(tier); onTry?.(); }} className={clsx("press press-sm min-h-11 rounded-full border-[3px] border-ink px-3.5 font-bold", pick === i ? "bg-ink text-cream" : "bg-white")}>{name}</button></li>
        ))}
      </ul>
      <div className="mt-4 h-28 overflow-hidden border-[3px] border-ink" style={{ background: look?.color ?? "#21172b" }} aria-live="polite">
        <AnimatePresence mode="wait">
          {chosen && look ? (
            <motion.div key={chosen[0]} initial={{ x: -260, rotate: -8 }} animate={{ x: 0, rotate: 0 }} exit={{ x: 300 }} transition={{ type: "spring", stiffness: 260, damping: 20 }} className="flex h-full items-center gap-4 px-4">
              <Icon name={look.icon} size={76} /><div><p className={clsx("poster", look.name.length > 10 ? "text-4xl" : "text-5xl")}>{look.name}</p><p className="font-display text-2xl font-extrabold">+{chosen[2].toLocaleString("en-IN")}</p></div>
            </motion.div>
          ) : <p className="grid h-full place-items-center px-4 text-center font-bold text-yellow">{en ? "Which sweet will the fewest people name?" : "Kaunsi mithai sabse kam log bolenge?"}</p>}
        </AnimatePresence>
      </div>
    </div>
  );
}
