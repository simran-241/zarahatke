import { percentileText, points, showNo } from "@/lib/format";
import { LOOKS } from "@/lib/tiers";
import type { Scorecard } from "@/lib/types";
import { Icon } from "./art";

export function TicketCard({ card, en = false }: { card: Scorecard; en?: boolean }) {
  const facts = [
    ["Streak", en ? `${card.streak} days` : `${card.streak} din`],
    ["Percentile", en ? card.percentile === null ? "Not yet available" : `Ahead of ${card.percentile}%` : percentileText(card)],
    [(en ? "Player" : "Khiladi"), card.name],
  ];
  return (
    <article className="text-ink drop-shadow-[7px_7px_0_#21172b]" aria-label={`Scorecard: ${points(card.score)} points, ${card.rank.name}`}>
      <div className="zigzag -mb-[3px] flex items-center justify-between border-[3px] border-b-0 border-ink bg-rani px-4 pb-5 pt-3 text-cream">
        <p className="poster text-2xl">Aaj ka hatke</p><p className="poster text-2xl text-yellow">Show no. {showNo(card.number)}</p>
      </div>
      <div className="border-x-[3px] border-ink bg-cream px-4 pb-4 pt-3">
        <div className="flex items-end justify-between gap-3">
          <div><p className="poster print text-[clamp(4rem,19vw,6.5rem)] text-yellow" style={{ ["--stroke" as string]: "0.1em" }}>{points(card.score)}</p><p className="mt-1 text-sm font-bold">points</p></div>
          <p className="mb-6 max-w-[46%] rotate-3 rounded-xl border-[3px] border-ink bg-lime px-3 py-2 text-center shadow-[4px_4px_0_#21172b]"><span className="block text-xs font-bold">{en ? "Rank" : "Padvi"}</span><span className="poster text-[1.7rem]">{card.rank.name}</span></p>
        </div>
        <ol className="mt-3 grid grid-cols-5 gap-2" aria-label={en ? "Rarity per question" : "Har sawaal ki rarity"}>
          {card.tiles.map((t, i) => (
            <li key={i} className="grid aspect-[1.15] place-items-center rounded-lg border-[3px] border-ink" style={{ background: t ? LOOKS[t].color : "#e9ddc4" }}>
              {t ? <Icon name={LOOKS[t].icon} size={38} label={LOOKS[t].name} /> : <span className="sr-only">{en ? "Skipped" : "Nahi khela"}</span>}
            </li>
          ))}
        </ol>
      </div>
      <dl className="ticket relative grid grid-cols-3 gap-2 border-x-[3px] border-b-[3px] border-t-[3px] border-dashed border-ink bg-pink px-5 py-3.5 [border-bottom-style:solid] [border-inline-style:solid]">
        {facts.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-xs font-bold">{k}</dt><dd className="font-display text-lg leading-tight break-words font-extrabold">{v}</dd></div>)}
      </dl>
    </article>
  );
}
