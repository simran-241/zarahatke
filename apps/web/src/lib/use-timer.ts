import { useEffect, useRef, useState } from "react";

/**
 * Time left on a deadline, measured on the server's clock.
 * `lead` is the wait before the clock starts.
 */
export function useTimer(live: { starts_at: string; deadline_at: string } | null, serverNow: string | undefined, onEnd: () => void) {
  const [left, setLeft] = useState<number | null>(null);
  const [lead, setLead] = useState(0);
  const drift = useRef(0);
  const ended = useRef(false);
  const end = useRef(onEnd);
  useEffect(() => { end.current = onEnd; });
  useEffect(() => { if (serverNow) drift.current = Date.parse(serverNow) - Date.now(); }, [serverNow]);
  const starts = live?.starts_at, deadline = live?.deadline_at;
  useEffect(() => {
    ended.current = false;
    if (!starts || !deadline) { setLeft(null); return; }
    const tick = () => {
      const now = Date.now() + drift.current;
      setLead(Math.max(0, Date.parse(starts) - now));
      const ms = Math.max(0, Date.parse(deadline) - Math.max(now, Date.parse(starts)));
      setLeft(ms);
      if (ms === 0 && !ended.current) { ended.current = true; end.current(); }
    };
    tick();
    const timer = setInterval(tick, 100);
    return () => clearInterval(timer);
  }, [starts, deadline]);
  return { left, lead };
}
