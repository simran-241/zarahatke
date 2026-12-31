"use client";
import { useEnglish, lifelineHelp } from "@/lib/language";
import type { LifelineSlug } from "@/lib/types";
import { Icon } from "@/components/art";
import { RarityDemo } from "@/components/rarity-demo";
import { LinkBtn, PageHead } from "@/components/ui";
import { LIFELINE_ICON } from "@/lib/art";
import { LOOKS, TIER_ORDER } from "@/lib/tiers";

const POINTS = [100, 250, 500, 750, 1000, 2000];
const LIFELINES: [LifelineSlug, string, string][] = [
  ["janta", "Janta Janardhan", "Sabse popular jawab dikhte hain, taaki tum unse bacho."],
  ["dost", "Dost Ko Pucho", "Ghadi 45 second tak rukti hai. Dost ko link bhejo, uska jawab screen par aayega."],
  ["ishara", "Thoda Ishara", "Kam log jo sochte hain, us taraf ek hint."],
  ["palat", "Palat Do", "Naya sawaal, nayi 30 second ki ghadi."],
  ["ruko", "Ruko Zara", "15 second aur."],
  ["double", "Double Dhamaka", "Jawab se pehle lagao. Hatke ya usse upar nikla toh points double. Aam ya Khaas nikla toh normal points. Lifeline dono mein kharch."],
];

export default function Page() {
  const en = useEnglish();
  return (
    <>
      <PageHead title={en ? "How to play" : "Kaise khelein"} hindi={en ? "Rules" : "नियम और शर्तें"} tone="bg-yellow" />
      <div className="mx-auto max-w-3xl px-5 py-10">
        <p className="font-display text-2xl font-extrabold leading-snug">{en ? "Ten questions a day. Each has several correct answers. Find one few others will think of." : <>Roz 10 sawaal. Har sawaal ke kai sahi jawab. Tumhe woh dhoondhna hai jo sahi bhi ho aur kam logon ke dimaag mein aaye.</>}</p>
        <div className="mt-6"><RarityDemo /></div>

        <h2 className="poster mt-14 text-6xl">{en ? "Rarity ladder" : "Rarity ki seedhi"}</h2>
        <ul className="mt-5 border-[3px] border-line">
          {TIER_ORDER.map((t, i) => <li key={t} className="flex items-center gap-4 border-b-[3px] border-line px-4 py-3 text-ink last:border-0" style={{ background: LOOKS[t].color, paddingLeft: `${1 + i * 0.6}rem` }}><Icon name={LOOKS[t].icon} size={46} /><span className="flex-1"><b className="poster block text-3xl">{LOOKS[t].name}</b><span className="text-sm font-medium">{LOOKS[t].meaning}</span></span><b className="font-display text-2xl">{POINTS[i].toLocaleString("en-IN")}</b></li>)}
        </ul>
        <p className="mt-3 text-soft">{en ? "Wrong answers and timeouts score zero. Keep playing and keep all the points you earn." : <>Galat jawab ya time khatam: us sawaal ke zero points, aur khel chalta rehta hai. Kamaye hue points kabhi nahi jaate.</>}</p>

        <h2 className="poster mt-14 text-6xl">Lifelines</h2>
        <p className="mt-2">{en ? "Choose three of six before playing. Use each once." : <>Khel se pehle 6 mein se 3 chuno. Har ek sirf ek baar.</>}</p>
        <dl className="mt-4 divide-y-2 divide-line/25">{LIFELINES.map(([slug, name, text]) => <div key={slug} className="grid grid-cols-[54px_1fr] items-center gap-x-4 py-3.5"><dt className="col-start-2 font-display text-xl font-extrabold">{name}</dt><dd className="contents"><span className="col-start-2">{en ? lifelineHelp[slug] : text}</span><span className="col-start-1 row-span-2 row-start-1"><Icon name={LIFELINE_ICON[slug]} size={54} /></span></dd></div>)}</dl>

        <h2 className="poster mt-14 text-6xl">Checkpoint</h2>
        <p className="mt-3">{en ? "Check your rank after questions 3 and 7. Even if you stop early or miss the 12:30 a.m. deadline, you keep your points." : <>Sawaal 3 aur 7 seedhi ke bade padaav hain. Wahan parda girta hai, taaliyan bajti hain aur tumhari padvi dikhti hai. Points har haal mein tumhare hain: beech mein ruk gaye ya raat 12:30 tak poora nahi hua, tab bhi jitne kamaye utne milenge.</>}</p>

        <h2 className="poster mt-14 text-6xl">{en ? "How are percentages calculated?" : "Percentage kahan se aata hai?"}</h2>
        <p className="mt-3">{en ? "We label early figures as estimates. As more people play, their answers count too. Rarity stays fixed throughout each daily show so everyone scores on the same terms." : <>Shuru mein har percentage hamara <b>andaza</b> hota hai, aur uspar &quot;Andaza&quot; likha hota hai. Jab kisi sawaal par kaafi log khel lete hain, tab unke asli jawab ginti mein aate hain. Ek din ki rarity show shuru hote hi lock ho jaati hai, taaki subah aur raat ke khiladi ko barabar points milein.</>}</p>
        <p className="mt-3">{en ? "We review plausible unlisted answers and award points later if accepted." : <>Agar tumhara jawab hamari list mein nahi hai par sahi lagta hai, hum use check karte hain. Sahi nikla toh points baad mein judenge.</>}</p>
        <LinkBtn href="/play" big className="mt-10 w-full">{en ? "Got it, let\u2019s play!" : "Samajh gaya, khelo!"}</LinkBtn>
      </div>
    </>
  );
}
