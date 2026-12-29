"use client";
import { points } from "@/lib/format";
import type { Leader } from "@/lib/types";
import clsx from "clsx";
import { motion } from "framer-motion";
import { Icon } from "./art";

const STEP = [
  { place: 1, h: "h-36", color: "bg-yellow", order: "order-2" }, { place: 2, h: "h-26", color: "bg-lavender", order: "order-1" }, { place: 3, h: "h-20", color: "bg-pink", order: "order-3" },
];

/** Victory stand. Empty places stay visibly empty: there are no invented players. */
export function Podium({ rows }: { rows: Leader[] }) {
  return (
    <ol className="grid grid-cols-3 items-end">
      {STEP.map((s, i) => {
        const r = rows[i];
        return (
          <li key={s.place} className={clsx("flex min-w-0 flex-col items-center", s.order)}>
            {r ? <motion.span initial={{ y: 50, scale: 0 }} whileInView={{ y: 0, scale: 1 }} viewport={{ once: true }} transition={{ delay: 0.15 * (3 - i), type: "spring" }} className={clsx("grid place-items-center rounded-full border-[3px] border-ink bg-cream", i === 0 ? "size-20" : "size-16")}><Icon name={r.avatar} size={i === 0 ? 54 : 42} /></motion.span>
              : <span className="grid size-16 place-items-center rounded-full border-[3px] border-dashed border-line/60 font-display text-2xl font-extrabold text-soft">?</span>}
            <p className="mt-1.5 w-full truncate px-1 text-center text-sm font-bold">{r ? r.name : "Khaali kursi"}{r?.is_me && " (tum)"}</p>
            <p className="font-display text-lg font-extrabold tabular-nums">{r ? points(r.score) : "–"}</p>
            <div className={clsx("mt-1 grid w-full place-items-center border-[3px] border-line text-ink", s.h, s.color)}><span className="poster text-6xl">{s.place}</span></div>
          </li>
        );
      })}
    </ol>
  );
}

export function LeaderRows({ rows }: { rows: Leader[] }) {
  return (
    <ol className="divide-y-[3px] divide-line/25" start={rows[0]?.place}>
      {rows.map((r, i) => (
        <li key={`${r.place}-${r.name}-${i}`} className={clsx("flex items-center gap-3 px-3 py-2.5", r.is_me && "rounded-lg bg-lime text-ink")}>
          <span className="w-8 text-right font-display text-xl font-extrabold tabular-nums">{r.place}</span><Icon name={r.avatar} size={34} />
          <span className="min-w-0 flex-1 truncate font-bold">{r.name}{r.is_me && " (tum)"}</span><span className="font-display text-xl font-extrabold tabular-nums">{points(r.score)}</span>
        </li>
      ))}
    </ol>
  );
}
