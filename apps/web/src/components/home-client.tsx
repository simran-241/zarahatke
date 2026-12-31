"use client";
import { useEnglish } from "@/lib/language";
import { useApi, useMe } from "@/lib/api";
import { BRAND, TAGLINE } from "@/lib/brand";
import { points, showNo } from "@/lib/format";
import { sound } from "@/lib/sound";
import type { HomeData } from "@/lib/types";
import clsx from "clsx";
import { motion } from "framer-motion";
import { ArrowRight, Play } from "lucide-react";
import Link from "next/link";
import { Icon, Wordmark } from "./art";
import { HeroScene } from "./scenes";
import { LeaderRows, Podium } from "./leaders";
import { ModeWall } from "./modes";
import { RarityDemo } from "./rarity-demo";
import { Bubble, Bulbs, Countdown, LinkBtn } from "./ui";

function DailyTicket({ data, failed, welcome }: { data?: HomeData; failed: boolean; welcome: boolean }) {
  const en = useEnglish();
  const s = data?.session;
  const done = s && s.status !== "active";
  const href = done ? `/results/${s.id}` : welcome ? "/welcome?next=/play" : "/play";
  const cta = done ? (en ? "See results" : "Result dekho") : s ? (en ? "Resume" : "Wapas khelo") : (en ? "Play" : "Khelo");
  return (
    <motion.div initial={{ y: 70, rotate: 4, opacity: 0 }} animate={{ y: 0, rotate: -1, opacity: 1 }} transition={{ delay: 0.15, type: "spring", stiffness: 160, damping: 16 }} className="drop-shadow-[6px_7px_0_#21172b]">
      <Link href={href} onClick={() => sound.curtain()} className="ticket group flex w-full items-stretch bg-ink p-[3px] text-ink transition-transform duration-150 hover:-translate-y-1 active:translate-y-1" aria-label={`Aaj Ka Hatke, show number ${data?.number ?? ""}. ${cta}`}>
        <span className="ticket flex w-full items-stretch bg-yellow">
          <span className="min-w-0 flex-1 py-4 pl-7 pr-3">
            <span className="block text-sm font-bold">{failed ? (en ? "Show unavailable" : "Show number nahi mila") : `Show no. ${data ? showNo(data.number) : "···"}`}</span>
            <span className="poster block text-[clamp(2.5rem,11.5vw,4rem)]">Aaj ka hatke</span>
            <span className="mt-1 block text-sm font-bold">{done ? en ? `You scored ${points(s.score)} points` : `Tumne banaye ${points(s.score)} points` : s ? en ? `${s.answered} answered, ${points(s.score)} points` : `${s.answered} sawaal ho gaye, ${points(s.score)} points` : (en ? "10 questions. 30 seconds each. One try." : "10 sawaal. 30 second. Ek mauka.")}</span>
          </span>
          <span className="flex w-[7.2rem] shrink-0 flex-col items-center justify-center gap-1 border-l-[3px] border-dashed border-ink bg-lime pr-4 pl-1 sm:w-36">
            <span className="grid size-14 place-items-center rounded-full border-[3px] border-ink bg-rani text-cream transition-transform group-hover:scale-110 group-hover:rotate-12">{done ? <ArrowRight size={28} strokeWidth={3.4} /> : <Play size={28} fill="currentColor" className="ml-1" />}</span>
            <span className="text-center font-display text-lg font-extrabold leading-none">{cta}</span>
          </span>
        </span>
      </Link>
    </motion.div>
  );
}

export function HomeClient() {
  const en = useEnglish();
  const { data, error, mutate } = useApi<HomeData>("/home");
  const { data: me } = useMe();
  const streak = data?.streak.current ?? 0;
  return (
    <>
      {/* The room goes full screen from inside this section, so no parent of it may clip or transform. */}
      <section className="relative h-[calc(100dvh-8rem-env(safe-area-inset-bottom))] min-h-[35rem] border-b-[3px] border-line bg-lavender md:h-[calc(100dvh-7.2rem)]">
        <div aria-hidden className="rays absolute inset-0" style={{ ["--ray-a" as string]: "#bba0ff", ["--ray-b" as string]: "#af91f7", ["--ray-at" as string]: "50% 58%" }} />
        <div className="absolute inset-x-0 bottom-[8.2rem] top-[clamp(8rem,38vw,11rem)] md:bottom-4 md:left-[46%] md:top-4"><HeroScene /></div>
        <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-6xl flex-col px-4 pb-5 pt-4 md:justify-center [&_a]:pointer-events-auto">
          <h1 className="text-center md:text-left"><Wordmark className="text-[clamp(6rem,35vw,10rem)] md:text-[clamp(8rem,15.5vw,13.5rem)]" /></h1>
          <Bubble tail="none" className="mt-7 hidden w-fit -rotate-1 font-display text-2xl font-extrabold leading-tight md:block">{BRAND.tagline[0]}<br />{BRAND.tagline[1]}</Bubble>
          <div className="mt-2 w-[8.6rem] -rotate-3 md:hidden"><Bubble tail="right" className="px-3 py-2 font-display text-[0.95rem] font-extrabold leading-tight">{TAGLINE}</Bubble></div>
          <div className="mt-auto w-full max-w-lg md:mt-8"><DailyTicket data={data} failed={Boolean(error)} welcome={!me?.onboarded} /></div>
        </div>
      </section>

      <div aria-hidden className="overflow-hidden border-b-[3px] border-line bg-ink py-2.5 text-yellow">
        <div className="marquee flex font-display text-lg font-extrabold">
          {[0, 1].map((k) => <span key={k} className="flex">{[(en ? "Common answers score less" : "Jo sab bolein, woh aam"), (en ? "Rare answers score more" : "Jo tum bolo, woh hatke"), (en ? "New show at midnight" : "Roz raat 12 baje naya show"), "Horn OK please"].map((t) => <span key={t} className="flex items-center whitespace-nowrap px-5">{t}<Icon name="bolt" size={20} className="ml-10" /></span>)}</span>)}
        </div>
      </div>

      <section className="mx-auto grid max-w-6xl gap-5 px-5 py-10 md:grid-cols-[1fr_1.2fr]">
        <div className="relative border-[3px] border-line bg-ink px-5 pb-5 pt-4 text-cream shadow-hard">
          <Bulbs count={11} className="-mt-6 mb-2" />
          <h2 className="font-display text-xl font-extrabold">{en ? "Next show" : "Agla show"}</h2>
          {error ? <p className="mt-2">{error.message} <button type="button" className="font-bold underline" onClick={() => mutate()}>{en ? "Try again" : "Phir se try karo"}</button></p>
            : data ? <Countdown until={data.next_at} serverNow={data.server_now} className="poster block text-[clamp(3.6rem,17vw,5.5rem)] text-yellow" /> : <p className="poster text-[clamp(3.6rem,17vw,5.5rem)] text-yellow/30">--:--:--</p>}
          <p className="mt-1 text-sm text-cream/80">{data?.players_today ? en ? `Players today: ${points(data.players_today)}` : `Aaj ${points(data.players_today)} khiladi aaye` : (en ? "No players yet. Be the first!" : "Aaj abhi tak koi nahi aaya. Pehle tum?")}</p>
        </div>
        <div className="border-[3px] border-line bg-paper px-5 py-4 shadow-hard">
          <div className="flex items-baseline justify-between"><h2 className="font-display text-xl font-extrabold">{en ? "Daily streak" : "Streak ke diye"}</h2><p className="text-sm font-bold text-soft">{en ? "Longest:" : "Sabse lambi:"} {data?.streak.longest ?? 0}</p></div>
          <ol className="mt-3 flex justify-between gap-1" aria-label={`${streak} din ki streak`}>
            {Array.from({ length: 7 }, (_, i) => { const lit = i < (streak && ((streak - 1) % 7) + 1); return <li key={i} className={clsx("text-center", !lit && "opacity-30 grayscale")}><Icon name="diya" size={42} className={lit ? "bob" : ""} /><span className="text-xs font-bold">{Math.floor(Math.max(0, streak - 1) / 7) * 7 + i + 1}</span></li>; })}
          </ol>
          <p className="mt-2 font-bold">{streak && en ? `Streak: ${streak} days` : streak ? data?.streak.played_today ? `${streak} din se jal raha hai. Kal phir aana!` : `${streak} din ki streak. Aaj khelo, warna bujh jayegi!` : (en ? "Start your streak today." : "Pehla diya aaj jalao.")}</p>
        </div>
      </section>

      <section className="border-y-[3px] border-line bg-pink text-ink">
        <div className="mx-auto grid max-w-6xl items-center gap-6 px-5 py-12 md:grid-cols-2">
          <div><h2 className="poster text-[clamp(3.4rem,14vw,6rem)]">{en ? "Think beyond the obvious" : "Aam bologe, toh aam milega"}</h2><p className="mt-3 max-w-md font-medium">{en ? "Every question has many correct answers. The fewer people who think of yours, the more you score." : "Har sawaal ke bahut saare sahi jawab hain. Jitne kam log tumhara jawab sochenge, utne zyada points."}</p><LinkBtn href="/how-to-play" tone="paper" className="mt-5">{en ? "Full rules" : "Poore niyam"}</LinkBtn></div>
          <RarityDemo />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12">
        <h2 className="poster text-[clamp(3.4rem,14vw,6rem)]">{en ? "Coming soon" : "Agle attractions"}</h2>
        <div className="mt-6"><ModeWall row skipDaily /></div>
      </section>

      <section className="border-t-[3px] border-line bg-lavender text-ink">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-2 md:items-end">
          <div><h2 className="poster text-[clamp(3.4rem,14vw,6rem)]">{en ? "Today\u2019s stars" : "Aaj ke sitare"}</h2>
            {data && data.leaders.length > 3 && <div className="mt-5 border-[3px] border-ink bg-cream"><LeaderRows rows={data.leaders.slice(3)} /></div>}
            <LinkBtn href="/leaderboard" tone="yellow" className="mt-5">{en ? "Leaderboard" : "Poora board"}</LinkBtn></div>
          <div className="[--line:#21172b] [--soft:#4a3b58]"><Podium rows={data?.leaders ?? []} /></div>
        </div>
      </section>
      <footer className="border-t-[3px] border-line bg-yellow text-ink">
        <div aria-hidden className="h-4 border-b-[3px] border-ink [background:repeating-linear-gradient(135deg,#e23d74_0_14px,#fff5dc_14px_28px)]" />
        <div className="mx-auto max-w-6xl px-5 py-8 text-center">
          <p className="poster text-[clamp(2.6rem,11vw,4.5rem)]">{en ? "See you next time" : "Phir milenge, chalte chalte"}</p>
          <nav aria-label="Aur pages" className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2 font-bold underline decoration-2 underline-offset-4">
            <Link href="/how-to-play">{en ? "How to play" : "Kaise khelein"}</Link><Link href="/achievements">{en ? "Medals" : "Tamge"}</Link><Link href="/stats">{en ? "Stats" : "Hisaab kitaab"}</Link><Link href="/settings">Settings</Link>
          </nav>
          <p className="mt-4 text-sm font-medium">{en ? "Points, ranks and medals only. No real money." : "Sirf points, padvi aur tamge. Koi asli paisa nahi."}</p>
        </div>
      </footer>
    </>
  );
}
