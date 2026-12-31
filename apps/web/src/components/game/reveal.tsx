"use client";
import { useEnglish } from "@/lib/language";
import { percent, percentWords, points } from "@/lib/format";
import { LOOKS, outcomeOf } from "@/lib/tiers";
import type { PollAnswer, Reveal } from "@/lib/types";
import clsx from "clsx";
import { motion } from "framer-motion";
import { Flag } from "lucide-react";
import { Icon } from "../art";
import { Btn, Bubble } from "../ui";
import { BasisChip, CountUp } from "./parts";

const HEAD: Record<string, string> = { invalid: "Nahi chala", pending: "Jaanch mein", timeout: "Batti gul" };

function Column({ title, rows, tone }: { title: string; rows: PollAnswer[]; tone: string }) {
  return (
    <div className="rounded-xl border-[3px] border-ink bg-cream p-2.5">
      <h3 className={clsx("mb-1.5 inline-block -rotate-2 rounded border-2 border-ink px-1.5 py-0.5 text-sm leading-tight", tone)}>{title}</h3>
      <ul className="grid gap-1">
        {rows.map((r) => (
          <li key={r.name} className="flex items-baseline justify-between gap-2 border-b-2 border-dotted border-ink/30 pb-0.5 text-sm font-bold last:border-0">
            <span className="min-w-0 break-words leading-tight">{r.name}</span><span className="shrink-0 text-xs tabular-nums">{percent(r.share)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RevealSheet({ reveal, onNext, busy, trouble }: { reveal: Reveal; onNext: () => void; busy: boolean; trouble: string | null }) {
  const en = useEnglish();
  const outcome = outcomeOf(reveal), look = LOOKS[outcome], jackpot = outcome === "lakhon";
  const dark = look.text !== "#21172B";
  const wait = jackpot ? 1 : 0.12;
  const title = en && HEAD[outcome] ? look.meaning : HEAD[outcome] ?? look.name;
  return (
    <motion.section aria-live="polite" initial={{ y: "102%" }} animate={{ y: 0 }} exit={{ y: "102%" }} transition={{ type: "spring", stiffness: 190, damping: 24, delay: wait }}
      className="absolute inset-x-0 bottom-0 z-20 mx-auto flex max-h-[68dvh] max-w-2xl flex-col lg:bottom-6 lg:max-h-[62dvh]">
      <div className="pointer-events-none relative z-10 -mb-5 px-4 text-center">
        <motion.h2 initial={{ scale: 2.6, rotate: -14, opacity: 0 }} animate={{ scale: 1, rotate: -3, opacity: 1 }} transition={{ delay: wait + 0.22, type: "spring", stiffness: 330, damping: 17 }}
          className={clsx("poster print inline-block", title.length > 10 ? "text-[clamp(3rem,14.5vw,5.6rem)]" : "text-[clamp(4.4rem,22vw,8rem)]")}
          style={{ color: dark ? "#ff9bc5" : look.color, ["--stroke" as string]: "0.13em", textShadow: "0.05em 0.06em 0 #21172b" }}>{title}</motion.h2>
      </div>
      <div className="no-bar relative overflow-y-auto rounded-t-[1.8rem] border-[3px] border-b-0 border-ink px-4 pb-3 pt-9 lg:rounded-b-[1.8rem] lg:border-b-[3px]" style={{ background: look.color, color: look.text }}>
        <div className={clsx("halftone absolute inset-0 -z-0", dark && "[--dot:rgb(255_245_220/0.08)]")} aria-hidden />
        <div className="relative grid gap-3">
          <div className="flex items-center gap-3">
            <div className="shrink-0">
              <p className="font-display text-[3rem] font-extrabold leading-[0.95]"><CountUp to={reveal.points} prefix="+" delay={wait + 0.5} /></p>
              {reveal.multiplier > 1 && <span className="inline-block -rotate-2 rounded border-2 border-ink bg-genda px-1.5 text-sm font-bold text-ink">{points(reveal.base_points)} × {reveal.multiplier}</span>}
              <p className="text-sm font-bold">Total {points(reveal.total)}</p>
            </div>
            <Bubble tail="none" className="min-w-0 flex-1 px-3 py-2 font-display text-[1.05rem] font-extrabold leading-tight">{en ? look.meaning + "!" : reveal.reaction}</Bubble>
          </div>
          {reveal.verdict === "valid" && reveal.share !== null && (
            <div className="rounded-xl border-[3px] border-ink bg-cream p-3 text-ink">
              <div className="flex items-start justify-between gap-2">
                <p className="font-bold leading-tight"><span className="text-xs text-ink/70">{en ? "Your answer" : "Tumhara jawab"}</span><br /><span className="font-display text-xl font-extrabold">{reveal.canonical}</span></p>
                <BasisChip basis={reveal.basis} players={reveal.real_players} />
              </div>
              <div className="mt-2 h-5 overflow-hidden rounded-full border-[3px] border-ink bg-white"><motion.i className="block h-full border-r-[3px] border-ink bg-rani" initial={{ width: "100%" }} animate={{ width: `${Math.max(2, reveal.share * 100)}%` }} transition={{ delay: wait + 0.5, duration: 1, ease: [0.2, 0.8, 0.2, 1] }} /></div>
              <p className="mt-1.5 text-sm font-bold">{reveal.provisional ? (en ? "This is a new answer. Its rarity is provisional." : "Naya jawab hai, isliye abhi temporary rarity mili hai.") : en ? `${reveal.basis === "seeded" ? "About " : ""}${percent(reveal.share)} of players give this answer` : `${reveal.basis === "seeded" ? "Lagbhag " : ""}${percentWords(reveal.share)} log yahi bolte hain`}</p>
            </div>
          )}
          {reveal.verdict !== "valid" && (
            <p className="text-sm font-medium">
              {reveal.verdict === "timeout" ? (en ? "No answer before time ran out. Zero points." : "Time ke andar jawab nahi mila, isliye zero points.") : <>{en ? "You wrote" : "Tumne likha"} <b>{reveal.answer}</b>. {reveal.verdict === "pending" ? (en ? "This answer is under review. If accepted, your points will be added automatically." : "Yeh hamari list mein nahi hai, par sahi ho sakta hai. Check hone tak zero points. Sahi nikla toh points apne aap judenge.") : (en ? "This answer does not fit the question. Zero points." : "Yeh is sawaal ka sahi jawab nahi hai, isliye zero points.")}</>}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2.5 text-ink">
            <Column title={en ? "Popular answers" : "Sab bolte hain"} rows={reveal.popular} tone="bg-pink" />
            <Column title={en ? "Rare answers" : "Hatke jawab"} rows={reveal.rare} tone="bg-lime" />
          </div>
          {reveal.verdict !== "valid" && <div className="flex justify-end text-xs"><BasisChip basis={reveal.basis} players={reveal.real_players} /></div>}
          {reveal.fun_fact && <p className="flex items-start gap-2 text-sm font-medium"><Icon name="tv" size={26} />{reveal.fun_fact}</p>}
        </div>
      </div>
      <div className="border-x-[3px] border-ink px-4 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-2 lg:border-0 lg:bg-transparent! lg:pt-4" style={{ background: look.color }}>
        {trouble && <p role="alert" className="mb-2 rounded-lg border-[3px] border-ink bg-rani-deep px-3 py-1.5 text-sm font-bold text-cream">{trouble}</p>}
        <Btn big tone={outcome === "hatke" ? "yellow" : "lime"} className="w-full" onClick={onNext} disabled={busy} autoFocus>
          {reveal.last ? (en ? "See results" : "Result dekho") : reveal.checkpoint ? <><Flag size={20} strokeWidth={3} />{en ? "Checkpoint reached!" : "Checkpoint paar!"}</> : (en ? "Next question" : "Agla sawaal")}
        </Btn>
      </div>
    </motion.section>
  );
}
