"use client";
import { api, ApiError, useApi } from "@/lib/api";
import type { FriendCall } from "@/lib/types";
import { useState } from "react";
import { DabbaJi, Icon } from "./art";
import { Btn, Countdown, LinkBtn, Loading, Trouble } from "./ui";

export function DostClient({ token }: { token: string }) {
  const { data, error, mutate } = useApi<FriendCall>(`/calls/${token}`, { refreshInterval: 5000 });
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (error) return <Trouble message={error.message} />;
  if (!data) return <Loading label="Phone lag raha hai" />;
  const send = async () => {
    setProblem(null);
    try { await api(`/calls/${token}`, { body: { name: name.trim() || "Dost", text } }); setSent(true); }
    catch (e) { setProblem((e as ApiError).message); void mutate(); }
  };
  return (
    <div className="rays grid min-h-dvh place-items-center px-4 py-8 text-ink" style={{ ["--ray-a" as string]: "#ff9bc5", ["--ray-b" as string]: "#ff8bbb" }}>
      <div className="w-full max-w-md">
        <div className="flex items-end gap-3"><Icon name="phone" size={92} className={data.open && !sent ? "bob" : ""} /><h1 className="poster pb-1 text-5xl">{sent ? "Bol diya!" : data.open ? `${data.player} ka phone!` : "Call kat gayi"}</h1></div>
        {sent ? <div className="mt-5 border-[3px] border-ink bg-cream p-5 shadow-[7px_7px_0_#21172b]"><DabbaJi mood="love" className="mx-auto h-40" /><p className="mt-3 text-center font-bold">Tumhara jawab {data.player} ki screen par pahunch gaya. Ab tumhari baari.</p></div>
          : data.open ? (
            <form className="mt-5 border-[3px] border-ink bg-cream p-5 shadow-[7px_7px_0_#21172b]" onSubmit={(e) => { e.preventDefault(); void send(); }}>
              <p className="flex justify-between text-sm font-bold"><span>Line khuli hai</span><Countdown until={data.expires_at} serverNow={data.server_now} /></p>
              <p className="mt-2 font-display text-2xl font-extrabold leading-tight">{data.prompt_hinglish}</p><p className="mt-1.5 text-sm text-ink/75">{data.prompt_en}</p>
              <label htmlFor="tip" className="mt-4 block font-bold">Koi hatke jawab</label><input id="tip" autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={80} autoComplete="off" className="mt-1 min-h-13 w-full rounded-xl border-[3px] border-ink bg-white px-3.5 text-lg font-bold" />
              <label htmlFor="who" className="mt-3 block font-bold">Tumhara naam</label><input id="who" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="Dost" className="mt-1 min-h-13 w-full rounded-xl border-[3px] border-ink bg-white px-3.5 text-lg font-bold placeholder:text-ink/45" />
              {problem && <p role="alert" className="mt-3 font-bold text-[#a3265a]">{problem}</p>}
              <Btn big type="submit" className="mt-4 w-full" disabled={!text.trim()}>Jaldi bhejo</Btn>
            </form>
          ) : <p className="mt-5 border-[3px] border-ink bg-cream p-5 text-lg font-bold shadow-[7px_7px_0_#21172b]">{data.player} ab line par nahi hai. Koi baat nahi, khud khel lo.</p>}
        <LinkBtn href="/" tone="yellow" className="mt-7 w-full">Main bhi khelunga</LinkBtn>
      </div>
    </div>
  );
}
