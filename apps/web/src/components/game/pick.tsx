"use client";
import { useEnglish, lifelineHelp } from "@/lib/language";
import { LIFELINE_ICON } from "@/lib/art";
import { buzz, sound } from "@/lib/sound";
import type { Lifeline, LifelineSlug } from "@/lib/types";
import clsx from "clsx";
import { motion } from "framer-motion";
import { useState } from "react";
import { Icon } from "../art";
import { Btn } from "../ui";

const TONE: Record<LifelineSlug, string> = {
  janta: "bg-yellow", dost: "bg-pink", ishara: "bg-lavender", palat: "bg-lime", ruko: "bg-cream", double: "bg-genda",
};
const TILT = [-2, 1.5, 1, -1.5, -1, 2];

export function PickLifelines({ lifelines, onStart, busy }: { lifelines: Lifeline[]; onStart: (picks: LifelineSlug[]) => void; busy: boolean }) {
  const en = useEnglish();
  const [picks, setPicks] = useState<LifelineSlug[]>([]);
  const toggle = (slug: LifelineSlug) => {
    if (picks.includes(slug)) { sound.drop(); setPicks(picks.filter((p) => p !== slug)); }
    else if (picks.length < 3) { sound.pick(); buzz(15); setPicks([...picks, slug]); }
    else buzz(60);
  };
  return (
    <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: 60 }} transition={{ duration: 0.25 }}
      className="absolute inset-0 z-20 mx-auto flex max-w-3xl flex-col justify-end px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="min-h-0 overflow-y-auto no-bar -mx-2 px-2 pt-3">
        <h1 className="poster print text-[clamp(3rem,13.5vw,5.5rem)] text-yellow" style={{ ["--stroke" as string]: "0.12em" }}>{en ? "Pick three lifelines" : "Teen saathi chuno"}</h1>
        <p className="mb-4 mt-2 max-w-md font-medium text-cream">{en ? "Choose carefully. Each lifeline works once." : "Har lifeline ek hi baar chalegi. Soch ke uthao."}</p>
        <ul className="grid grid-cols-2 gap-3 pb-2 pr-1.5 sm:grid-cols-3">
          {lifelines.map((l, i) => {
            const at = picks.indexOf(l.slug), on = at >= 0;
            return (
              <motion.li key={l.slug} initial={{ y: 80, rotate: 12, opacity: 0 }} animate={{ y: 0, rotate: on ? 0 : TILT[i], opacity: 1 }} transition={{ delay: 0.05 * i, type: "spring", stiffness: 240, damping: 18 }}>
                <button type="button" aria-pressed={on} onClick={() => toggle(l.slug)}
                  className={clsx("press relative flex h-full w-full flex-col items-start rounded-2xl border-[3px] border-ink p-3 text-left text-ink", TONE[l.slug], on && "outline-4 outline-offset-2 outline-cream", !on && picks.length === 3 && "brightness-[0.55] saturate-50")}>
                  <Icon name={LIFELINE_ICON[l.slug]} size={50} />
                  <span className="mt-1.5 font-display text-[1.15rem] font-extrabold leading-none">{l.name}</span>
                  <span className="mt-1 text-[0.8rem] font-medium leading-snug">{en ? lifelineHelp[l.slug] : l.description}</span>
                  {on && <motion.span initial={{ scale: 2.4, rotate: 30 }} animate={{ scale: 1, rotate: -8 }} className="absolute right-2 top-2 grid size-10 place-items-center rounded-full border-[3px] border-ink bg-rani font-display text-xl font-extrabold text-cream">{at + 1}</motion.span>}
                </button>
              </motion.li>
            );
          })}
        </ul>
      </div>
      <Btn big className="mt-3 w-full" disabled={picks.length !== 3 || busy} onClick={() => onStart(picks)}>
        {picks.length === 3 ? (en ? "Start the show!" : "Parda uthao!") : en ? `Pick ${3 - picks.length} more` : `${3 - picks.length} aur chuno`}
      </Btn>
    </motion.section>
  );
}
