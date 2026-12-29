"use client";
import { useApi, useMe } from "@/lib/api";
import { points, shareText, showNo } from "@/lib/format";
import { BRAND } from "@/lib/brand";
import { drawScorecard, saveBlob, type CardFormat } from "@/lib/scorecard";
import { buzz, sound } from "@/lib/sound";
import { LOOKS, outcomeOf } from "@/lib/tiers";
import type { Results } from "@/lib/types";
import { motion } from "framer-motion";
import { Copy, Download, Share2 } from "lucide-react";
import { useState } from "react";
import { Icon } from "./art";
import { Confetti } from "./confetti";
import { TicketCard } from "./ticket-card";
import { Btn, Countdown, LinkBtn, Loading, Trouble } from "./ui";

export function ResultsClient({ id }: { id: string }) {
  const { data, error, mutate } = useApi<Results>(`/sessions/${id}/results`);
  const { data: me } = useMe();
  const [note, setNote] = useState<string | null>(null);
  const [working, setWorking] = useState<string | null>(null);
  if (error) return error.code === "still_playing"
    ? <div className="grid min-h-[60dvh] place-items-center p-6 text-center"><div><h1 className="poster text-6xl">Khel abhi baaki hai</h1><LinkBtn href="/play" big className="mt-5">Wapas khelo</LinkBtn></div></div>
    : <Trouble message={error.message} retry={() => mutate()} />;
  if (!data) return <Loading label="Ticket chhap raha hai" />;
  const { card } = data;
  const link = `${typeof location === "undefined" ? "" : location.origin}/s/${card.share_code}`;
  const file = (f: CardFormat) => `${BRAND.slug}-${showNo(card.number)}-${f}.png`;
  const act = async (name: string, fn: () => Promise<string | void>) => {
    setWorking(name); setNote(null);
    try { setNote((await fn()) ?? null); }
    catch (e) { if ((e as Error).name !== "AbortError") setNote("Yeh nahi ho paya. Phir se try karo."); }
    setWorking(null);
  };
  const share = () => act("share", async () => {
    const text = shareText(card, link);
    if (navigator.share) {
      const image = new File([await drawScorecard(card, "whatsapp")], file("whatsapp"), { type: "image/png" });
      await navigator.share(navigator.canShare?.({ files: [image] }) ? { text, files: [image] } : { text });
    } else { await navigator.clipboard.writeText(text); return "Score copy ho gaya. Kahin bhi paste karo."; }
  });
  const save = (f: CardFormat) => act(f, async () => { saveBlob(await drawScorecard(card, f), file(f)); sound.pick(); buzz(20); return "Ticket download ho gaya."; });

  const best = [...data.rounds].sort((a, b) => b.points - a.points)[0];
  const cut = card.status !== "completed";
  return (
    <div>
      {!cut && card.score > 0 && <Confetti />}
      <section className="rays relative overflow-hidden border-b-[3px] border-line pb-12 pt-7" style={{ ["--ray-a" as string]: "#bba0ff", ["--ray-b" as string]: "#ae8ff8", ["--ray-at" as string]: "50% 30%" }}>
        <div className="mx-auto grid max-w-5xl items-start gap-8 px-4 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <h1 className="poster print mb-4 text-center text-[clamp(3.2rem,15vw,6.5rem)] text-cream lg:text-left" style={{ ["--stroke" as string]: "0.12em" }}>{cut ? "Interval ho gaya" : "The End"}</h1>
            <motion.div initial={{ y: -90, opacity: 0, rotate: 5 }} animate={{ y: 0, opacity: 1, rotate: -1 }} transition={{ type: "spring", stiffness: 130, damping: 15 }}><TicketCard card={card} /></motion.div>
          </div>
          <div className="text-ink lg:pt-28">
            <p className="font-display text-2xl font-extrabold leading-tight">{cut ? `Beech mein ruk gaye, par ${points(card.score)} points tumhare.` : best?.points ? `Sabse bada jawab: ${best.canonical} (+${points(best.points)})` : "Aaj ka din thoda phika tha. Kal phir aana!"}</p>
            <p className="mt-2 font-medium">
              Aaj ka number: {points(card.place)} / {points(card.players)}.{" "}
              {card.percentile === null && `Percentile ${points(card.percentile_min_players)} khiladiyon ke baad dikhega.`}
            </p>
            <div className="mt-4 grid gap-3">
              <Btn big onClick={share} disabled={!!working}><Share2 strokeWidth={3} />{working === "share" ? "Ruko zara…" : "Dosto ko dikhao"}</Btn>
              <div className="grid grid-cols-2 gap-3">
                <Btn tone="pink" className="min-h-16 text-base leading-tight" onClick={() => save("story")} disabled={!!working}><Download size={20} strokeWidth={3} />{working === "story" ? "Chhap raha…" : "Instagram Story"}</Btn>
                <Btn tone="yellow" className="min-h-16 text-base leading-tight" onClick={() => save("whatsapp")} disabled={!!working}><Download size={20} strokeWidth={3} />{working === "whatsapp" ? "Chhap raha…" : "WhatsApp ticket"}</Btn>
              </div>
              <Btn tone="paper" onClick={() => act("copy", async () => { await navigator.clipboard.writeText(shareText(card, link)); return "Score copy ho gaya."; })} disabled={!!working}><Copy size={18} strokeWidth={3} />Score copy karo</Btn>
            </div>
            <p role="status" className="mt-2 min-h-6 text-sm font-bold">{note ?? "Ticket par koi jawab nahi hai. Befikar share karo."}</p>
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border-[3px] border-ink bg-ink px-4 py-3 text-cream">
              <span className="font-bold">Agla show</span><Countdown until={data.next_at} serverNow={data.server_now} className="font-display text-3xl font-extrabold text-yellow" />
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-5xl gap-10 px-4 py-10">
        {data.earned.length > 0 && (
          <section>
            <h2 className="text-4xl">Naye tamge</h2>
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {data.earned.map((a, i) => (
                <motion.li key={a.slug} initial={{ scale: 0, rotate: -60 }} whileInView={{ scale: 1, rotate: i % 2 ? 3 : -3 }} viewport={{ once: true }} transition={{ delay: i * 0.1, type: "spring" }}
                  className="flex flex-col items-start gap-1.5 rounded-2xl border-[3px] border-line bg-paper p-3 sm:flex-row sm:items-center sm:gap-3"><Icon name={a.icon} size={54} /><span><b className="font-display text-lg">{a.name}</b><span className="block text-sm text-soft">{a.description}</span></span></motion.li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h2 className="text-4xl">Sawaal dar sawaal</h2>
          <p className="mt-1 text-sm text-soft">Yeh sirf tumhe dikhta hai.</p>
          <ol className="mt-4 divide-y-[3px] divide-line border-y-[3px] border-line">
            {data.rounds.map((r) => {
              const look = LOOKS[outcomeOf(r)];
              return (
                <li key={r.position} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 py-3">
                  <span className="grid size-13 place-items-center rounded-xl border-[3px] border-ink" style={{ background: look.color }}><Icon name={look.icon} size={36} label={look.name} /></span>
                  <div className="min-w-0"><p className="text-sm text-soft">{{ hinglish: r.prompt_hinglish, en: r.prompt_en, hi: r.prompt_hi }[me?.language ?? "hinglish"]}</p><p className="font-display text-xl font-extrabold leading-tight">{r.canonical ?? (r.answer || "Jawab nahi diya")}</p></div>
                  <p className="text-right font-display text-xl font-extrabold tabular-nums">{r.points ? `+${points(r.points)}` : "0"}{r.multiplier > 1 && <span className="block text-xs">Double</span>}</p>
                </li>
              );
            })}
          </ol>
        </section>
        <div className="flex flex-wrap gap-3"><LinkBtn href="/leaderboard" tone="yellow">Aaj ke sitare</LinkBtn><LinkBtn href="/" tone="paper">Ghar chalo</LinkBtn></div>
      </div>
    </div>
  );
}
