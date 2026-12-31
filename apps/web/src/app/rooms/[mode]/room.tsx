"use client";

import { useEffect, useRef, useState } from "react";
import { Copy, Crown, LockKeyhole, LogOut, Users } from "lucide-react";
import { motion } from "framer-motion";
import { api, ApiError, ensurePlayer, useMe } from "@/lib/api";
import { POSTERS } from "@/lib/modes";
import { LOOKS } from "@/lib/tiers";
import { points } from "@/lib/format";
import { sound } from "@/lib/sound";
import { useStill } from "@/lib/settings";
import type { Language, Tier } from "@/lib/types";
import { DabbaJi, Icon } from "@/components/art";
import { Btn, Sheet } from "@/components/ui";
import { Confetti } from "@/components/confetti";
import { LanguagePicker } from "@/components/welcome-client";

type Mode = "adda" | "muqabla" | "campus";
type Side = "A" | "B";
type Result = { verdict: "valid" | "timeout" | "unlisted"; tier?: Tier; points: number; canonical?: string; display_hi?: string };
type Player = { seat: number; name: string; me: boolean; host: boolean; score: number; team: Side | null; left: boolean; locked: boolean; result: Result | null };
type Room = {
  code: string; mode: Mode; label: string; phase: "lobby" | "live" | "reveal" | "finished" | "closed";
  players: Player[]; position: number; seconds: number; server_now: string; deadline: string | null;
  question: (Record<`prompt_${Language}`, string> & { name: string; name_hi: string }) | null;
  teams: Record<Side, number>; winners: string[]; ready: boolean;
};
const titles = { adda: "Yaaron Ka Adda", muqabla: "Maha Muqabla", campus: "Campus Clash" };
const sides: Side[] = ["A","B"];
const input = "mt-1 w-full rounded-xl border-[3px] border-ink bg-white p-3 text-base text-ink";
const normalize = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0,16);
const format = (s: string) => s.match(/.{1,4}/g)?.join("-") ?? "";

function Clock({ deadline, server }: { deadline: string; server: string }) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    const end = performance.now() + Date.parse(deadline) - Date.parse(server);
    const tick = () => setLeft(Math.max(0,Math.ceil((end-performance.now())/1000)));
    tick();
    const id = setInterval(tick,150);
    return () => clearInterval(id);
  },[deadline,server]);
  return <span role="timer" className={`box rounded-full px-3 py-1 font-display text-2xl font-black tabular-nums ${left <= 5 ? "bg-pink" : "bg-yellow"}`}>{left}s</span>;
}

export default function PrivateRoom({ mode }: { mode: Mode }) {
  const { data: me, mutate, isLoading } = useMe();
  const [language, setLanguage] = useState<Language>();
  const lang = language ?? me?.language ?? "hinglish";
  const t = (en: string, hi: string, mixed: string) => lang === "en" ? en : lang === "hi" ? hi : mixed;
  const [room,setRoom] = useState<Room>();
  const [name,setName] = useState("");
  const [label,setLabel] = useState("");
  const [code,setCode] = useState("");
  const [answer,setAnswer] = useState("");
  const [busy,setBusy] = useState(false);
  const [problem,setProblem] = useState("");
  const [copied,setCopied] = useState(false);
  const [leaving,setLeaving] = useState(false);
  const [offline,setOffline] = useState(false);
  const [opening,setOpening] = useState(true);
  const generation = useRef(0);
  const sending = useRef(false);
  const still = useStill();
  const campus = mode === "campus";
  const duel = mode === "muqabla";
  const poster = POSTERS[mode];
  const self = room?.players.find(p => p.me);
  const live = room?.phase === "live";
  const lobby = room?.phase === "lobby";
  const finished = room?.phase === "finished";
  const closed = room?.phase === "closed";
  const reveal = room?.phase === "reveal" || finished;
  const sideName = (side: Side) => side === "A" ? t("Mango","आम","Aam") : t("Chilli","मिर्च","Mirchi");
  const playerName = (p: Player) => p.name + " #" + p.seat;
  const winner = (id: string) => campus ? sideName(id as Side) : playerName(room!.players.find(p => String(p.seat) === id)!);
  const localNote = typeof window !== "undefined" && !["localhost","127.0.0.1","[::1]"].includes(location.hostname)
    ? t("Share this private link only with your players. Each needs a separate browser session.",
      "लिंक केवल अपने खिलाड़ियों के साथ साझा करें। हर खिलाड़ी का अलग ब्राउज़र सत्र होना चाहिए।",
      "Link sirf apne players ko do. Har player ka alag browser session hona chahiye.")
    : t("On localhost, use another browser or private window on this Mac. Other devices need a private network setup.",
    "लोकलहोस्ट पर इसी Mac में दूसरा ब्राउज़र या निजी विंडो खोलें। दूसरे डिवाइस के लिए निजी नेटवर्क चाहिए।",
    "Localhost par isi Mac ka doosra browser ya private window use karo. Doosre device ke liye private network chahiye.");
  const rules = campus ? t("Equal teams, 2–8 players. Team totals include every player. Missed rounds score zero. Room names are unofficial.",
    "2–8 खिलाड़ी, बराबर टीमें। सबके अंक जुड़ेंगे। छूटे सवाल पर शून्य। नाम आधिकारिक नहीं हैं।",
    "2–8 khiladi, barabar teams. Sabke points judenge. Miss par zero. Naam unofficial hain.") :
    duel ? t("Private 1v1. Win by total points after 10 rounds. Equal scores tie.","निजी मुकाबला। 10 दौर के कुल अंक तय करेंगे। बराबरी पर टाई।","Private 1v1. 10 rounds ke total points se jeet. Barabar toh tie.") :
    t("2–8 friends. Rare correct answers earn more. Highest total wins.","2–8 दोस्त। दुर्लभ सही जवाब पर ज़्यादा अंक। सबसे बड़ा स्कोर जीतेगा।","2–8 dost. Hatke sahi jawab par zyada points. Sabse bada total jeetega.");

  useEffect(() => {
    if (isLoading) return;
    const invite = normalize(location.hash.slice(1));
    setCode(invite);
    try {
      const l = sessionStorage.getItem("zh.room.language");
      if (l === "hi" || l === "en" || l === "hinglish") setLanguage(l);
    } catch {}
    if (!me || invite.length !== 16) { setOpening(false); return; }
    const id = generation.current;
    let ignore = false;
    api<Room>("/rooms/"+invite).then(r => {
      if (!ignore && id === generation.current && r.mode === mode) setRoom(r);
    }).catch(() => { /* New invitees must explicitly join. */ }).finally(() => { if (!ignore) setOpening(false); });
    return () => { ignore = true; };
  },[isLoading,mode]);

  useEffect(() => {
    if (!room || finished || closed) return;
    const path = "/rooms/"+room.code;
    let cancelled = false;
    let polling = false;
    async function poll() {
      if (polling || sending.current) return;
      polling = true;
      const id = generation.current;
      try {
        const data = await api<Room>(path);
        if (!cancelled && id === generation.current) { setRoom(data); setOffline(false); }
      } catch (e) {
        if (cancelled || id !== generation.current) return;
        if ([401,403,404].includes((e as ApiError).status)) { setRoom(undefined); setProblem("missing"); }
        else setOffline(true);
      } finally { polling = false; }
    }
    const timer = setInterval(poll,1000);
    window.addEventListener("focus",poll);
    return () => { cancelled = true; clearInterval(timer); window.removeEventListener("focus",poll); };
  },[room?.code,finished,closed]);

  useEffect(() => {
    setAnswer("");
    if (room) window.scrollTo({top:0,behavior:"instant"});
    if (live) sound.question();
    if (finished) sound.checkpoint();
    else if (reveal && self?.result?.tier) sound.reveal(self.result.tier);
  },[room?.phase,room?.position]);

  function reset() {
    generation.current++;
    setRoom(undefined); setCode(""); setCopied(false); setLeaving(false); setOffline(false); setProblem("");
    history.replaceState(null,"",location.pathname);
  }

  async function act(action: string, team?: Side) {
    if (sending.current) return;
    sending.current = true;
    generation.current++;
    setBusy(true); setProblem("");
    try {
      if (!me) await mutate(await ensurePlayer(),false);
      const create = action === "create";
      const data = await api<Room>(create ? "/rooms" : "/rooms/"+(room?.code ?? code), {
        body: create ? { mode, label, name } : { mode, action, team, name, position: room?.position ?? 0, text: action === "submit" ? answer : "" },
      });
      if (action === "leave") { reset(); return; }
      if (action === "submit") sound.lock();
      setRoom(data); setCode(data.code); setOffline(false);
      history.replaceState(null,"",location.pathname+"#"+data.code);
    } catch (e) { setProblem((e as ApiError).code); }
    finally { setBusy(false); sending.current=false; }
  }

  const errors: Record<string,string> = {
    missing:t("Room expired or not found.","कमरा नहीं मिला या समय पूरा हुआ।","Room nahi mila ya expire ho gaya."),
    closed:t("Room full or already started.","कमरा भर गया या खेल शुरू हो गया।","Room full hai ya shuru ho gaya."),
    bad_name:t("Use 2–20 letters or numbers.","2–20 अक्षर या अंक लिखें।","2–20 letters ya numbers likho."),
    wrong_mode:t("Check the game and code.","खेल और कोड जाँचें।","Game aur code check karo."),
    slow_down:t("Please wait and try again.","थोड़ी देर बाद कोशिश करें।","Thoda ruk kar try karo."),
  };
  const info = <p className="text-sm leading-snug">{localNote}</p>;
  const entryLabel = t("Room code","कमरे का कोड","Room code");
  const leaders = room?.players.filter(p => p.result && p.result.points === Math.max(...room.players.map(x => x.result?.points ?? 0))) ?? [];

  return <section lang={lang === "hinglish" ? "hi-Latn" : lang} className="mx-auto max-w-3xl px-3 py-4 text-ink">
    <header style={{ background: poster.color }} className="relative flex items-center justify-between overflow-hidden rounded-t-3xl border-[3px] border-ink px-4 py-3">
      <div aria-hidden className="halftone absolute inset-0 opacity-30" />
      <div className="relative">
        <p className="inline-flex items-center gap-1 text-sm font-bold"><Users size={16} />{room?.label || t("Private room","निजी कमरा","Private room")} · {duel ? "1v1" : "2–8"}</p>
        <h1 className="poster text-4xl sm:text-6xl">{titles[mode]}</h1>
      </div>
      <div className="relative flex items-end"><Icon name={poster.icon} size={44}/><DabbaJi mood={finished ? "love" : live ? "think" : "happy"} className="w-14 -rotate-6 sm:w-20" /></div>
    </header>
    <div className="box space-y-4 rounded-b-3xl bg-cream p-4 sm:p-6">
      <LanguagePicker value={lang} onChange={l=>{setLanguage(l);try{sessionStorage.setItem("zh.room.language",l);}catch{}}} />
      {problem && <p role="alert" className="rounded-xl bg-pink p-2 font-bold">{errors[problem] ?? t("Please retry or refresh.","फिर कोशिश करें।","Phir try karo.")}</p>}
      {offline && <p role="status">{t("Reconnecting…","फिर जुड़ रहे हैं…","Phir jud rahe hain…")}</p>}
      {opening ? <p role="status">…</p> : !room ? <>
        <p className="font-bold">10 × {duel ? 20 : 30}s · {rules}</p>
        <label className="block font-bold">{t("Nickname (optional)","नाम (वैकल्पिक)","Naam (optional)")}<input className={input} maxLength={20} value={name} onChange={e=>setName(e.target.value)} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <form className="flex flex-col justify-end gap-3 rounded-xl border-2 border-ink bg-white p-3" onSubmit={e=>{e.preventDefault();void act("join");}}>
            <label className="font-bold">{entryLabel}<input value={format(code)} className={input+" font-mono"} onChange={e=>setCode(normalize(e.target.value))} autoComplete="off"/></label>
            <Btn type="submit" disabled={busy || code.length!==16}>{t("Join room","जुड़ें","Join karo")}</Btn>
          </form>
          <div className="flex flex-col justify-end gap-3 rounded-xl border-2 border-ink bg-yellow p-3">
            {campus ? <label className="font-bold">{t("Campus or room name","कैंपस या कमरे का नाम","Campus ya room ka naam")}<input className={input} maxLength={20} value={label} onChange={e=>setLabel(e.target.value)} /></label> :
              <p className="font-bold">{t("Invite by private code. Rooms last two hours.","निजी कोड से बुलाएँ। कमरा दो घंटे रहेगा।","Private code se bulao. Room 2 ghante rahega.")}</p>}
            <Btn tone="ink" disabled={busy || (campus && label.trim().length<2)} onClick={()=>act("create")}>{t("Create room","कमरा बनाएँ","Room banao")}</Btn>
          </div>
        </div>
        {info}
      </> : <>
        {lobby && <>
          <div className="box rounded-xl bg-yellow p-3 text-center">
            <b>{entryLabel}</b>
            <p data-testid="invite-code" className="my-2 font-mono text-[clamp(1rem,5vw,1.8rem)] font-black">{format(room.code)}</p>
            <Btn tone="paper" onClick={async()=>{try {await navigator.clipboard.writeText(location.href);setCopied(true);}catch{setProblem("copy");}}}><Copy size={18}/>{copied?t("Copied","कॉपी हुआ","Copied"):t("Copy link","लिंक कॉपी करें","Link copy karo")}</Btn>
          </div>
          {info}
          <p className="font-medium">{rules}</p>
          <p className="text-sm">{t("Rooms last 2 hours. Only listed answers score. No reviews or daily points. The host starts each round.","कमरा 2 घंटे। सिर्फ़ सूची वाले जवाब पर अंक। कोई समीक्षा या रोज़ के अंक नहीं। हर दौर मेज़बान शुरू करेगा।","Room 2 ghante. Sirf list ke jawab par points. Review aur daily points nahi. Host har round shuru karega.")}</p>
          {campus && <div className="grid grid-cols-2 gap-3">{sides.map(side=><Btn key={side} aria-pressed={self?.team===side} tone={self?.team===side?"lime":"lavender"} disabled={busy} onClick={()=>act("team",side)}>
            {self?.team===side?"✓ ":""}{sideName(side)} · {room.players.filter(p=>p.team===side).length}
          </Btn>)}</div>}
        </>}
        {room.question && <motion.div key={room.position} initial={still?false:{opacity:0,y:10}} animate={{opacity:1,y:0}} className="space-y-3">
          <div className="flex items-center justify-between gap-2 font-bold">
            <span>{room.position}/10 · {lang==="hi"?room.question.name_hi:room.question.name}</span>
            {live && room.deadline && <Clock server={room.server_now} deadline={room.deadline}/>}
          </div>
          <h2 className="font-display text-2xl font-black leading-tight sm:text-3xl">{room.question[`prompt_${lang}`]}</h2>
          {live && (self?.locked ? <p role="status" className="rounded-xl bg-lime p-3 font-bold">{t("Locked. Waiting for the others…","जवाब बंद। बाकियों का इंतज़ार…","Lock ho gaya. Baaki ka intezaar…")}</p> :
            <form className="flex items-end gap-2" onSubmit={e=>{e.preventDefault();if(answer.trim())void act("submit");}}>
              <input aria-label={t("Your answer","आपका जवाब","Tumhara jawab")} className={input+" min-w-0 flex-1"} value={answer} onChange={e=>setAnswer(e.target.value)} placeholder={t("Your answer","आपका जवाब","Tumhara jawab")} maxLength={80} autoComplete="off"/>
              <Btn type="submit" disabled={busy||!answer.trim()}><LockKeyhole size={16}/>{t("Lock","लॉक","Lock")}</Btn>
            </form>)}
        </motion.div>}
        {finished && <div className="box rounded-xl bg-yellow p-4 text-center" aria-live="polite">
          <Crown className="mx-auto" size={40} fill="#ff9bc5"/>
          <h2 className="poster text-4xl">{room.winners.length>1?t("Tie","बराबरी","Tie"):t("Winner","विजेता","Winner")}</h2>
          <p className="font-display text-2xl font-black">{room.winners.map(winner).join(" + ")}{campus?" 🎉":""}</p>
          {mode==="adda" && <ol aria-label={t("Podium","विजय मंच","Jeet ka manch")} className="mt-4 flex items-end justify-center gap-1">
            {[1,0,2].map(index=>{
              const p=room.players[index];
              if(!p) return null;
              const place=room.players.findIndex(other=>other.score===p.score)+1;
              return <motion.li key={p.seat} initial={still?false:{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{delay:still?0:index*.12}} className="min-w-0 flex-1">
                <Icon name={["crown","gem","mango"][place-1]} size={34} className="mx-auto" />
                <b className="block truncate text-sm">{playerName(p)}</b>
                <div className="mt-1 rounded-t-lg border-[3px] border-ink pt-1 font-bold" style={{height:126-place*20,background:["#d4f66b","#bba0ff","#ff9bc5"][place-1]}}>
                  <span className="poster block text-3xl">{place}</span>{points(p.score)}
                </div>
              </motion.li>;
            })}
          </ol>}
        </div>}
        {closed && <p role="status">{t("Too few players. Match closed without a winner.","खिलाड़ी कम हैं। खेल बिना विजेता समाप्त।","Kam khiladi. Match band, koi winner nahi.")}</p>}
        {campus && !lobby && <div className="grid grid-cols-2 gap-2">{sides.map(side=><div key={side} className={`box rounded-xl p-3 text-center font-bold ${side==="A"?"bg-yellow":"bg-pink"}`}>
          {sideName(side)}<p className="poster text-4xl">{points(room.teams[side])}</p>
        </div>)}</div>}
        {duel && reveal && <p className="text-center font-bold">{t("This round","इस दौर में","Is round mein")} · {leaders.length===1?playerName(leaders[0]):t("Tie","बराबरी","Tie")}</p>}
        <ol className={duel && !lobby ? "grid grid-cols-2 gap-2" : "space-y-2"}>
          {room.players.map((p,i)=><li key={p.seat} className={`min-w-0 rounded-xl border-2 border-ink p-2 ${finished&&!campus&&i<3?["bg-yellow","bg-lavender","bg-pink"][i]:p.me?"bg-lime":"bg-white"}`}>
            <div className="flex flex-wrap items-center gap-1 font-bold">
              {finished && !campus && <span>{room.players.findIndex(q=>q.score===p.score)+1}.</span>}
              {p.host&&<Crown size={16} aria-label={t("Host","मेज़बान","Host")}/>}
              <span className="break-all">{playerName(p)}</span>
              {p.me&&<small>({t("you","आप","tum")})</small>}
              {p.team && <small>· {sideName(p.team)}</small>}
              {p.left&&<small>{t("Left","गए","Gaye")}</small>}
              {p.locked && <LockKeyhole size={16} aria-label={t("Locked","लॉक","Locked")}/>}
              {!lobby&&<span className="ml-auto text-xl tabular-nums">{points(p.score)}</span>}
            </div>
            {p.result && <div className="mt-1 break-words text-sm">
              {p.result.tier ? <><b>{lang==="hi"&&p.result.display_hi||p.result.canonical}</b> · {LOOKS[p.result.tier].name}</> :
                p.result.verdict==="timeout"?t("No answer","कोई जवाब नहीं","Koi jawab nahi"):t("Unlisted · no review","सूची में नहीं · समीक्षा नहीं","List mein nahi · review nahi")}
              <b> +{points(p.result.points)}</b>
            </div>}
          </li>)}
        </ol>
        {(lobby || room.phase==="reveal") && (self?.host ?
          <Btn className="w-full" disabled={busy || (lobby&&!room.ready)} onClick={()=>act(lobby?"start":"next")}>{lobby?t("Start match","शुरू करें","Match shuru karo"):t("Next round","अगला दौर","Agla round")}</Btn> :
          <p role="status" className="text-center font-bold">{t("Waiting for the host","मेज़बान का इंतज़ार","Host ka intezaar")}</p>)}
        {finished||closed ? <Btn className="w-full" onClick={reset}>{t("New match","नया खेल","Naya match")}</Btn> :
          <button className="flex min-h-11 items-center gap-2 font-bold underline" onClick={()=>setLeaving(true)}><LogOut size={16}/>{t("Leave room","कमरा छोड़ें","Room chhodo")}</button>}
      </>}
    </div>
    <Sheet title={t("Leave room?","कमरा छोड़ें?","Room chhodo?")} open={leaving} onClose={()=>setLeaving(false)}>
      <p>{t("A live match cannot be rejoined after leaving. To reconnect, keep the link and refresh instead.","छोड़ने के बाद चालू मैच में वापसी नहीं होगी। फिर जुड़ने के लिए लिंक रखें और रिफ़्रेश करें।","Chhodne ke baad live match mein wapas nahi aa sakte. Reconnect ke liye link rakho aur refresh karo.")}</p>
      <Btn tone="pink" disabled={busy} className="mt-4" onClick={()=>act("leave")}>{t("Confirm leave","छोड़ें","Haan, chhodo")}</Btn>
    </Sheet>
    {finished&&<Confetti/>}
  </section>;
}
