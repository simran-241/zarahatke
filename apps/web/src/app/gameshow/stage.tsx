"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Crown, ListOrdered, Star } from "lucide-react";
import { motion } from "framer-motion";
import { api, ensurePlayer, useApi, useMe } from "@/lib/api";
import { points } from "@/lib/format";
import { sound } from "@/lib/sound";
import { useStill } from "@/lib/settings";
import { LOOKS, outcomeOf } from "@/lib/tiers";
import type { Game, GameConfig, Language, Me, Tier } from "@/lib/types";
import { DabbaJi, Icon } from "@/components/art";
import { Confetti } from "@/components/confetti";
import { ShowScene } from "@/components/scenes";
import { SoundToggle } from "@/components/shell";
import { Btn, Bulbs, Loading, Sheet, Trouble } from "@/components/ui";
import { QuestionPanel } from "@/components/game/question";
import { RevealSheet } from "@/components/game/reveal";


type Goal = { target: Tier; requested: Tier };
type Climb = Omit<Game, "answered" | "live" | "reveal"> & {
  level: number;
  targets: Tier[];
  answered: (Game["answered"][number] & Goal & { advanced: boolean })[];
  live: (NonNullable<Game["live"]> & Goal) | null;
  reveal: (NonNullable<Game["reveal"]> & Goal & { advanced: boolean }) | null;
};
const preview: Tier[] = ["aam","aam","khaas","khaas","hatke","hatke","hatke","zabardast","zabardast","anmol"];
type Show = { game: Climb | null; best_level: number; completed: number; best: number };
type Phase = "lobby" | "play" | "milestone" | "ticket";
type Copy = (english: string, hindi: string, hinglish: string) => string;

function Staircase({ game, t }: { game?: Climb | null; t: Copy }) {
  return <div className="mx-auto w-full max-w-sm p-4 text-cream">
    <div className="mb-4 flex items-center justify-between gap-2">
      <h2 className="poster text-3xl text-yellow">{t("The climb","मंज़िल","Manzil")}</h2>
      <b>{game?.rank.name ?? "Kaun Hai Hatke"}</b>
    </div>
    <ol reversed className="space-y-1.5">
      {Array.from({ length: 10 }, (_, i) => {
        const n = 10 - i;
        const result = game?.answered.filter(a => a.advanced)[n - 1];
        const look = result && LOOKS[outcomeOf(result)];
        const current = game?.status === "active" && game.level + 1 === n;
        const special = [3, 7, 10].includes(n);
        return <li key={n} aria-current={current ? "step" : undefined}
          className="flex h-10 items-center gap-2 rounded-lg border-2 border-ink px-2 font-bold shadow-[0_3px_0_#170e22] aria-[current]:ring-2 aria-[current]:ring-cream"
          style={{ marginLeft: i * 4, background: look?.color ?? (current ? "#d4f66b" : special ? "#ffcf48" : "#493563"), color: look?.text ?? (special || current ? "#21172b" : "#fff5dc") }}>
          <span className="w-6 font-display text-xl">{n}</span>
          {special && <Star size={16} fill="currentColor" aria-hidden/>}
          <span className="flex-1 truncate text-sm">{look ? look.name : LOOKS[current && game.live ? game.live.target : (game?.targets ?? preview)[n-1]].name + " +" }</span>
          {result && <b>+{points(result.points)}</b>}
        </li>;
      })}
    </ol>
  </div>;
}

export default function Stage() {
  const { data: me, mutate, isLoading, error: meError } = useMe();
  const { data: config, error: configError } = useApi<GameConfig>("/config");
  const [show, setShow] = useState<Show>();
  const [phase, setPhase] = useState<Phase>("lobby");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [ladder, setLadder] = useState(false);
  const [ready, setReady] = useState("");
  const [locking, setLocking] = useState(false);
  const sending = useRef(false);
  const still = useStill();
  const game = show?.game;
  const live = game?.live;
  const reveal = game?.reveal;
  const language = me?.language ?? "hinglish";
  const t: Copy = (en, hi, mixed) => language === "en" ? en : language === "hi" ? hi : mixed;
  const gold = game?.level === 10;
  const goal = live ?? reveal;
  const rules = t("Meet or beat the target to climb one step. Other correct answers still score. Reach 10 in 10 for gold.",
    "लक्ष्य जितना दुर्लभ या उससे बेहतर जवाब दें। बाकी सही जवाबों पर भी अंक मिलेंगे। 10 में 10 पड़ाव पर सोना।",
    "Target jitna rare ya usse upar toh ek kadam aage. Baaki sahi jawab par bhi points. 10 mein 10 par gold.");
  const active = game?.status === "active";
  const inPlay = phase === "play";
  const finale = phase === "ticket";
  const milestone = phase === "milestone";

  useEffect(() => {
    if (isLoading || sending.current) return;
    if (!me) { setShow({ game: null, best: 0, best_level: 0, completed: 0 }); return; }
    let cancelled = false;
    api<Show>("/gameshow").then(data => {
      if (cancelled) return;
      setShow(data);
      if (data.game?.status === "completed") setPhase("ticket");
    }).catch(e => { if (!cancelled) setProblem(e.message); });
    return () => { cancelled = true; };
  }, [me?.id, isLoading]);

  useEffect(() => {
    if (inPlay && live) sound.startDrone();
    return () => sound.stopDrone();
  }, [inPlay, live?.position]);

  // The two-second reading period belongs to the server, including after resume.
  useEffect(() => {
    if (!live || !game || !inPlay) return;
    const delay = Math.max(0, Date.parse(live.starts_at) - Date.parse(game.server_now));
    const id = window.setTimeout(() => setReady(live.starts_at), delay);
    return () => window.clearTimeout(id);
  }, [live?.starts_at, game?.server_now, inPlay]);

  async function changeLanguage(language: Language) {
    try {
      await mutate(await api<Me>("/me", { method: "PATCH", body: { preferences: { language } } }), false);
    } catch (e) { setProblem((e as Error).message); }
  }

  async function send(action: string, text = "") {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setProblem("");
    try {
      if (action === "start" && !me) await mutate(await ensurePlayer(), false);
      if (action === "submit") { setLocking(true); sound.lock(); }
      const data = action === "start"
        ? await api<Show>("/gameshow/start", { method: "POST" })
        : await api<Show>(`/gameshow/${game!.id}`, { body: { action, text, position: live?.position ?? reveal!.position } });
      setShow(data);
      setPhase("play");
      setLadder(false);
      if (data.game?.reveal) sound.reveal(outcomeOf(data.game.reveal));
      else if (action === "start" || action === "next") sound.question();
      else sound.lifeline();
    } catch (e) { setProblem((e as Error).message); }
    finally { setBusy(false); setLocking(false); sending.current = false; }
  }

  function advance() {
    if (reveal?.last || reveal?.checkpoint) {
      if (reveal.checkpoint || gold) sound.checkpoint();
      setPhase(reveal.last ? "ticket" : "milestone");
    } else void send("next");
  }

  if (configError || meError || (!show && problem)) return <Trouble message={problem || configError?.message || meError?.message} retry={() => location.reload()} />;
  if (!config || !show) return <Loading label="Kaun Hai Hatke" />;

  return <div className="hall fixed inset-0 isolate overflow-hidden bg-stage-deep text-cream">
    <div className="absolute inset-0 lg:right-80">
      {inPlay ? <ShowScene state={{ mood: locking ? "think" : reveal?.tier ? "wow" : "happy", curtain: "open", tense: locking, frame: { y: 0.21, size: 0.22 } }} /> :
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_20%,#744193,#331d51_55%,#1c102f)]">
          <div className="absolute inset-0 opacity-60" style={{ background: "conic-gradient(from 164deg at 16% 0%, transparent, #ffcf4844 17deg, transparent 35deg), conic-gradient(from 163deg at 84% 0%, transparent, #ffcf4844 24deg, transparent 52deg)" }} />
          <div className="halftone absolute inset-0 opacity-30" />
        </div>}
      <header className="absolute inset-x-0 top-0 z-30 mx-auto max-w-3xl px-3 pt-[max(.5rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-2">
          <Link href="/khel" aria-label={t("Back to games","वापस","Khel chuno")} className="box grid size-11 place-items-center rounded-full bg-cream text-ink"><ArrowLeft /></Link>
          <b className="mr-auto truncate font-display text-xl text-yellow">{inPlay && game ? `${points(game.score)} pts` : "Kaun Hai Hatke"}</b>
          {inPlay && game && <span className="inline-flex max-w-[38%] items-center gap-1 rounded-full border-2 border-ink bg-yellow px-2 py-1 text-xs font-bold text-ink"><Crown size={15} /><span className="truncate">{t("Step","पड़ाव","Padaav")} {game.level}/10</span></span>}
          <button aria-label={t("Show ladder","सीढ़ी","Seedhi")} onClick={() => setLadder(true)} className="box grid size-11 place-items-center rounded-full bg-yellow text-ink lg:hidden"><ListOrdered /></button>
          <SoundToggle />
        </div>
        {inPlay && goal && <div role="status" className="mx-auto mt-1 w-fit max-w-full rounded-xl border-2 border-ink bg-ink px-3 py-1 text-center text-sm font-bold text-cream">
          <span className="text-yellow">{t("Target","लक्ष्य","Target")} · {LOOKS[goal.target].name}+</span>
          {goal.target !== goal.requested && <span> · {t("Rarest available","सबसे दुर्लभ उपलब्ध","Sabse rare yahi hai")}</span>}
          {reveal && <span> · {reveal.advanced ? reveal.tier === "lakhon" ? t("Lakhon! +1 step","लाखों में एक! +1","Lakhon! +1") : t("+1 step","+1 पड़ाव","+1 kadam") :
            reveal.verdict === "pending" ? t("Review pending","जाँच बाकी","Jaanch baaki") : reveal.tier ? t("Points only · Step held","केवल अंक · यहीं रहें","Points mile · Yahin raho") : t("Step held","पड़ाव बरकरार","Yahin raho")}</span>}
        </div>}
      </header>

      {!inPlay && <main className="absolute inset-0 flex overflow-y-auto px-5 pb-8 pt-20">
        <motion.div key={phase} initial={still ? false : { opacity: 0, y: 24, rotate: -3 }} animate={{ opacity: 1, y: 0, rotate: 0 }} className="m-auto w-full max-w-md text-center">
          <DabbaJi mood={finale ? "love" : milestone ? "wow" : "happy"} className="relative z-10 mx-auto -mb-5 h-[clamp(7rem,21dvh,14rem)] -rotate-6" />
          <div className={`box relative -rotate-1 overflow-hidden rounded-3xl px-5 py-4 text-ink ${finale && !gold ? "bg-lavender" : "bg-yellow"}`}>
            <Bulbs count={12} />
            <div className="mt-4 flex items-center justify-center gap-2 text-sm font-extrabold uppercase tracking-widest">
              <Crown size={20} fill="currentColor" />{finale && !gold ? t("Show results","नतीजे","Nateeja") : finale ? t("Gold ticket","सुनहरा टिकट","Sunehra ticket") : milestone ? t("Checkpoint","पड़ाव","Padaav") : t("Solo show","एकल खेल","Solo show")}
            </div>
            <h1 className="poster my-3 text-[clamp(3.4rem,12vw,5.7rem)]">{finale || milestone ? points(game!.score) : "Kaun Hai Hatke"}</h1>
            {finale || milestone ? <>
              <p className="font-display text-2xl font-black">{game!.rank.name} · {t("Step","पड़ाव","Padaav")} {game!.level}/10</p>
              <p className="mt-2 text-sm">{rules}</p>
              {game!.answered.some(a => a.verdict === "pending") && <p className="font-bold">{t("Pending answers count only after approval. Refresh to check.","मंज़ूरी के बाद ही अंक जुड़ेंगे। रिफ़्रेश करें।","Manzoori ke baad hi points. Refresh karo.")}</p>}
              <p className="mt-1 font-bold">{game!.answered.filter(a => a.verdict === "valid").length}/{game!.answered.length} {t("correct","सही","sahi")}</p>
              <div className="mt-4 flex justify-center gap-1" aria-label={t("Answer rarity","जवाबों की दुर्लभता","Jawab ki rarity")}>
                {game!.answered.map(a => <Icon key={a.position} name={LOOKS[outcomeOf(a)].icon} size={24} label={LOOKS[outcomeOf(a)].name} />)}
              </div>
            </> : <>
              <p className="font-display text-xl font-extrabold">{t("10 questions · 30 seconds each","10 सवाल · हर सवाल के लिए 30 सेकंड","10 sawaal · har ek ke liye 30 second")}</p>
              <p className="mt-2 font-medium">{rules}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm font-bold">
                {[t("Hint","इशारा","Ishara"), "+15s", t("2× Hatke or rarer","2× हटके या ऊपर","2× Hatke ya upar")].map(label => <span className="rounded-full border-2 bg-cream px-2 py-1" key={label}>{label}</span>)}
              </div>
            </>}
            <div className="relative mt-5 flex justify-between gap-2 border-t-2 border-dashed border-ink/60 pt-3 text-sm font-bold">
              <span>{t("Shows finished","पूरे शो","Poore show")} · {show.completed}</span>
              <span>{t("Personal best","सर्वश्रेष्ठ","Best score")} · {points(show.best)} pts · {show.best_level}/10</span>
            </div>
          </div>
          <Btn big disabled={busy} className="mt-6 w-full" onClick={() => void send(milestone ? "next" : "start")}>
            {milestone ? t("Continue","आगे बढ़ें","Aage badho") : finale ? t("Play again","फिर खेलें","Phir khelo") : active ? t("Resume show","जारी रखें","Wapas khelo") : t("Start show","खेल शुरू करें","Show shuru karo")}
          </Btn>
          <p className="mt-4 text-sm">{t("Virtual points only · Your daily game stays separate.","सिर्फ़ आभासी अंक · रोज़ का खेल अलग है।","Sirf virtual points · Roz ka khel alag hai.")}</p>
        </motion.div>
      </main>}
      {inPlay && game && live && <fieldset disabled={ready !== live.starts_at}><QuestionPanel key={live.position} game={game} language={language} onLanguage={changeLanguage} locking={locking} trouble={problem || null}
        onSubmit={text => void send("submit", text)} onLifeline={slug => void send(slug)} onHangUp={() => {}} lifelines={config.lifelines} /></fieldset>}
      {inPlay && reveal && <RevealSheet key={reveal.position} reveal={reveal} busy={busy} trouble={problem || null} onNext={advance} />}
      {problem && !inPlay && <p role="alert" className="absolute inset-x-0 bottom-0 bg-pink p-2 text-center text-ink">{problem}</p>}
    </div>
    <aside className="absolute inset-y-0 right-0 hidden w-80 overflow-y-auto border-l-4 border-ink bg-stage lg:flex lg:items-center"><Staircase game={game} t={t}/></aside>
    <Sheet title="Kaun Hai Hatke" open={ladder} onClose={() => setLadder(false)} className="max-h-[90dvh] overflow-auto bg-stage!"><Staircase game={game} t={t}/></Sheet>
    {(milestone || (finale && gold)) && <Confetti key={game?.answered.length} />}
  </div>;
}
