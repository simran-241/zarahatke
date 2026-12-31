"use client";

import { useEffect, useRef, useState } from "react";
import { api, ensurePlayer, useMe } from "@/lib/api";
import { percent } from "@/lib/format";
import { LOOKS } from "@/lib/tiers";
import { sound } from "@/lib/sound";
import type { Language, Tier } from "@/lib/types";
import { DabbaJi, Icon } from "@/components/art";
import { Btn, Loading } from "@/components/ui";
import { LanguagePicker } from "@/components/welcome-client";

type Category = { slug: string; name: string; name_hi: string };
type Example = { canonical: string; display_hi: string | null; tier: Tier };
type Drill = {
  token: string; category: string; continuous: boolean; position: number; correct: number;
  question: Omit<Category, "slug"> & Record<`prompt_${Language}`, string>;
  result: (Partial<Example> & { answer: string; share?: number; provisional?: boolean; examples: Example[] }) | null;
};
type Setup = { categories: Category[]; drill: Drill | null };

export default function Practice() {
  const { data: me, isLoading, mutate } = useMe();
  const [selected, setLanguage] = useState<Language>();
  const lang = selected ?? me?.language ?? "hinglish";
  const t = (en: string, hi: string, mixed: string) => lang === "en" ? en : lang === "hi" ? hi : mixed;
  useEffect(() => {
    try {
      const last = sessionStorage.getItem("zh.practice.language");
      if (last === "en" || last === "hi" || last === "hinglish") setLanguage(last);
    } catch { /* Private browsing can disable storage. */ }
  }, []);
  function chooseLanguage(next: Language) {
    setLanguage(next);
    try { sessionStorage.setItem("zh.practice.language", next); } catch { /* Keep the in-memory choice. */ }
  }
  const [setup, setSetup] = useState<Setup>();
  const [choosing, setChoosing] = useState(true);
  const [category, setCategory] = useState("");
  const [continuous, setContinuous] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const drill = setup?.drill;
  const result = drill?.result;
  const done = result && !drill.continuous && drill.position === 5;
  const look = result?.tier && LOOKS[result.tier];

  useEffect(() => {
    if (isLoading) return;
    let ignore = false;
    api<Setup>("/practice").then(data => {
      if (ignore) return;
      setSetup(data);
      if (data.drill) {
        setCategory(data.drill.category);
        setContinuous(data.drill.continuous);
      }
    }).catch(e => { if (!ignore) setError(e.message); });
    return () => { ignore = true; };
  }, [isLoading]);

  async function act(action: "start" | "next" | "skip" | "submit") {
    if (lock.current || !setup) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if (!me) await mutate(await ensurePlayer(), false);
      const next = await api<Drill>("/practice", { body: { action, token: drill?.token, text, category, continuous } });
      setSetup({ ...setup, drill: next });
      setText("");
      setChoosing(false);
      if (next.result?.tier) sound.reveal(next.result.tier);
      else if (!next.result) sound.question();
    } catch (e) { setError((e as Error).message); }
    finally { lock.current = false; setBusy(false); }
  }

  return <section lang={lang === "hinglish" ? "hi-Latn" : lang} className="mx-auto max-w-2xl px-4 py-6">
    <header className="relative flex items-center justify-between overflow-hidden rounded-t-3xl border-[3px] border-ink bg-[#ff913e] px-5 py-4 text-ink">
      <div aria-hidden className="halftone absolute inset-0 opacity-30" />
      <div className="relative">
        <p className="font-bold">{t("Practice · No timer","अभ्यास · कोई समय सीमा नहीं","Practice · Koi ghadi nahi")}</p>
        <h1 className="poster text-5xl sm:text-7xl">Timepass Unlimited</h1>
      </div>
      <DabbaJi mood={look ? "love" : "happy"} className="relative w-20 shrink-0 rotate-6 sm:w-28" />
    </header>
    <div className="box space-y-5 rounded-b-3xl bg-cream p-4 text-ink sm:p-7">
      <LanguagePicker value={lang} onChange={chooseLanguage} />
      {error && <p role="alert">{error} <button className="underline" onClick={() => location.reload()}>{t("Reload","फिर खोलें","Phir kholo")}</button></p>}
      {!setup && !error && <Loading label="Timepass Unlimited" />}
      {setup && (choosing || !drill ? <>
        <p>{t("Try answers at your own pace. No daily scores, votes or streaks change.","अपनी रफ़्तार से खेलें। रोज़ के अंक, वोट और स्ट्रीक पर कोई असर नहीं।","Aaram se khelo. Daily score, votes aur streak par koi asar nahi.")}</p>
        {drill && !done && <Btn className="w-full" disabled={busy} tone="lavender" onClick={() => { setCategory(drill.category); setContinuous(drill.continuous); setChoosing(false); }}>
          {t("Resume","जारी रखें","Wapas khelo")} · {drill.position}
        </Btn>}
        <label className="block font-bold">{t("Category","श्रेणी","Category")}
          <select value={category} onChange={e => setCategory(e.target.value)} className="mt-1 block min-h-12 w-full rounded-xl border-[3px] border-ink bg-white px-3">
            <option value="">{t("All categories","सभी श्रेणियाँ","Sab categories")}</option>
            {setup.categories.map(c => <option key={c.slug} value={c.slug}>{lang === "hi" ? c.name_hi : c.name}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          {[false,true].map(value => <Btn key={String(value)} aria-pressed={continuous === value} tone={continuous === value ? "yellow" : "paper"} onClick={() => setContinuous(value)}>
            {value ? t("Unlimited","असीमित","Unlimited") : t("5 questions","5 सवाल","5 sawaal")}
          </Btn>)}
        </div>
        <Btn big className="w-full" disabled={busy} onClick={() => act("start")}>{t("Start fresh","नया खेल","Naya khel")}</Btn>
      </> : <>
        <div className="flex justify-between gap-2 text-sm font-bold">
          <span>{lang === "hi" ? drill.question.name_hi : drill.question.name} · {drill.position}{drill.continuous ? " / ∞" : " / 5"}</span>
          <span>{t("Correct","सही","Sahi")} · {drill.correct}</span>
        </div>
        <h2 className="font-display text-2xl font-black leading-tight sm:text-3xl">{drill.question[`prompt_${lang}`]}</h2>
        {!result ? <form className="space-y-3" onSubmit={e => {e.preventDefault(); if (text.trim()) void act("submit");}}>
          <input className="min-h-14 w-full rounded-xl border-[3px] border-ink bg-white p-3 text-lg" value={text} onChange={e => setText(e.target.value)} maxLength={80}
            aria-label={t("Your answer","आपका जवाब","Tumhara jawab")} placeholder={t("Try a rare answer","कुछ हटके लिखें","Kuch hatke likho")} />
          <div className="flex gap-3"><Btn tone="paper" disabled={busy} onClick={() => act("skip")}>{t("Skip","छोड़ें","Chhodo")}</Btn>
            <Btn type="submit" className="flex-1" disabled={busy || !text.trim()}>{t("Check answer","जवाब जाँचें","Jawab dekho")}</Btn></div>
        </form> : <div className="space-y-4" aria-live="polite">
          <div className="box rounded-xl p-4" style={{background:look?.color ?? "#e9ddc4",color:look?.text ?? "#21172b"}}>
            {look ? <div className="flex items-center gap-3"><Icon name={look.icon} size={54} /><div>
              <h3 className="poster text-4xl">{look.name}</h3>
              <b>{lang === "hi" && result.display_hi || result.canonical}</b> · {result.provisional ? t("Provisional","अस्थायी","Filhaal") : t("Answer share","जवाब का हिस्सा","Jawab ka hissa")+" "+percent(result.share!)}
            </div></div> : <b>{result.answer ? t("No match in the answer bank","सूची में जवाब नहीं मिला","List mein jawab nahi mila") : t("Skipped","छोड़ा गया","Chhod diya")}</b>}
          </div>
          <p className="font-bold">{t("Rare examples","दुर्लभ उदाहरण","Hatke misaal")}</p>
          {result.examples.map(a => <div className="flex justify-between gap-2 border-b border-ink/20 pb-1" key={a.canonical}><span>{lang === "hi" && a.display_hi || a.canonical}</span><b>{LOOKS[a.tier].name}</b></div>)}
          {done && <p className="poster text-center text-4xl">{t("Set complete","अभ्यास पूरा","Set poora")} · {drill.correct}/5</p>}
          <Btn className="w-full" disabled={busy} onClick={() => act(done ? "start" : "next")}>{done ? t("Play again","फिर खेलें","Phir khelo") : t("Next question","अगला सवाल","Agla sawaal")}</Btn>
        </div>}
        <button type="button" className="min-h-11 w-full font-bold underline" disabled={busy} onClick={() => setChoosing(true)}>{t("Change category or length","श्रेणी या अवधि बदलें","Category ya length badlo")}</button>
      </>)}
    </div>
  </section>;
}
