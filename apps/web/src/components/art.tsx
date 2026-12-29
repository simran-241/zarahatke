import { dabbaSvg, ICONS, type Mood } from "@/lib/art";
import clsx from "clsx";
import { useMemo } from "react";

export function Icon({ name, size = 32, className, label }: { name: string; size?: number; className?: string; label?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={clsx("shrink-0", className)}
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}
      dangerouslySetInnerHTML={{ __html: ICONS[name] ?? ICONS.tv }} />
  );
}

export function DabbaJi({ mood = "happy", className, label }: { mood?: Mood; className?: string; label?: string }) {
  const html = useMemo(() => ({ __html: dabbaSvg(mood) }), [mood]);
  return (
    <svg viewBox="0 0 224 320" className={className} role={label ? "img" : undefined} aria-label={label}
      aria-hidden={label ? undefined : true} dangerouslySetInnerHTML={html} />
  );
}

const LETTERS = [
  ["H", "var(--color-yellow)"], ["A", "var(--color-yellow)"], ["T", "var(--color-lime)"],
  ["K", "var(--color-yellow)"], ["E", "var(--color-yellow)"], ["!", "var(--color-pink)"],
];

/** The letters stand in a queue. The T has stepped out of it and is walking off: zara hatke. */
export function Wordmark({ className, walking = true }: { className?: string; walking?: boolean }) {
  return (
    <span className={clsx("poster relative inline-block select-none leading-[0.8]", className)} role="img" aria-label="Zara Hatke!">
      <span aria-hidden className="block" style={{ ["--stroke" as string]: "0.13em" }}>
        <span className="print relative z-10 ml-[0.05em] inline-block -rotate-3 text-[0.46em] text-cream"
          style={{ textShadow: "0.06em 0.06em 0 #21172b" }}>Zara</span>
        <span className="-mt-[0.1em] flex items-end">
          {LETTERS.map(([letter, color], i) => (
            <span key={i} className="print relative inline-block"
              style={{
                color, textShadow: "0.055em 0.055em 0 #21172b", marginRight: letter === "T" ? "0.05em" : "-0.015em",
                marginLeft: letter === "T" ? "0.045em" : undefined, zIndex: letter === "T" ? 3 : 1,
                transform: letter === "T" ? "translateY(-15%) rotate(8deg)" : letter === "!" ? "rotate(6deg)" : undefined,
                animation: letter === "T" && walking ? "step 0.7s ease-in-out infinite" : undefined,
              }}>
              {letter}
              {letter === "T" && (
                <svg viewBox="0 0 60 40" className="absolute left-[2%] top-[82%] -z-10 w-[96%] overflow-visible">
                  <g stroke="#21172b" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
                    <g style={{ transformOrigin: "26px 0", animation: walking ? "kick 0.7s ease-in-out infinite" : undefined }}>
                      <path d="M25 -4L18 22" fill="none" /><path d="M20 20l-6 9H2c-2-6 6-7 11-12Z" fill="#e23d74" strokeWidth="4" />
                    </g>
                    <g style={{ transformOrigin: "36px 0", animation: walking ? "kick 0.7s -0.35s ease-in-out infinite" : undefined }}>
                      <path d="M35 -4l7 26" fill="none" /><path d="M39 20l-1 10h17c3-7-6-6-10-12Z" fill="#e23d74" strokeWidth="4" />
                    </g>
                  </g>
                </svg>
              )}
            </span>
          ))}
        </span>
      </span>
    </span>
  );
}
