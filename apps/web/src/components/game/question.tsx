"use client";
import { useEnglish, lifelineHelp } from "@/lib/language";
import { api } from "@/lib/api";
import { LIFELINE_ICON } from "@/lib/art";
import { BRAND } from "@/lib/brand";
import { buzz, sound } from "@/lib/sound";
import type { Game, Language, Lifeline, LifelineSlug } from "@/lib/types";
import { useTimer } from "@/lib/use-timer";
import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { Languages, LockKeyhole, PhoneOff, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { Icon } from "../art";
import { Btn, Sheet } from "../ui";
import { Dial, Poll } from "./parts";

const ORDER: Language[] = ["hinglish", "en", "hi"];
const NAMES: Record<Language, string> = { hinglish: "Hinglish", en: "English", hi: "हिंदी" };

function Call({ game, token, onHangUp }: { game: Game; token: string; onHangUp: () => void }) {
  const en = useEnglish();
  const { data: replies = [] } = useSWR<{ id: number; name: string; text: string }[]>(`/sessions/${game.id}/call`, (p: string) => api<{ id: number; name: string; text: string }[]>(p), { refreshInterval: 1500 });
  const [copied, setCopied] = useState(false);
  const count = replies.length;
  useEffect(() => { if (count) { sound.lifeline(); buzz(60); } }, [count]);
  const share = async () => {
    const url = `${location.origin}/dost/${token}`, text = `Jaldi! ${BRAND.plain} mein atak gaya hoon. Ek hatke jawab batao:`;
    try {
      if (navigator.share) await navigator.share({ text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); setCopied(true); }
    } catch { /* closing the share sheet is not an error */ }
  };
  return (
    <div className="rounded-2xl border-[3px] border-ink bg-pink p-3 text-ink">
      <div className="flex items-center gap-2"><span className="bob"><Icon name="phone" size={40} /></span><p className="flex-1 font-display text-lg font-extrabold leading-tight">{en ? "Connected. Your timer is paused." : "Line khuli hai. Tumhari ghadi ruki hui hai."}</p></div>
      {count === 0
        ? <p className="mt-1 text-sm font-medium">{en ? "Send your friend the link. Their answer will appear here." : "Dost ko link bhejo. Uska jawab yahin dikhega."}</p>
        : <ul className="mt-2 grid gap-1.5" aria-live="polite">{replies.map((r) => <li key={r.id} className="rounded-lg border-2 border-ink bg-cream px-2.5 py-1 text-sm"><b>{r.name}:</b> {r.text}</li>)}</ul>}
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <Btn tone="yellow" className="text-base" onClick={share}><Share2 size={18} strokeWidth={2.8} />{copied ? (en ? "Copied" : "Copy ho gaya") : (en ? "Send link" : "Link bhejo")}</Btn>
        <Btn tone="paper" className="text-base" onClick={onHangUp}><PhoneOff size={18} strokeWidth={2.8} />{en ? "Hang up" : "Phone rakho"}</Btn>
      </div>
    </div>
  );
}

export function QuestionPanel({ game, language, onLanguage, locking, onSubmit, onLifeline, onHangUp, lifelines, trouble }: {
  game: Game; language: Language; onLanguage: (l: Language) => void; locking: boolean; trouble: string | null;
  onSubmit: (text: string, timedOut?: boolean) => void; onLifeline: (slug: LifelineSlug) => void; onHangUp: () => void; lifelines: Lifeline[];
}) {
  const live = game.live!;
  const [text, setText] = useState("");
  const [asking, setAsking] = useState<LifelineSlug | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const { left, lead } = useTimer(locking ? null : live, game.server_now, () => onSubmit(text, true));
  const started = lead === 0;
  const now = Date.parse(live.deadline_at) - (left ?? 0);
  const calling = Boolean(live.effects.dost && live.call_ends_at && started && left !== null && now < Date.parse(live.call_ends_at));
  const callLeft = calling ? Date.parse(live.call_ends_at!) - now : 0;
  const secs = left === null ? 99 : Math.ceil((left - callLeft) / 1000);

  useEffect(() => { if (started && !locking && !calling && matchMedia("(pointer: fine)").matches) input.current?.focus(); }, [started, locking, calling, live.attempt]);
  useEffect(() => { if (started && !locking && !calling && secs > 0 && secs <= 10) { sound.tick(true); if (secs <= 5) buzz(15); } }, [secs, started, locking, calling]);

  const en = language === "en";
  const prompt = { hinglish: live.prompt_hinglish, en: live.prompt_en, hi: live.prompt_hi }[language];
  const owned = game.lifelines.map((l) => ({ ...l, ...lifelines.find((x) => x.slug === l.slug)! }));
  const ask = owned.find((l) => l.slug === asking);
  const send = () => { if (text.trim() && !locking) { input.current?.blur(); onSubmit(text); } };

  return (
    <motion.section initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={{ type: "spring", stiffness: 220, damping: 24 }}
      className="absolute inset-x-0 bottom-0 z-20 mx-auto flex max-h-[74dvh] max-w-2xl flex-col px-4 pb-[max(0.9rem,env(safe-area-inset-bottom))] lg:bottom-6">
      <div className="no-bar min-h-0 overflow-y-auto pt-1">
        <AnimatePresence mode="wait">
          <motion.div key={`${live.position}-${live.attempt}`} initial={{ rotateX: 80, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} exit={{ x: -400, rotate: -18, opacity: 0 }} transition={{ type: "spring", stiffness: 180, damping: 19 }}
            className="relative rounded-[1.6rem] border-[3px] border-ink bg-cream p-4 pt-3.5 text-ink shadow-[6px_6px_0_#0d0616]" style={{ transformOrigin: "top" }}>
            <div className="mb-2 flex items-center gap-3">
              {left !== null ? <Dial left={left - callLeft} total={Math.max(game.seconds * 1000, left - callLeft)} lead={lead} held={calling} /> : <div className="grid size-[5.5rem] place-items-center rounded-full bg-ink text-yellow"><LockKeyhole size={36} strokeWidth={2.6} /></div>}
              <div className="min-w-0 flex-1">
                <p className="inline-block -rotate-1 rounded border-2 border-ink bg-lavender px-2 py-0.5 text-sm font-bold">{live.category_name}</p>
                <p className="mt-1 text-sm font-bold text-ink/70">{en ? "Question" : "Sawaal"} {live.position} / {game.total_questions}</p>
                {live.doubled && <p className="mt-0.5 inline-flex items-center gap-1 text-sm font-bold text-[#a83a10]"><Icon name="double" size={18} />{en ? "Double points active" : "Double chalu hai"}</p>}
              </div>
              <button type="button" onClick={() => { sound.tap(); onLanguage(ORDER[(ORDER.indexOf(language) + 1) % 3]); }} aria-label={en ? "Change language. Currently English" : `Bhasha badlo. Abhi ${NAMES[language]}`}
                className="press press-sm flex min-h-11 items-center gap-1 self-start rounded-lg border-[3px] border-ink bg-yellow px-2 text-xs font-bold"><Languages size={16} strokeWidth={2.6} />{NAMES[language]}</button>
            </div>
            <h1 lang={language === "hi" ? "hi" : language === "en" ? "en-IN" : "hi-Latn"} className={clsx("font-extrabold leading-[1.08]", prompt.length > 90 ? "text-[1.3rem]" : "text-[1.55rem] sm:text-3xl", language === "hi" && "leading-[1.35]")}>{prompt}</h1>
            {!started && <p className="mt-2 text-sm font-bold text-[#a3265a]">{en ? "Read now. The timer starts soon." : "Padh lo, ghadi chalne wali hai"}</p>}
          </motion.div>
        </AnimatePresence>
        <div className="mt-3 grid gap-2.5">
          {live.effects.janta && !calling && <Poll {...live.effects.janta} />}
          {live.effects.ishara && <p className="flex items-center gap-2 rounded-xl border-[3px] border-ink bg-lavender p-2.5 text-sm font-bold text-ink"><Icon name="finger" size={34} />{live.effects.ishara.hint}</p>}
          {calling && <Call game={game} token={live.effects.dost!.token} onHangUp={onHangUp} />}
        </div>
      </div>
      {trouble && <p role="alert" className="mt-2 rounded-lg border-[3px] border-ink bg-rani-deep px-3 py-1.5 text-sm font-bold text-cream">{trouble}</p>}
      <div className="mt-3 flex justify-center gap-3" role="group" aria-label="Lifelines">
        {owned.map((l) => (
          <button key={l.slug} type="button" disabled={l.used || locking || !started} onClick={() => { sound.tap(); setAsking(l.slug); }} aria-label={`${l.name}${l.used ? ", use ho chuki" : ""}`}
            className="group flex w-[5.6rem] flex-col items-center gap-1 text-cream disabled:opacity-100">
            <span className={clsx("press press-sm relative grid size-[3.6rem] place-items-center rounded-full border-[3px] border-ink", l.used ? "bg-[#3a2a4d] shadow-none!" : "bg-yellow")}>
              <Icon name={LIFELINE_ICON[l.slug]} size={36} className={l.used ? "opacity-30 grayscale" : ""} />
              {l.used && <i aria-hidden className="absolute inset-x-1 top-1/2 h-1.5 -rotate-45 rounded border border-ink bg-rani" />}
            </span>
            <span className={clsx("text-center text-[0.7rem] font-bold leading-tight", l.used && "text-cream/50 line-through")}>{l.name}</span>
          </button>
        ))}
      </div>
      <form className="mt-3 flex items-stretch gap-2.5" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <label className="sr-only" htmlFor="answer">{en ? "Your answer" : "Tumhara jawab"}</label>
        <input ref={input} id="answer" value={text} onChange={(e) => setText(e.target.value)} disabled={locking || calling} maxLength={80} autoComplete="off" autoCapitalize="words" autoCorrect="off" spellCheck={false} enterKeyHint="send"
          placeholder={calling ? (en ? "Hang up first" : "Pehle phone rakho") : (en ? "Type a rare answer" : "Kuch hatke likho")} className="min-h-15 w-full min-w-0 flex-1 rounded-xl border-[3px] border-ink bg-cream px-4 text-xl font-bold text-ink shadow-[inset_3px_3px_0_rgb(33_23_43/0.18)] placeholder:text-ink/45 disabled:bg-[#d8cdb6]" />
        <Btn big type="submit" disabled={!text.trim() || locking || calling} className="px-5"><LockKeyhole size={22} strokeWidth={3} />Lock</Btn>
      </form>
      <Sheet open={Boolean(ask) && !locking} onClose={() => setAsking(null)} title={ask?.name ?? ""}>
        {ask && <>
          <div className="flex items-center gap-4"><Icon name={LIFELINE_ICON[ask.slug]} size={72} /><p className="font-medium">{en ? lifelineHelp[ask.slug] : ask.description}</p></div>
          <Btn big tone="yellow" className="mt-5 w-full" onClick={() => { setAsking(null); onLifeline(ask.slug); }}>{en ? "Use lifeline" : "Haan, use karo"}</Btn>
        </>}
      </Sheet>
    </motion.section>
  );
}
