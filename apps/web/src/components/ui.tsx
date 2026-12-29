"use client";
import { sound } from "@/lib/sound";
import clsx from "clsx";
import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { DabbaJi, Icon } from "./art";
import { clock } from "@/lib/format";

const TONES = {
  lime: "bg-lime text-ink", yellow: "bg-yellow text-ink", pink: "bg-pink text-ink",
  lavender: "bg-lavender text-ink", paper: "bg-paper text-fg", ink: "bg-ink text-cream",
};
type Tone = keyof typeof TONES;
const button = (tone: Tone, big?: boolean) => clsx(
  "press box inline-flex items-center justify-center gap-2 rounded-xl font-display font-extrabold leading-none disabled:opacity-50 disabled:shadow-none",
  big ? "min-h-15 px-7 text-2xl" : "min-h-12 px-5 text-lg", TONES[tone],
);

export function Btn({ tone = "lime", big, className, onClick, ...rest }: ComponentProps<"button"> & { tone?: Tone; big?: boolean }) {
  return <button type="button" className={clsx(button(tone, big), className)} onClick={(e) => { sound.tap(); onClick?.(e); }} {...rest} />;
}

export function LinkBtn({ tone = "lime", big, className, ...rest }: ComponentProps<typeof Link> & { tone?: Tone; big?: boolean }) {
  return <Link className={clsx(button(tone, big), className)} onClick={() => sound.tap()} {...rest} />;
}

export function Chip({ children, className, title }: { children: ReactNode; className?: string; title?: string }) {
  return <span title={title} className={clsx("inline-flex items-center gap-1 rounded-full border-2 border-line px-2.5 py-0.5 text-xs font-bold", className)}>{children}</span>;
}

/** Modal sheet on the native dialog element: focus trap, Escape and inert background for free. */
export function Sheet({ open, onClose, title, children, className }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}
      className={clsx(
        "m-0 mt-auto w-full max-w-none bg-transparent p-0 text-fg backdrop:bg-ink/70 sm:m-auto sm:max-w-md",
        "open:animate-[rise_0.28s_var(--ease-spring)]")}>
      <style>{"@keyframes rise{from{transform:translateY(60px);opacity:0}}"}</style>
      {open && (
        <div className={clsx("box rounded-t-3xl border-b-0 bg-paper p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl sm:border-b-[3px]", className)}>
          <div className="mb-3 flex items-start justify-between gap-4">
            <h2 id={id} className="text-3xl">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Band karo" className="press press-sm box grid size-11 shrink-0 place-items-center rounded-full bg-pink text-ink"><X strokeWidth={3} /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function Loading({ label = "Antenna set ho raha hai" }: { label?: string }) {
  return (
    <div className="grid min-h-[50dvh] place-items-center p-8" role="status">
      <div className="text-center">
        <DabbaJi mood="static" className="bob mx-auto h-40" />
        <p className="mt-4 font-display text-xl font-extrabold">{label}…</p>
      </div>
    </div>
  );
}

export function Trouble({ message, retry }: { message?: string; retry?: () => void }) {
  return (
    <div className="grid min-h-[50dvh] place-items-center p-6" role="alert">
      <div className="max-w-sm text-center">
        <DabbaJi mood="shock" className="mx-auto h-40" />
        <h2 className="poster mt-4 text-5xl">Rukawat ke liye khed hai</h2>
        <p className="mt-3 text-soft">{message ?? "Kuch gadbad ho gayi."}</p>
        {retry && <Btn className="mt-5" onClick={retry}>Phir se try karo</Btn>}
      </div>
    </div>
  );
}

export function Empty({ title, children, icon = "tv" }: { title: string; children?: ReactNode; icon?: string }) {
  return (
    <div className="grid place-items-center rounded-2xl border-[3px] border-dashed border-line/50 p-8 text-center">
      <Icon name={icon} size={72} />
      <p className="mt-3 font-display text-xl font-extrabold">{title}</p>
      {children && <div className="mt-1 text-sm text-soft">{children}</div>}
    </div>
  );
}

/** Counts down on the server's clock, whatever the phone's clock says. */
export function Countdown({ until, serverNow, className }: { until: string; serverNow: string; className?: string }) {
  const [text, setText] = useState("--:--:--");
  useEffect(() => {
    const drift = Date.parse(serverNow) - Date.now();
    const tick = () => setText(clock(Date.parse(until) - Date.now() - drift));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [until, serverNow]);
  return <time className={clsx("tabular-nums", className)} dateTime={until} suppressHydrationWarning>{text}</time>;
}

/** Theatre bulbs around a box. Purely decorative. */
export function Bulbs({ count = 12, className }: { count?: number; className?: string }) {
  return (
    <div aria-hidden className={clsx("flex justify-between px-2", className)}>
      {Array.from({ length: count }, (_, i) => (
        <i key={i} className="bulb size-2.5 rounded-full border-2 border-ink bg-yellow" style={{ animationDelay: `${(i % 2) * 0.6}s` }} />
      ))}
    </div>
  );
}

export function Bubble({ children, className, tail = "left" }: { children: ReactNode; className?: string; tail?: "left" | "right" | "none" }) {
  return (
    <div className={clsx("relative rounded-[1.4rem] border-[3px] border-ink bg-cream px-4 py-3 text-ink", className)}>
      {children}
      {tail !== "none" && (
        <svg aria-hidden viewBox="0 0 30 26" className={clsx("absolute -bottom-[22px] w-[30px]", tail === "left" ? "left-8" : "right-8 -scale-x-100")}>
          <path d="M3 0C5 12 3 20 0 25 14 22 24 12 27 0" fill="#fff5dc" stroke="#21172b" strokeWidth="3" strokeLinejoin="round" />
          <path d="M4.500 0h21" stroke="#fff5dc" strokeWidth="4" />
        </svg>
      )}
    </div>
  );
}

export function PageHead({ title, hindi, children, tone = "bg-lavender" }: { title: string; hindi?: string; children?: ReactNode; tone?: string }) {
  return (
    <header className={clsx("relative overflow-hidden border-b-[3px] border-line pb-7 pt-6 text-ink", tone)}>
      <div className="halftone absolute inset-0 [mask-image:linear-gradient(to_right,transparent_30%,#000)]" />
      <div className="relative mx-auto max-w-5xl px-5">
        {hindi && <p className="font-hindi text-lg font-bold leading-none">{hindi}</p>}
        <h1 className="poster mt-1 text-[clamp(3.4rem,15vw,7rem)]">{title}</h1>
        {children}
      </div>
    </header>
  );
}
