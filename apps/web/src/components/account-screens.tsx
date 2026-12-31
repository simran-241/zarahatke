"use client";
import { useEnglish } from "@/lib/language";
import { api, ApiError, ensurePlayer, useApi, useMe } from "@/lib/api";
import { googleReady, startGoogle } from "@/lib/google";
import { points, showNo } from "@/lib/format";
import { useSettings, type Settings } from "@/lib/settings";
import { sound } from "@/lib/sound";
import { LOOKS } from "@/lib/tiers";
import type { Achievement, Board, GameConfig, Leaderboard, Me, Miss, Outcome, Stats, Tier } from "@/lib/types";
import clsx from "clsx";
import { motion } from "framer-motion";
import { BarChart3, ChevronRight, CircleHelp, Medal, Settings2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { mutate as mutateAll } from "swr";
import { Icon } from "./art";
import { LeaderRows, Podium } from "./leaders";
import { Btn, Empty, LinkBtn, Loading, PageHead, Sheet, Trouble } from "./ui";
import { AvatarPicker, LanguagePicker } from "./welcome-client";

const Body = ({ children }: { children: ReactNode }) => <div className="mx-auto max-w-5xl px-5 py-9">{children}</div>;
const NoPlayer = () => <Body><Empty title="Abhi koi hisaab nahi" icon="ticket">Pehla show dekho, phir yahan sab dikhega.</Empty><LinkBtn href="/play" big className="mt-6 w-full sm:w-auto">Aaj ka show khelo</LinkBtn></Body>;

export function LeaderboardScreen() {
  const [board, setBoard] = useState<Board>("daily");
  const { data, error, mutate } = useApi<Leaderboard>(`/leaderboard/${board}`);
  const tabs: [Board, string][] = [["daily", "Aaj"], ["weekly", "Is hafte"], ["alltime", "Sadabahar"]];
  const off = data?.me && !data.rows.some((r) => r.is_me);
  return (
    <>
      <PageHead title="Sitare" hindi="नाम रोशन करो" tone="bg-yellow">
        <div role="tablist" aria-label="Board" className="mt-4 flex gap-2">{tabs.map(([b, label]) => <button key={b} role="tab" type="button" aria-selected={board === b} onClick={() => { sound.tap(); setBoard(b); }} className={clsx("min-h-11 rounded-full border-[3px] border-ink px-4 font-bold", board === b ? "bg-ink text-cream" : "bg-cream")}>{label}</button>)}</div>
      </PageHead>
      <Body>
        {error ? <Trouble message={error.message} retry={() => mutate()} /> : !data ? <Loading label="Naam padhe ja rahe hain" /> : <>
          <Podium rows={data.rows} />
          {data.rows.length > 3 && <div className="mt-8"><LeaderRows rows={data.rows.slice(3)} /></div>}
          {off && <div className="mt-5 border-t-[3px] border-dashed border-line pt-5"><LeaderRows rows={[data.me!]} /></div>}
          <div className="mt-9 text-center">{data.players === 0 ? <p className="font-bold">Teeno kursiyan khaali hain. Pehle aao, pehle baitho.</p> : <p className="text-sm text-soft">{points(data.players)} khiladi. Barabar points par tez jawab wala aage.</p>}{!data.me && <LinkBtn href="/play" className="mt-4">Kursi pakdo</LinkBtn>}</div>
        </>}
      </Body>
    </>
  );
}

export function ProfileScreen() {
  const { data: me, error, mutate, isLoading } = useMe();
  const { data: stats } = useApi<Stats>(me ? "/me/stats" : null);
  const { data: config } = useApi<GameConfig>("/config");
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  if (error) return <Trouble message={error.message} retry={() => mutate()} />;
  if (isLoading) return <Loading />;
  if (!me) return <><PageHead title="Kaun ho tum?" hindi="परिचय" tone="bg-pink" /><NoPlayer /></>;
  const save = async (body: object) => { setProblem(null); try { await mutate(await api<Me>("/me", { method: "PATCH", body }), false); return true; } catch (e) { setProblem((e as ApiError).message); return false; } };
  const rank = stats && config ? [...config.ranks].reverse().find((r) => stats.best >= r.min_score) : null;
  const links = [["/achievements", "Tamge", Medal], ["/stats", "Hisaab kitaab", BarChart3], ["/how-to-play", "Kaise khelein", CircleHelp], ["/settings", "Settings", Settings2]] as const;
  return (
    <>
      <PageHead title={me.name} hindi="परिचय पत्र" tone="bg-pink" />
      <Body>
        <div className="grid gap-8 md:grid-cols-[1.1fr_1fr]">
          <section className="border-[3px] border-line bg-paper shadow-hard">
            <div className="flex items-center justify-between border-b-[3px] border-line bg-rani-deep px-4 py-2 text-cream"><p className="font-display font-extrabold">Khiladi Pehchaan Patra</p><p className="text-sm font-bold">{me.is_guest ? "Mehmaan" : "Pakka member"}</p></div>
            <div className="flex gap-4 p-4">
              <div className="grid size-28 shrink-0 place-items-center border-[3px] border-line bg-lavender"><Icon name={me.avatar} size={84} /></div>
              <dl className="grid min-w-0 content-center gap-1.5 text-sm">
                <div><dt className="text-soft">Naam</dt><dd className="truncate font-display text-xl font-extrabold leading-tight">{me.name}</dd></div>
                <div><dt className="text-soft">Sabse unchi padvi</dt><dd className="font-display text-xl font-extrabold leading-tight">{rank?.name ?? "Naya Khiladi"}</dd></div>
              </dl>
            </div>
            <dl className="grid grid-cols-3 border-t-[3px] border-line text-center">{[["Streak", stats?.streak.current ?? 0], ["Best", points(stats?.best ?? 0)], ["Shows", stats?.games ?? 0]].map(([k, v]) => <div key={k} className="border-r-[3px] border-line p-3 last:border-0"><dt className="text-xs text-soft">{k}</dt><dd className="font-display text-2xl font-extrabold tabular-nums">{v}</dd></div>)}</dl>
            <div className="border-t-[3px] border-line p-4"><Btn tone="yellow" className="w-full" onClick={() => { setName(me.name); setEdit(true); }}>Card badlo</Btn></div>
          </section>
          <div>
            <ul className="divide-y-[3px] divide-line border-y-[3px] border-line">{links.map(([href, label, I]) => <li key={href}><Link href={href} className="group flex min-h-16 items-center gap-3 font-display text-2xl font-extrabold"><I strokeWidth={2.6} />{label}<ChevronRight className="ml-auto transition-transform group-hover:translate-x-1.5" strokeWidth={3} /></Link></li>)}</ul>
            {me.is_guest && <div className="mt-6 text-sm">{googleReady && config?.google
              ? <Btn tone="paper" className="w-full" onClick={() => void startGoogle().catch((e: Error) => setProblem(e.message))}>Google se progress bachao</Btn>
              : <p className="text-soft">Tumhara khel is browser mein save hai. Browser ka data saaf kiya toh progress chali jayegi.</p>}</div>}
            {problem && !edit && <p role="alert" className="mt-2 font-bold text-rani">{problem}</p>}
          </div>
        </div>
        <Sheet open={edit} onClose={() => setEdit(false)} title="Card badlo">
          <form onSubmit={async (e) => { e.preventDefault(); if (await save({ display_name: name })) setEdit(false); }}>
            <label htmlFor="edit-name" className="font-bold">Naam</label>
            <input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} className="mt-1 min-h-13 w-full rounded-xl border-[3px] border-line bg-page px-3.5 text-lg font-bold" />
            <p className="mt-4 font-bold">Nishaan</p><AvatarPicker value={me.avatar} onChange={(avatar) => void save({ avatar })} />
            {problem && <p role="alert" className="mt-3 font-bold text-rani">{problem}</p>}
            <Btn type="submit" className="mt-5 w-full">Save karo</Btn>
          </form>
        </Sheet>
      </Body>
    </>
  );
}

export function AchievementsScreen() {
  const { data: me, isLoading } = useMe();
  const { data, error, mutate } = useApi<Achievement[]>(me ? "/me/achievements" : null);
  const won = data?.filter((a) => a.earned_at).length ?? 0;
  return (
    <>
      <PageHead title="Tamge" hindi="शाबाशी की दीवार" tone="bg-lime">{data && <p className="mt-2 font-bold">{data.length} mein se {won} jeete</p>}</PageHead>
      {error ? <Trouble message={error.message} retry={() => mutate()} /> : !isLoading && !me ? <NoPlayer /> : !data ? <Loading /> : (
        <Body><ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
          {data.map((a, i) => (
            <motion.li key={a.slug} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center">
              <span className={clsx("mx-auto grid size-28 place-items-center rounded-full border-[3px] border-line", a.earned_at ? ["bg-yellow", "bg-pink", "bg-lavender", "bg-lime"][i % 4] : "border-dashed")}><Icon name={a.icon} size={70} className={a.earned_at ? "" : "opacity-25 grayscale"} /></span>
              <p className="mt-2 font-display text-lg font-extrabold leading-tight">{a.name}</p><p className="text-sm text-soft">{a.description}</p>{a.earned_at && <p className="mt-0.5 text-xs font-bold">Jeeta {new Date(a.earned_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</p>}
            </motion.li>
          ))}
        </ul></Body>
      )}
    </>
  );
}

export function StatsScreen() {
  const { data: me, isLoading } = useMe();
  const { data, error, mutate } = useApi<Stats>(me ? "/me/stats" : null);
  if (error) return <Trouble message={error.message} retry={() => mutate()} />;
  const keys: Outcome[] = ["aam", "khaas", "hatke", "zabardast", "anmol", "lakhon", "invalid", "pending", "timeout"] satisfies (Tier | Miss)[];
  const max = Math.max(1, ...keys.map((k) => data?.tiers[k] ?? 0)), top = Math.max(1, ...(data?.recent.map((r) => r.score) ?? []));
  return (
    <>
      <PageHead title="Hisaab kitaab" hindi="पाई पाई का" tone="bg-lavender" />
      {!isLoading && (!me || data?.games === 0) ? <NoPlayer /> : !data ? <Loading /> : (
        <Body>
          <dl className="grid grid-cols-2 border-[3px] border-line sm:grid-cols-4">{[["Best show", points(data.best)], ["Average show", points(data.average)], ["Kul points", points(data.total)], ["Jawab ka time", data.average_ms ? `${(data.average_ms / 1000).toFixed(1)}s` : "–"]].map(([k, v], i) => <div key={k} className={clsx("p-4 text-ink", ["bg-yellow", "bg-pink", "bg-lime", "bg-cream"][i])}><dt className="text-sm font-bold">{k}</dt><dd className="poster text-5xl">{v}</dd></div>)}</dl>
          <section className="mt-10"><h2 className="text-3xl">Kaise jawab dete ho</h2>
            <ul className="mt-4 grid gap-2">{keys.filter((k) => data.tiers[k] || LOOKS[k].text === "#21172B" && k !== "pending").map((k) => { const n = data.tiers[k] ?? 0; return <li key={k} className="grid grid-cols-[2rem_7.5rem_1fr] items-center gap-2 text-sm font-bold"><Icon name={LOOKS[k].icon} size={30} /><span className="leading-tight">{LOOKS[k].name}</span><span className="flex items-center gap-2"><motion.i className="h-7 border-[3px] border-line" style={{ background: LOOKS[k].color }} initial={{ width: 0 }} whileInView={{ width: `${(n / max) * 85}%` }} viewport={{ once: true }} /><span className="tabular-nums">{n}</span></span></li>; })}</ul></section>
          <section className="mt-10"><h2 className="text-3xl">Pichhle shows</h2>
            <ol className="mt-4 flex h-52 items-end gap-2 overflow-x-auto border-b-[3px] border-line">{[...data.recent].reverse().map((r) => <li key={r.id} className="flex h-full w-14 shrink-0 flex-col justify-end text-center"><Link href={`/results/${r.id}`} aria-label={`Show ${r.number}: ${points(r.score)} points`}><span className="text-xs font-bold tabular-nums">{points(r.score)}</span><motion.i className="block border-[3px] border-b-0 border-line bg-rani" initial={{ height: 0 }} animate={{ height: `${Math.max(4, (r.score / top) * 130)}px` }} /><span className="block py-1 text-xs font-bold">#{showNo(r.number)}</span></Link></li>)}</ol></section>
          <section className="mt-10"><h2 className="text-3xl">Kis cheez ke ustaad</h2>
            <ul className="mt-3 divide-y-2 divide-line/30">{data.categories.map((c) => <li key={c.slug} className="flex items-baseline justify-between py-2.5"><span className="font-bold">{c.name} <span className="text-sm font-medium text-soft">{c.played} sawaal</span></span><span className="font-display text-xl font-extrabold tabular-nums">{points(c.average)} <span className="text-xs">avg</span></span></li>)}</ul></section>
        </Body>
      )}
    </>
  );
}

function Row({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4"><div><p className="font-display text-xl font-extrabold">{title}</p>{note && <p className="max-w-md text-sm text-soft">{note}</p>}</div>{children}</div>;
}
function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => { onChange(!on); setTimeout(() => sound.tap()); }} className={clsx("relative h-10 w-18 rounded-full border-[3px] border-line transition-colors", on ? "bg-lime" : "bg-paper")}><motion.i layout className={clsx("absolute top-1 size-[1.6rem] rounded-full border-[3px] border-ink bg-rani", on ? "right-1" : "left-1")} /></button>;
}
function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <div role="radiogroup" aria-label={label} className="flex overflow-hidden rounded-xl border-[3px] border-line">{options.map(([v, text]) => <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => { sound.tap(); onChange(v); }} className={clsx("min-h-11 border-r-[3px] border-line px-3.5 text-sm font-bold last:border-0", value === v ? "bg-yellow text-ink" : "bg-paper")}>{text}</button>)}</div>;
}

export function SettingsScreen() {
  const en = useEnglish();
  const s = useSettings();
  const { data: me, mutate } = useMe();
  const router = useRouter();
  const [wipe, setWipe] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const set = (patch: Partial<Settings>) => s.set(patch);
  return (
    <>
      <PageHead title="Settings" hindi={en ? "Preferences" : "नॉब घुमाओ"} tone="bg-pink" />
      <Body><div className="divide-y-[3px] divide-line/25">
        <Row title={en ? "Theme" : "Late Night Adda"} note={en ? "Choose a theme for low light." : "Andhere mein aankhon ko aaram."}><Choice label="Theme" value={s.theme} options={[["auto", (en ? "System" : "Phone jaisa")], ["day", (en ? "Day" : "Din")], ["night", (en ? "Night" : "Raat")]]} onChange={(theme) => set({ theme })} /></Row>
        <Row title="Sound effects"><Switch label="Sound effects" on={s.effects} onChange={(effects) => set({ effects })} /></Row>
        <Row title={en ? "Background music" : "Background sangeet"} note={en ? "Play the tanpura during questions." : "Sawaal ke peeche ka tanpura."}><Switch label={en ? "Background music" : "Background sangeet"} on={s.music} onChange={(music) => set({ music })} /></Row>
        <Row title={en ? "Volume" : "Awaaz kitni"}><input type="range" min={0} max={1} step={0.05} value={s.volume} aria-label="Volume" onChange={(e) => set({ volume: Number(e.target.value) })} onPointerUp={() => sound.pick()} className="h-11 w-52 accent-rani" /></Row>
        <Row title="Vibration" note={en ? "On supported phones." : "Jin phones mein support hai."}><Switch label="Vibration" on={s.haptics} onChange={(haptics) => set({ haptics })} /></Row>
        <Row title="Animation" note={en ? "Reduce curtain and camera motion." : "Kam karne par parde aur camera shaant rahenge."}><Choice label="Animation" value={s.motion} options={[["auto", (en ? "System" : "Phone jaisa")], ["reduced", (en ? "Reduced" : "Kam")], ["full", (en ? "Full" : "Poora")]]} onChange={(motion) => set({ motion })} /></Row>
        <Row title="3D graphics" note={en ? "Choose Lite to reduce device load." : "Phone garam ho raha hai? Halka chuno."}><Choice label="Graphics" value={s.graphics} options={[["auto", "3D"], ["lite", (en ? "Lite" : "Halka")]]} onChange={(graphics) => set({ graphics })} /></Row>
        <Row title={en ? "Language" : "Sawaal ki bhasha"}><div className="w-72 max-w-full"><LanguagePicker value={me?.language ?? "hinglish"} onChange={async (language) => { try { await ensurePlayer(); await mutate(await api<Me>("/me", { method: "PATCH", body: { preferences: { language } } }), false); } catch (e) { setProblem((e as ApiError).message); } }} /></div></Row>
        {me && <Row title={en ? "Delete all data" : "Sab mita do"} note={en ? "Permanently remove your name, scores, streak and medals." : "Naam, scores, streak aur tamge hamesha ke liye hat jayenge."}><Btn tone="paper" onClick={() => setWipe(true)}>{en ? "Delete account" : "Account delete karo"}</Btn></Row>}
      </div>{problem && <p role="alert" className="mt-3 font-bold text-rani">{problem}</p>}</Body>
      <Sheet open={wipe} onClose={() => setWipe(false)} title={en ? "Are you sure?" : "Pakka?"}>
        <p>{en ? "This permanently erases your history." : "Yeh wapas nahi aayega. Tumhari poori history mit jayegi."}</p>
        <div className="mt-5 grid gap-3"><Btn onClick={() => setWipe(false)}>{en ? "Cancel" : "Rehne do"}</Btn><Btn tone="pink" onClick={async () => { try { await api("/me", { method: "DELETE" }); await mutateAll(() => true, undefined, { revalidate: true }); router.push("/"); } catch (e) { setProblem((e as ApiError).message); setWipe(false); } }}>{en ? "Yes, delete" : "Haan, delete karo"}</Btn></div>
      </Sheet>
    </>
  );
}
