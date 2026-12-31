"use client";
import { useEnglish } from "@/lib/language";
import { BRAND } from "@/lib/brand";
import { useSettings, useIsNight } from "@/lib/settings";
import { useMe } from "@/lib/api";
import { sound } from "@/lib/sound";
import clsx from "clsx";
import { MotionConfig, motion } from "framer-motion";
import { Clapperboard, House, Trophy, UserRound, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { Icon, Wordmark } from "./art";

const TABS = [
  { href: "/", label: "Ghar", english: "Home", icon: House },
  { href: "/khel", label: "Khel", english: "Games", icon: Clapperboard },
  { href: "/leaderboard", label: "Sitare", english: "Leaders", icon: Trophy },
  { href: "/profile", label: "Main", english: "Profile", icon: UserRound },
];
/** Screens that fill the hall and bring their own controls. */
const FULL = ["/play", "/gameshow", "/welcome", "/dost"];

export function SoundToggle({ className }: { className?: string }) {
  const en = useEnglish();
  const { effects, music, set } = useSettings();
  const on = effects || music;
  return (
    <button type="button" aria-pressed={on} aria-label={on ? (en ? "Mute" : "Awaaz band karo") : (en ? "Unmute" : "Awaaz chalu karo")}
      onClick={() => { set({ effects: !on, music: !on }); if (on) sound.stopDrone(); else sound.pick(); }}
      className={clsx("press press-sm box grid size-11 place-items-center rounded-full bg-paper text-fg", className)}>
      {on ? <Volume2 size={20} strokeWidth={2.6} /> : <VolumeX size={20} strokeWidth={2.6} />}
    </button>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const en = useEnglish();
  const path = usePathname();
  const { data: me } = useMe();
  const night = useIsNight();
  const motionSetting = useSettings((s) => s.motion);
  const full = FULL.some((p) => path.startsWith(p));
  useEffect(() => { document.documentElement.lang = me?.language === "en" ? "en-IN" : me?.language === "hi" ? "hi" : "hi-Latn"; }, [me?.language]);
  const seen = useRef(false);
  const first = !seen.current;

  useEffect(() => { seen.current = true; }, []);
  useEffect(() => { document.documentElement.dataset.theme = night ? "night" : "day"; }, [night]);
  useEffect(() => { document.documentElement.dataset.motion = motionSetting; }, [motionSetting]);
  useEffect(() => {
    if (process.env.NODE_ENV === "production") navigator.serviceWorker?.register("/sw.js").catch(() => {});
  }, []);

  return (
    <MotionConfig reducedMotion={motionSetting === "auto" ? "user" : motionSetting === "reduced" ? "always" : "never"}>
      <a href="#main" className="sr-only z-[80] bg-lime p-3 font-bold text-ink focus:not-sr-only focus:fixed focus:left-3 focus:top-3">{en ? "Skip to game" : "Seedha khel par jao"}</a>
      {!full && (
        <header className="sticky top-0 z-40 border-b-[3px] border-line bg-page">
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
            <Link href="/" aria-label={`${BRAND.name} ghar`}><Wordmark walking={false} className="text-[2.1rem]" /></Link>
            <nav aria-label="Main" className="ml-6 hidden gap-1 md:flex">
              {TABS.map((t) => (
                <Link key={t.href} href={t.href} aria-current={path === t.href ? "page" : undefined}
                  className="rounded-lg border-[3px] border-transparent px-3 py-1.5 font-bold hover:border-line aria-[current=page]:border-line aria-[current=page]:bg-yellow aria-[current=page]:text-ink">{en ? t.english : t.label}</Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <SoundToggle />
              {me && (
                <Link href="/profile" aria-label={`${me.name} ka profile`} className="press press-sm box grid size-11 place-items-center rounded-full bg-pink">
                  <Icon name={me.avatar} size={28} />
                </Link>
              )}
            </div>
          </div>
        </header>
      )}
      <main id="main" key={path} className={full ? "" : "pb-24 md:pb-0"}>{children}</main>
      {!first && !full && <Wipe key={`wipe-${path}`} />}
      {!full && (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t-[3px] border-line bg-paper pb-[env(safe-area-inset-bottom)] md:hidden">
          <ul className="grid grid-cols-4">
            {TABS.map(({ href, label, english, icon: I }) => {
              const here = path === href;
              return (
                <li key={href}>
                  <Link href={href} aria-current={here ? "page" : undefined} onClick={() => sound.tap()}
                    className="flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-bold">
                    <span className={clsx("grid h-8 w-12 place-items-center rounded-full border-[3px] transition-transform", here ? "-translate-y-1 -rotate-3 border-ink bg-lime text-ink" : "border-transparent")}>
                      <I size={21} strokeWidth={2.6} />
                    </span>
                    {en ? english : label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </MotionConfig>
  );
}

/** Striped cloth pulled off the screen between pages. */
function Wipe() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 flex">
      {["#e23d74", "#ffcf48", "#bba0ff", "#d4f66b", "#ff9bc5"].map((color, i) => (
        <motion.i key={color} className="h-full flex-1 border-r-[3px] border-ink" style={{ background: color, transformOrigin: "top" }}
          initial={{ scaleY: 1 }} animate={{ scaleY: 0 }} transition={{ duration: 0.38, delay: i * 0.045, ease: [0.7, 0, 0.2, 1] }} />
      ))}
    </div>
  );
}
