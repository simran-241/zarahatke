"use client";
import { useStill } from "@/lib/settings";
import { useEffect, useRef } from "react";

export function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  const still = useStill();
  useEffect(() => {
    const canvas = ref.current;
    if (still || !canvas) return;
    const c = canvas.getContext("2d")!;
    canvas.width = innerWidth; canvas.height = innerHeight;
    const colors = ["#ffcf48", "#ff9bc5", "#d4f66b", "#bba0ff", "#fff5dc", "#e23d74"];
    const bits = Array.from({ length: 130 }, (_, i) => ({ x: i % 2 ? 0 : innerWidth, y: innerHeight * 0.7, vx: (i % 2 ? 1 : -1) * (3 + Math.random() * 9), vy: -9 - Math.random() * 13, r: Math.random() * 6, s: 6 + Math.random() * 9, c: colors[i % 6] }));
    let frame = 0, id = 0;
    const draw = () => {
      c.clearRect(0, 0, canvas.width, canvas.height);
      for (const b of bits) {
        b.vy += 0.32; b.vx *= 0.985; b.x += b.vx; b.y += b.vy; b.r += 0.15;
        c.save(); c.translate(b.x, b.y); c.rotate(b.r); c.scale(1, Math.cos(b.r * 2)); c.fillStyle = b.c; c.strokeStyle = "#21172b"; c.lineWidth = 2; c.fillRect(-b.s / 2, -b.s / 2, b.s, b.s * 0.7); c.strokeRect(-b.s / 2, -b.s / 2, b.s, b.s * 0.7); c.restore();
      }
      if (frame++ < 240) id = requestAnimationFrame(draw); else c.clearRect(0, 0, canvas.width, canvas.height);
    };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [still]);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-50 size-full" />;
}
