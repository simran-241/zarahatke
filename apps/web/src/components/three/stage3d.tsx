"use client";
import { PerformanceMonitor } from "@react-three/drei";
import { Canvas, type CanvasProps } from "@react-three/fiber";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Canvas that lowers its resolution on slow phones and stops drawing when nobody can see it. */
export function Stage3D({ children, bare, ...props }: CanvasProps & { children: ReactNode; bare?: boolean }) {
  const holder = useRef<HTMLDivElement>(null);
  const [dpr, setDpr] = useState(1.5);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    watcher.observe(holder.current!);
    return () => watcher.disconnect();
  }, []);
  return (
    <div ref={holder} className="size-full" aria-hidden>
      <Canvas dpr={Math.min(dpr, typeof window === "undefined" ? 1 : window.devicePixelRatio)} frameloop={visible ? "always" : "never"} flat
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }} {...props}>
        <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))} />
        {!bare && <><ambientLight intensity={1.5} /><directionalLight position={[3, 6, 6]} intensity={2.1} /></>}
        {children}
      </Canvas>
    </div>
  );
}
