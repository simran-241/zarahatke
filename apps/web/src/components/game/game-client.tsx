"use client";
import { useEnglish } from "@/lib/language";
import { api, ApiError, ensurePlayer, useApi } from "@/lib/api";
import type { Mood } from "@/lib/art";
import { points } from "@/lib/format";
import { buzz, sound } from "@/lib/sound";
import { useStill } from "@/lib/settings";
import { outcomeOf } from "@/lib/tiers";
import type { Game, GameConfig, HomeData, Language, LifelineSlug, Me, Outcome } from "@/lib/types";
import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { ListOrdered, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { mutate } from "swr";
import { Icon } from "../art";
import { ShowScene } from "../scenes";
import { SoundToggle } from "../shell";
import type { ShowState } from "../three/show-scene";
import { Btn, Loading, Sheet, Trouble } from "../ui";
import { FilmStrip, Ladder } from "./parts";
import { PickLifelines } from "./pick";
import { QuestionPanel } from "./question";
import { RevealSheet } from "./reveal";

type Phase = "loading" | "pick" | "ready" | "question" | "locking" | "reveal" | "milestone";
const MOOD: Record<Outcome, Mood> = {
  aam: "happy", khaas: "happy", hatke: "wow", zabardast: "wow", anmol: "love", lakhon: "love", invalid: "static", pending: "think", timeout: "off",
};
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function GameClient() {
  const en = useEnglish();
  const router = useRouter();
  const still = useStill();
  const { data: config, error: configError } = useApi<GameConfig>("/config");
  const [game, setGame] = useState<Game | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [busy, setBusy] = useState(false);
  const [fatal, setFatal] = useState<string | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [language, setLanguage] = useState<Language>("hinglish");
  const [sheet, setSheet] = useState<"ladder" | "leave" | null>(null);
  const sending = useRef(false);

  const load = useCallback(async () => {
    setFatal(null);
    setPhase("loading");
    try {
      const me = await ensurePlayer();
      void mutate("/me", me, false);
      setLanguage(me.language);
      const home = await api<HomeData>("/home");
      if (!home.session) { setPhase("pick"); return; }
      const found = await api<Game>(`/sessions/${home.session.id}`);
      if (found.status !== "active") { router.replace(`/results/${found.id}`); return; }
      setGame(found);
      setPhase(found.live ? "question" : found.reveal ? "reveal" : "ready");
    } catch (e) {
      setFatal((e as ApiError).message);
    }
  }, [router]);
  useEffect(() => { void load(); return () => sound.stopDrone(); }, [load]);

  useEffect(() => {
    if (phase === "question") sound.startDrone(); else sound.stopDrone();
  }, [phase]);

  const next = useCallback(async (from: Game) => {
    setBusy(true);
    try {
      const g = await api<Game>(`/sessions/${from.id}/next`, { method: "POST" });
      setGame(g);
      if (g.live) { sound.question(); setPhase("question"); }
      else if (g.reveal) setPhase("reveal");
      setTrouble(null);
    } catch (e) { setTrouble((e as ApiError).message); }
    setBusy(false);
  }, []);

  const start = async (lifelines: LifelineSlug[]) => {
    setBusy(true);
    try {
      const g = await api<Game>("/sessions", { body: { lifelines } });
      setGame(g);
      setPhase("ready");
      sound.curtain(); buzz(40);
      await pause(still ? 200 : 1300);
      await next(g);
    } catch (e) { setFatal((e as ApiError).message); }
    setBusy(false);
  };

  const submit = async (text: string, timedOut = false) => {
    if (!game?.live || sending.current) return;
    sending.current = true;
    const position = game.live.position;
    setTrouble(null);
    setPhase("locking");
    if (!timedOut || text.trim()) { sound.lock(); buzz(30); }
    try {
      const suspense = pause(still ? 300 : timedOut && !text.trim() ? 250 : 1900);
      const g = await retry(() => api<Game>(`/sessions/${game.id}/submit`, { body: { position, text } }));
      await suspense;
      setGame(g);
      const outcome = outcomeOf(g.reveal!);
      sound.reveal(outcome); buzz(outcome);
      setPhase("reveal");
    } catch (e) {
      setTrouble((e as ApiError).message);
      setPhase("question");
    }
    sending.current = false;
  };

  const lifeline = async (slug: LifelineSlug) => {
    if (!game) return;
    try {
      const g = await api<Game>(`/sessions/${game.id}/lifelines/${slug}`, { method: "POST" });
      if (slug === "dost") sound.ring(); else sound.lifeline();
      buzz(40);
      setGame(g);
      setTrouble(null);
    } catch (e) { setTrouble((e as ApiError).message); }
  };

  const hangUp = async () => {
    if (!game) return;
    try { setGame(await api<Game>(`/sessions/${game.id}/hang-up`, { method: "POST" })); sound.drop(); }
    catch (e) { setTrouble((e as ApiError).message); }
  };

  const leave = async () => {
    if (!game) return;
    setBusy(true);
    try { await api(`/sessions/${game.id}/leave`, { method: "POST" }); await mutate("/home"); router.replace(`/results/${game.id}`); }
    catch (e) { setTrouble((e as ApiError).message); setBusy(false); }
  };

  const onward = async () => {
    if (!game?.reveal) return;
    if (game.reveal.last) { setBusy(true); void mutate("/home"); router.push(`/results/${game.id}`); return; }
    if (game.reveal.checkpoint && phase === "reveal") { sound.checkpoint(); buzz(80); setPhase("milestone"); return; }
    await next(game);
  };

  const outcome = game?.reveal ? outcomeOf(game.reveal) : null;
  const state = useMemo<ShowState>(() => {
    if (phase === "reveal" && outcome) return { mood: MOOD[outcome], curtain: "open", talking: outcome === "aam" || outcome === "khaas", act: { outcome, key: game!.reveal!.position }, frame: { y: 0.24, size: 0.27 } };
    if (phase === "milestone") return { mood: "love", curtain: "closed", frame: { y: 0.3, size: 0.3 } };
    if (phase === "locking") return { mood: "think", curtain: "open", tense: true, frame: { y: 0.25, size: 0.27 } };
    if (phase === "question") return { mood: "happy", curtain: "open", frame: { y: 0.255, size: 0.235 }, talking: false };
    if (phase === "ready") return { mood: "wow", curtain: "open", frame: { y: 0.4, size: 0.4 } };
    return { mood: "happy", curtain: "closed", frame: { y: 0.3, size: 0.3 } };
  }, [phase, outcome, game]);

  if (fatal || configError) return <div className="hall min-h-dvh bg-page text-fg"><Trouble message={fatal ?? configError?.message} retry={load} /></div>;
  if (phase === "loading" || !config) return <div className="hall min-h-dvh bg-page text-fg"><Loading label={en ? "Getting ready" : "Hall ki batti bujh rahi hai"} /></div>;

  return (
    <div className="hall fixed inset-0 overflow-hidden bg-stage-deep text-cream">
      <div className="absolute inset-0 lg:right-80"><ShowScene state={state} /></div>

      <header className="absolute inset-x-0 top-0 z-30 px-3 pt-[max(0.6rem,env(safe-area-inset-top))] lg:right-80">
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          <button type="button" aria-label={en ? "Leave game" : "Game se bahar jao"} onClick={() => { sound.tap(); if (game) setSheet("leave"); else router.push("/"); }}
            className="press press-sm grid size-11 shrink-0 place-items-center rounded-full border-[3px] border-ink bg-pink text-ink"><X strokeWidth={3} size={20} /></button>
          {game ? <>
            <p className="flex h-11 items-center rounded-full border-[3px] border-ink bg-ink px-3.5 font-display text-2xl font-extrabold leading-none tabular-nums text-yellow"><span className="sr-only">Score </span>{points(game.score)}</p>
            <button type="button" onClick={() => { sound.tap(); setSheet("ladder"); }} className="press press-sm ml-auto flex min-h-11 min-w-0 items-center gap-1.5 rounded-full border-[3px] border-ink bg-lavender whitespace-nowrap px-3 text-[0.8rem] font-bold text-ink lg:hidden"><ListOrdered size={18} strokeWidth={2.8} className="shrink-0" /><span className="truncate">{game.rank.name}</span></button>
          </> : <span className="flex-1" />}
          <SoundToggle className={clsx("shrink-0", game && "lg:ml-auto")} />
        </div>
        {game && <div className="mx-auto mt-2.5 max-w-3xl"><FilmStrip game={game} /></div>}
      </header>

      <div className="absolute inset-0 overflow-hidden lg:right-80">
        <AnimatePresence mode="wait">
          {phase === "pick" && <PickLifelines key="pick" lifelines={config.lifelines} onStart={start} busy={busy} />}
          {phase === "ready" && !busy && game && (
            <motion.div key="ready" exit={{ opacity: 0 }} className="absolute inset-x-0 bottom-0 z-20 mx-auto max-w-md p-6 pb-10 text-center">
              <h1 className="poster print text-7xl text-yellow">{en ? "Ready?" : "Show shuru?"}</h1>
              <Btn big className="mt-5 w-full" onClick={() => next(game)}>{en ? "Show question" : "Sawaal lao"}</Btn>
              {trouble && <p role="alert" className="mt-3 font-bold text-pink">{trouble}</p>}
            </motion.div>
          )}
          {(phase === "question" || phase === "locking") && game?.live && (
            <QuestionPanel key={`q-${game.live.position}`} game={game} language={language} lifelines={config.lifelines} locking={phase === "locking"} trouble={trouble}
              onLanguage={(l) => { setLanguage(l); void api<Me>("/me", { method: "PATCH", body: { preferences: { language: l } } }).then((me) => mutate("/me", me, false)).catch(() => {}); }}
              onSubmit={submit} onLifeline={lifeline} onHangUp={hangUp} />
          )}
          {phase === "reveal" && game?.reveal && <RevealSheet key={`r-${game.reveal.position}`} reveal={game.reveal} onNext={onward} busy={busy} trouble={trouble} />}
          {phase === "milestone" && game && (
            <motion.section key="milestone" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 160, damping: 22, delay: 0.35 }}
              className="no-bar absolute inset-x-0 bottom-0 z-20 mx-auto max-h-[70dvh] max-w-md overflow-y-auto px-5 pb-[max(1.2rem,env(safe-area-inset-bottom))]">
              <motion.div initial={{ scale: 2.5, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: -4, opacity: 1 }} transition={{ delay: 0.9, type: "spring", stiffness: 300, damping: 16 }} onAnimationStart={() => { setTimeout(() => sound.stamp(), 850); }}
                className="mx-auto mb-4 mt-4 w-fit rounded-xl border-[6px] border-double border-ink bg-lime px-5 py-3 text-center text-ink">
                <p className="text-sm font-bold">{en ? "Checkpoint reached! Question" : "Checkpoint paar! Sawaal"} {game.answered.length}</p>
                <p className="poster text-6xl">{points(game.score)}</p>
              </motion.div>
              <Ladder brief game={game} ranks={config.ranks} />
              <Btn big className="mt-4 w-full" onClick={() => next(game)} disabled={busy} autoFocus>{en ? "Continue" : "Aage badho"}</Btn>
              {trouble && <p role="alert" className="mt-2 text-center font-bold text-pink">{trouble}</p>}
            </motion.section>
          )}
        </AnimatePresence>
        {phase === "locking" && !still && (
          <motion.div key="lock" aria-live="assertive" initial={{ scale: 3, opacity: 0, rotate: 12 }} animate={{ scale: 1, opacity: 1, rotate: -5 }} transition={{ type: "spring", stiffness: 320, damping: 18 }}
            className="pointer-events-none absolute inset-x-0 top-[36%] z-30 text-center"><span className="poster print text-[clamp(3.6rem,17vw,8rem)] text-yellow" style={{ textShadow: "5px 6px 0 #21172b" }}>{en ? "Locked!" : "Lock ho gaya!"}</span></motion.div>
        )}
        {phase === "reveal" && game?.reveal?.rank_up && (
          <motion.p initial={{ x: "-120%", rotate: -4 }} animate={{ x: ["-120%", "0%", "0%", "130%"] }} transition={{ duration: 3.4, times: [0, 0.16, 0.8, 1], delay: 1.6 }}
            className="pointer-events-none absolute inset-x-0 top-28 z-30 flex items-center justify-center gap-2 border-y-[3px] border-ink bg-rani-deep py-2 font-display text-xl font-extrabold text-cream"><Icon name="crown" size={34} />{en ? "New rank:" : "Nayi padvi:"} {game.reveal.rank_up.name}</motion.p>
        )}
      </div>

      <aside className="absolute inset-y-0 right-0 hidden w-80 overflow-y-auto border-l-[3px] border-ink bg-stage p-5 lg:block">
        <h2 className="poster mb-4 text-4xl text-yellow">{en ? "Prize ladder" : "Inaam ki seedhi"}</h2>
        {game ? <Ladder game={game} ranks={config.ranks} /> : (
          <ol className="grid gap-2">{[...config.ranks].reverse().map((r) => <li key={r.slug} className="flex justify-between rounded-lg border-[3px] border-ink bg-white/10 px-3 py-2 font-bold"><span>{r.name}</span><span className="tabular-nums text-yellow">{points(r.min_score)}</span></li>)}</ol>
        )}
      </aside>

      <Sheet open={sheet === "ladder"} onClose={() => setSheet(null)} title={en ? "Prize ladder" : "Inaam ki seedhi"} className="bg-stage! max-h-[88dvh] overflow-y-auto text-cream">{game && <Ladder game={game} ranks={config.ranks} />}</Sheet>
      <Sheet open={sheet === "leave"} onClose={() => setSheet(null)} title={en ? "Leave the game?" : "Beech mein hi?"}>
        <p className="font-medium">{en ? "You keep your" : "Tumhare"} <b>{points(game?.score ?? 0)} points</b>{en ? ". Ending now skips the remaining questions. You cannot play again today." : " tumhare hi rahenge. Bas baaki sawaal chhoot jayenge, aur aaj dobara nahi khel paoge."}</p>
        <p className="mt-2 text-sm text-soft">{en ? "You can resume tonight. The current timer will keep running." : "Baad mein aana hai? Aaj raat tak yahin se shuru kar sakte ho. Chalu sawaal ki ghadi nahi rukegi."}</p>
        <div className="mt-5 grid gap-3">
          <Btn onClick={() => setSheet(null)}>{en ? "Keep playing" : "Khelte raho"}</Btn>
          <Btn tone="yellow" onClick={() => { void mutate("/home"); router.push("/"); }}>{en ? "Come back later" : "Baad mein aaunga"}</Btn>
          <Btn tone="paper" onClick={leave} disabled={busy}>{en ? "End game" : "Game khatam karo"}</Btn>
        </div>
      </Sheet>
    </div>
  );
}

/** A dropped packet must not cost an answer: the server treats repeats as the same submission. */
async function retry<T>(fn: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) { if (i >= 2 || (e as ApiError).status > 0) throw e; await pause(500 * (i + 1)); }
  }
}
