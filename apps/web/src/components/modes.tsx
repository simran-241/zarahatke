"use client";
import { useEnglish } from "@/lib/language";
import { useApi } from "@/lib/api";
import { POSTERS } from "@/lib/modes";
import { sound } from "@/lib/sound";
import type { GameConfig, Mode } from "@/lib/types";
import clsx from "clsx";
import { motion } from "framer-motion";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "./art";
import { Btn, Loading, Sheet, Trouble } from "./ui";

const englishPosters: Record<string, [string, string, string]> = {
  daily: ["Daily show", "10 questions, 30 seconds each, one try", "Everyone gets the same ten questions. A new show starts at midnight."],
  gameshow: ["Big stage", "Climb the ranks", "Meet the rarity target to climb. Wrong answers score zero, but you keep your points."],
  adda: ["With friends", "Create a room and send the code", "Share ten timed questions with up to seven friends."],
  muqabla: ["Showdown", "Private 1v1 · 20 seconds", "Race through quick rounds. The rarest correct answers win."],
  campus: ["College rivalry", "Two teams · One room", "Build equal teams and compare your totals in a private room."],
  practice: ["Practice", "No timer, no streak pressure", "Play as much as you like without affecting the leaderboard."],
};

const TILT = [-1.2, 1.6, -1.8, 1.1, -0.9, 1.8];

function Poster({ mode, i, onSoon }: { mode: Mode; i: number; onSoon: () => void }) {
  const en = useEnglish();
  const p = POSTERS[mode.slug];
  const inner = (
    <>
      <span aria-hidden className="rays absolute inset-0 opacity-25" style={{ ["--ray-a" as string]: "transparent", ["--ray-b" as string]: p.ink, ["--ray-at" as string]: "50% 46%" }} />
      <span className="absolute inset-2 border-2 opacity-60" style={{ borderColor: p.ink }} aria-hidden />
      <span className="relative flex h-full flex-col items-center px-4 pb-5 pt-5 text-center">
        <span className="font-hindi text-base font-bold">{en ? englishPosters[mode.slug][0] : p.hindi}</span>
        <Icon name={p.icon} size={116} className="my-3 drop-shadow-[4px_4px_0_#21172b] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" />
        <span className="poster mt-auto text-[2.5rem]">{mode.name}</span>
        <span className="mt-2 text-sm font-bold leading-snug">{en ? englishPosters[mode.slug][1] : p.line}</span>
      </span>
      {!mode.available && <span className="absolute -inset-x-6 top-[38%] rotate-[-9deg] border-y-[3px] border-ink bg-cream py-1.5 text-center font-display text-lg font-extrabold text-ink">{en ? "Coming soon" : "Jald aa raha hai"}</span>}
    </>
  );
  const look = "press group relative block h-full min-h-[21rem] w-full overflow-hidden border-[3px] border-line";
  return (
    <motion.li initial={{ opacity: 0, y: 50, rotate: TILT[i % 6] * 4 }} whileInView={{ opacity: 1, y: 0, rotate: TILT[i % 6] }} viewport={{ once: true, margin: "-40px" }} transition={{ type: "spring", stiffness: 140, damping: 16, delay: (i % 3) * 0.06 }} className="relative w-[16.5rem] shrink-0 snap-center sm:w-auto">
      <i aria-hidden className="absolute -top-3 left-1/2 z-10 h-7 w-20 -translate-x-1/2 rotate-2 border-2 border-ink/40 bg-cream/80" />
      {mode.available
        ? <Link href={["adda", "muqabla", "campus"].includes(mode.slug) ? `/rooms/${mode.slug}` : mode.slug === "gameshow" ? "/gameshow" : mode.slug === "practice" ? "/practice" : "/play"} onClick={() => sound.tap()} className={look} style={{ background: p.color, color: p.ink }}>{inner}</Link>
        : <button type="button" onClick={() => { sound.tap(); onSoon(); }} aria-label={`${mode.name}: jald aa raha hai. Zyada jaano`} className={look} style={{ background: p.color, color: p.ink }}>{inner}</button>}
    </motion.li>
  );
}

export function ModeWall({ row, skipDaily }: { row?: boolean; skipDaily?: boolean }) {
  const en = useEnglish();
  const { data, error, mutate } = useApi<GameConfig>("/config");
  const [soon, setSoon] = useState<Mode | null>(null);
  if (error) return <Trouble message={error.message} retry={() => mutate()} />;
  if (!data) return <Loading label="Poster chipak rahe hain" />;
  return (
    <>
      <ul className={clsx("gap-6", row ? "no-bar -mx-5 flex snap-x overflow-x-auto px-8 pb-6 pt-5 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0" : "grid place-items-stretch max-sm:[&>li]:w-full sm:grid-cols-2 lg:grid-cols-3")}>
        {data.modes.filter((m) => !skipDaily || m.slug !== "daily").map((m, i) => <Poster key={m.slug} mode={m} i={i} onSoon={() => setSoon(m)} />)}
      </ul>
      <Sheet open={Boolean(soon)} onClose={() => setSoon(null)} title={soon?.name ?? ""}>
        {soon && <>
          <div className="flex items-center gap-4"><Icon name={POSTERS[soon.slug].icon} size={84} /><p className="font-medium">{en ? englishPosters[soon.slug][2] : POSTERS[soon.slug].about}</p></div>
          <p className="mt-4 inline-block -rotate-1 border-[3px] border-ink bg-yellow px-3 py-1 font-display font-extrabold text-ink">{en ? "Coming soon. Play Aaj Ka Hatke in the meantime." : "Abhi ban raha hai. Tab tak Aaj Ka Hatke khelo."}</p>
          <Btn className="mt-5 w-full" onClick={() => setSoon(null)}>{en ? "Got it" : "Theek hai"}</Btn>
        </>}
      </Sheet>
    </>
  );
}
