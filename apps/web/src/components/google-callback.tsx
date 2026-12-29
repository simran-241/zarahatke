"use client";
import { finishGoogle, googleReady } from "@/lib/google";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { mutate } from "swr";
import { Loading, Trouble } from "./ui";

export function GoogleCallback() {
  const router = useRouter();
  const [failed, setFailed] = useState<string | null>(null);
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    if (!googleReady) { setFailed("Google sign-in abhi chalu nahi hai."); return; }
    finishGoogle().then(async (me) => { await mutate("/me", me, false); router.replace("/profile"); }).catch((e: Error) => setFailed(e.message));
  }, [router]);
  return failed ? <Trouble message={failed} retry={() => router.replace("/profile")} /> : <Loading label="Pehchaan pakki ho rahi hai" />;
}
