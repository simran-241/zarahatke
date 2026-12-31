"use client";
import { api, ApiError, ensurePlayer, useMe } from "@/lib/api";
import { buzz, sound } from "@/lib/sound";
import type { Language, Me } from "@/lib/types";
import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { mutate } from "swr";
import { Icon, Wordmark } from "./art";
import { RarityDemo } from "./rarity-demo";
import { ShowScene } from "./scenes";
import { SoundToggle } from "./shell";
import { Btn, Bubble } from "./ui";

export const AVATARS = ["tv", "cassette", "rickshaw", "kulhad", "tiffin", "mango", "ticket", "gem"];
export const LANGUAGES: [Language, string][] = [["hinglish", "Hinglish"], ["hi", "हिंदी"], ["en", "English"]];

export function WelcomeClient() {
  const router = useRouter();
  const asked = useSearchParams().get("next");
  const next = asked?.startsWith("/") && !asked.startsWith("//") ? asked : "/play";
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("tv");
  const { data: player, isLoading } = useMe();
  const [selected, setLanguage] = useState<Language>();
  const language = selected ?? player?.language ?? "hinglish";
  const en = language === "en";
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const finish = async () => {
    setBusy(true); setError(null);
    try {
      await ensurePlayer();
      const me = await api<Me>("/me", { method: "PATCH", body: { ...(name.trim() ? { display_name: name } : {}), avatar, preferences: { language }, onboarded: true } });
      await mutate("/me", me, false);
      sound.curtain();
      router.push(next);
    } catch (e) { setError((e as ApiError).message); setBusy(false); }
  };
  const go = (n: number) => { setStep(n); buzz(15); if (n === 1) sound.curtain(); };

  return (
    <div className="hall fixed inset-0 overflow-hidden bg-stage-deep text-cream">
      <ShowScene state={{ mood: step === 0 ? "happy" : step === 1 ? "wow" : "love", talking: step < 2, curtain: "open", frame: step === 0 ? { y: 0.47, size: 0.37 } : { y: 0.2, size: 0.27 } }} />
      <div className="absolute inset-x-0 top-0 flex items-start justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))]"><ol className="flex gap-1.5 pt-4" aria-label={`Step ${step + 1} of 3`}>{[0, 1, 2].map((i) => <li key={i} className={clsx("h-3 rounded-full border-2 border-ink transition-all", i === step ? "w-9 bg-yellow" : i < step ? "w-3 bg-lime" : "w-3 bg-cream/40")} />)}</ol><SoundToggle /></div>
      <AnimatePresence mode="wait">
        <motion.section key={step} initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }} transition={{ type: "spring", stiffness: 210, damping: 24 }}
          className="no-bar absolute inset-x-0 bottom-0 mx-auto max-h-[calc(100dvh-4rem)] max-w-lg overflow-y-auto px-4 pb-[max(1.2rem,env(safe-area-inset-bottom))]">
          {step === 0 && <div className="flex h-[calc(100dvh-5.5rem)] flex-col justify-between">
            <h1 className="pt-6 text-center"><Wordmark className="text-[clamp(5.6rem,29vw,8.5rem)]" /></h1>
            <div><Bubble tail="none" className="mb-4 font-display text-xl font-extrabold leading-snug">{en ? "Hi, I\u2019m Dabba Ji! Give me a correct answer nobody else will think of." : "Namaskar! Main Dabba Ji. Mere show mein sahi jawab kaafi nahi hota. Woh bolo jo koi aur na bole!"}</Bubble><Btn big className="w-full" onClick={() => go(1)}>{en ? "Show me" : "Chalo, dikhao"}</Btn></div>
          </div>}
          {step === 1 && <><RarityDemo onTry={() => setTried(true)} /><Btn big className="mt-5 w-full" onClick={() => go(2)}>{tried ? (en ? "Got it!" : "Samajh gaya!") : (en ? "Continue" : "Aage chalo")}</Btn></>}
          {step === 2 && (
            <form onSubmit={(e) => { e.preventDefault(); void finish(); }} className="rounded-3xl border-[3px] border-ink bg-cream p-5 text-ink">
              <h1 className="poster text-5xl">{en ? "Your ticket" : "Tumhara ticket"}</h1>
              <label className="mt-4 block font-bold" htmlFor="name">{en ? "Name" : "Naam"}</label>
              <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder={en ? "Leave blank for a random name" : "Khaali chhodo, hum rakh denge"} autoComplete="nickname" className="mt-1 min-h-13 w-full rounded-xl border-[3px] border-ink bg-white px-3.5 text-lg font-bold placeholder:text-base placeholder:font-medium placeholder:text-ink/50" />
              <fieldset className="mt-4"><legend className="font-bold">{en ? "Avatar" : "Nishaan"}</legend><AvatarPicker value={avatar} onChange={setAvatar} /></fieldset>
              <fieldset className="mt-4"><legend className="font-bold">{en ? "Language" : "Sawaal kis bhasha mein?"}</legend><LanguagePicker value={language} onChange={setLanguage} /></fieldset>
              {error && <p role="alert" className="mt-3 font-bold text-[#a3265a]">{error}</p>}
              <Btn big type="submit" className="mt-5 w-full" disabled={busy || isLoading}>{en ? "Enter" : "Andar chalo"}</Btn>
              <p className="mt-2.5 text-center text-xs font-medium">{en ? "No account needed. Your name will appear on the leaderboard." : "Account ki zaroorat nahi. Naam sabko leaderboard par dikhega."}</p>
            </form>
          )}
        </motion.section>
      </AnimatePresence>
    </div>
  );
}

export function AvatarPicker({ value, onChange }: { value: string; onChange: (a: string) => void }) {
  return <div className="mt-1.5 grid grid-cols-8 gap-1.5">{AVATARS.map((a) => <button key={a} type="button" aria-label={a} aria-pressed={value === a} onClick={() => { sound.pick(); onChange(a); }} className={clsx("grid aspect-square min-h-9 place-items-center rounded-lg border-[3px]", value === a ? "-translate-y-1 border-ink bg-pink" : "border-ink/20 bg-white")}><Icon name={a} size={30} /></button>)}</div>;
}
export function LanguagePicker({ value, onChange }: { value: Language; onChange: (l: Language) => void }) {
  return <div className="mt-1.5 grid grid-cols-3 gap-2">{LANGUAGES.map(([l, label]) => <button key={l} type="button" aria-pressed={value === l} onClick={() => { sound.tap(); onChange(l); }} className={clsx("min-h-11 rounded-lg border-[3px] border-ink font-bold text-ink", value === l ? "bg-lime" : "bg-white")}>{label}</button>)}</div>;
}
