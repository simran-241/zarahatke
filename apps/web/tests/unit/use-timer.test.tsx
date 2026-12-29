import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useTimer } from "@/lib/use-timer";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const T0 = Date.parse("2026-12-29T10:00:00Z");
const at = (s: number) => new Date(T0 + s * 1000).toISOString();
let seen: { left: number | null; lead: number };
const onEnd = vi.fn();
function Probe({ live }: { live: { starts_at: string; deadline_at: string } | null }) {
  seen = useTimer(live, at(0), onEnd);
  return null;
}

beforeEach(() => { vi.useFakeTimers(); onEnd.mockClear(); });
afterEach(() => vi.useRealTimers());

it("follows the server's clock when the phone's clock is an hour fast, and ends once", () => {
  vi.setSystemTime(T0 + 3_600_000);
  const root = createRoot(document.createElement("div"));
  act(() => root.render(createElement(Probe, { live: { starts_at: at(2), deadline_at: at(32) } })));
  expect(seen).toEqual({ left: 30_000, lead: 2_000 });
  act(() => { vi.advanceTimersByTime(12_000); });
  expect(seen).toEqual({ left: 20_000, lead: 0 });
  act(() => { vi.advanceTimersByTime(25_000); });
  expect(seen.left).toBe(0);
  expect(onEnd).toHaveBeenCalledTimes(1);
  act(() => root.unmount());
});
