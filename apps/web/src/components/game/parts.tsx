"use client";
import { useEnglish } from "@/lib/language";
import { basisLabel, percent, points } from "@/lib/format";
import { sound } from "@/lib/sound";
import { LOOKS, outcomeOf } from "@/lib/tiers";
import type { Basis, Game, PollAnswer, Rank } from "@/lib/types";
import clsx from "clsx";
import { animate, motion } from "framer-motion";
import { Flag } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../art";

export function CountUp({ to, from = 0, className, prefix = "", duration = 1.1, delay = 0 }: { to: number; from?: number; className?: string; prefix?: string; duration?: number; delay?: number }) {
  const [value, setValue] = useState(from);
  const last = useRef(0);
  useEffect(() => {
    const run = animate(from, to, {
      duration, delay, ease: "easeOut",
      onUpdate: (v) => { setValue(Math.round(v)); if (v !== from && performance.now() - last.current > 70) { last.current = performance.now(); sound.count(); } },
      onComplete: () => setValue(to),
    });
    return () => run.stop();
  }, [to, from, duration, delay]);
  return <span className={clsx("tabular-nums", className)} aria-label={`${prefix}${points(to)}`}>{prefix}{points(value)}</span>;
}

/** A film strip: one frame per question. */
export function FilmStrip({ game }: { game: Game }) {
  const done = new Map(game.answered.map((a) => [a.position, a]));
  return (
    <ol className="flex w-full gap-[3px]" aria-label={`${game.answered.length} of ${game.total_questions} sawaal ho gaye`}>
      {Array.from({ length: game.total_questions }, (_, i) => {
        const n = i + 1, a = done.get(n), look = a && LOOKS[outcomeOf(a)], live = game.live?.position === n;
        const milestone = game.checkpoints.includes(n);
        return (
          <li key={n} className={clsx("relative grid h-7 flex-1 place-items-center rounded-[5px] border-2 border-ink text-[0.7rem] font-bold leading-none", live ? "bg-cream text-ink" : !a && "bg-[#3b2752] text-cream")}
            style={look ? { background: look.color, color: look.text } : undefined} title={look?.name}>
            {look ? <Icon name={look.icon} size={17} label={look.name} /> : n}
            {milestone && <i aria-hidden className="absolute -bottom-2 left-1/2 size-0 -translate-x-1/2 border-x-[5px] border-b-[6px] border-x-transparent border-b-yellow" />}
          </li>
        );
      })}
    </ol>
  );
}

const R = 42, LEN = 2 * Math.PI * R;
export function Dial({ left, total, lead, held }: { left: number; total: number; lead: number; held?: boolean }) {
  const en = useEnglish();
  const secs = Math.ceil(left / 1000), hot = secs <= 10 && lead === 0 && !held;
  return (
    <div className={clsx("relative size-[5.5rem] shrink-0", hot && "animate-[bob_0.5s_infinite]")} role="timer" aria-label={en ? `${secs} seconds left` : `${secs} second bache hain`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r="48" fill="#21172b" />
        <circle cx="50" cy="50" r={R} fill="none" stroke="#4a2872" strokeWidth="10" />
        <circle cx="50" cy="50" r={R} fill="none" stroke={held ? "#bba0ff" : hot ? "#ff5a8d" : "#ffcf48"} strokeWidth="10" strokeDasharray={LEN}
          strokeDashoffset={LEN * (1 - Math.min(1, left / total))} style={{ transition: "stroke-dashoffset 0.12s linear, stroke 0.3s" }} />
        {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={50 + Math.cos((i * Math.PI) / 6) * 33} cy={50 + Math.sin((i * Math.PI) / 6) * 33} r="1.500" fill="#fff5dc" opacity=".5" />)}
      </svg>
      <span className={clsx("absolute inset-0 grid place-items-center font-display text-4xl font-extrabold tabular-nums", hot ? "text-[#ff7fa6]" : "text-cream")}>{secs}</span>
      {hot && <span className="sr-only" aria-live="assertive">{secs === 10 ? (en ? "10 seconds left" : "10 second bache hain") : ""}</span>}
    </div>
  );
}

export function BasisChip({ basis, players }: { basis: Basis; players: number }) {
  const en = useEnglish();
  const label = en ? {
    seeded: { short: "Estimate", long: "Estimated until enough players answer." },
    blended: { short: "Mixed", long: `Estimates and answers from ${points(players)} players.` },
    real: { short: "Actual", long: `Answers from ${points(players)} players.` },
  }[basis] : basisLabel(basis, players);
  return (
    <details className="group relative inline-block text-left">
      <summary className="inline-flex min-h-7 list-none items-center gap-1 rounded-full border-2 border-ink bg-cream px-2.5 text-xs font-bold text-ink">{label.short}<span aria-hidden className="grid size-4 place-items-center rounded-full bg-ink text-[0.65rem] text-cream">?</span></summary>
      <p className="absolute right-0 z-20 mt-1.5 w-60 rounded-xl border-[3px] border-ink bg-cream p-3 text-xs font-medium text-ink shadow-[4px_4px_0_#21172b]">{label.long}</p>
    </details>
  );
}

/** Audience poll. Bars grow like hands going up. */
export function Poll({ answers, basis }: { answers: PollAnswer[]; basis: Basis }) {
  const en = useEnglish();
  const top = answers[0]?.share ?? 1;
  return (
    <div className="rounded-xl border-[3px] border-ink bg-yellow p-3 text-ink">
      <p className="mb-2 flex items-center justify-between gap-2 text-sm font-bold"><span>{en ? "Popular answers to avoid" : "Janta yeh bol rahi hai. Inse bacho!"}</span><BasisChip basis={basis} players={0} /></p>
      <ul className="grid gap-1.5">
        {answers.map((a, i) => (
          <li key={a.name} className="relative flex h-8 items-center justify-between overflow-hidden rounded-md border-2 border-ink bg-cream px-2 text-sm font-bold">
            <motion.i className="absolute inset-y-0 left-0 bg-pink" initial={{ width: 0 }} animate={{ width: `${(a.share / top) * 88}%` }} transition={{ delay: i * 0.12, type: "spring", stiffness: 90 }} />
            <span className="relative truncate">{a.name}</span><span className="relative tabular-nums">{percent(a.share)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Ladder({ game, ranks, brief }: { game: Game; ranks: Rank[]; brief?: boolean }) {
  const en = useEnglish();
  const done = new Map(game.answered.map((a) => [a.position, a]));
  let running = 0;
  const rungs = Array.from({ length: game.total_questions }, (_, i) => {
    const a = done.get(i + 1);
    running += a?.points ?? 0;
    return { n: i + 1, a, total: a ? running : null, milestone: game.checkpoints.includes(i + 1) };
  }).reverse();
  const next = ranks.find((r) => r.min_score > game.score);
  const from = game.rank.min_score, width = next ? ((game.score - from) / (next.min_score - from)) * 100 : 100;
  return (
    <div>
      <div className={clsx("rounded-xl border-[3px] border-ink bg-yellow p-3 text-ink", !brief && "mb-4")}>
        <p className="text-xs font-bold">{en ? "Current rank" : "Abhi ki padvi"}</p>
        <p className="poster text-3xl">{game.rank.name}</p>
        <div className="mt-2 h-4 overflow-hidden rounded-full border-[3px] border-ink bg-cream"><motion.i className="block h-full bg-rani" initial={{ width: 0 }} animate={{ width: `${width}%` }} /></div>
        <p className="mt-1.5 text-xs font-bold">{next ? en ? `${points(next.min_score - game.score)} more to reach ${next.name}` : `${points(next.min_score - game.score)} aur, phir ${next.name}` : (en ? "Top rank!" : "Isse upar kuch nahi!")}</p>
      </div>
      {!brief && <><ol className="grid gap-1" reversed>
        {rungs.map(({ n, a, total, milestone }) => {
          const live = game.live?.position === n || (!game.live && game.answered.length + 1 === n && game.status === "active");
          const look = a && LOOKS[outcomeOf(a)];
          return (
            <li key={n} aria-current={live ? "step" : undefined}
              className={clsx("flex h-9 items-center gap-2 rounded-lg border-[3px] px-2 text-sm font-bold", live ? "border-ink bg-lime text-ink" : a ? "border-ink bg-white/12 text-cream" : "border-transparent text-cream/60")}>
              <span className="w-5 text-right tabular-nums">{n}</span>
              {look ? <Icon name={look.icon} size={22} label={look.name} /> : <span aria-hidden className="grid w-[22px] place-items-center"><i className="size-2 rotate-45 bg-current opacity-60" /></span>}
              <span className="flex-1 truncate">{look?.name ?? (live ? (en ? "You are here" : "Abhi yahan") : "")}</span>
              {milestone && <span className="inline-flex items-center gap-1 rounded bg-yellow px-1.5 text-xs text-ink"><Flag size={11} strokeWidth={3} />{en ? "Checkpoint" : "Padaav"}</span>}
              {total !== null && <span className="tabular-nums">{points(total)}</span>}
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs text-cream/80">{en ? "Questions 3 and 7 are checkpoints. You keep every point you earn." : "Sawaal 3 aur 7 bade padaav hain. Jo points kamaye, woh har haal mein tumhare."}</p></>}
    </div>
  );
}
