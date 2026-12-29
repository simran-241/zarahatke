"use client";
/** Every sound is synthesised here. No samples, no downloads. */

import { useSettings } from "./settings";
import type { Outcome } from "./types";

let ctx: AudioContext | null = null;
let master: GainNode;
let noise: AudioBuffer;

function ready(): AudioContext | null {
  if (typeof window === "undefined" || !("AudioContext" in window)) return null;
  if (!ctx) {
    ctx = new AudioContext();
    const squash = ctx.createDynamicsCompressor();
    master = ctx.createGain();
    master.connect(squash).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  master.gain.value = useSettings.getState().volume;
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

const hz = (semitonesFromSa: number) => 220 * 2 ** (semitonesFromSa / 12);

function tone(at: number, freq: number, length: number, o: {
  type?: OscillatorType; gain?: number; to?: number; attack?: number; cutoff?: number; out?: AudioNode;
} = {}) {
  const c = ctx!;
  const osc = c.createOscillator();
  const amp = c.createGain();
  osc.type = o.type ?? "triangle";
  osc.frequency.setValueAtTime(freq, at);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + length);
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(o.gain ?? 0.2, at + (o.attack ?? 0.006));
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  let tail: AudioNode = osc;
  if (o.cutoff) {
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = o.cutoff;
    tail = osc.connect(filter);
  }
  tail.connect(amp).connect(o.out ?? master);
  osc.start(at);
  osc.stop(at + length + 0.05);
}

function hiss(at: number, length: number, o: { gain?: number; from?: number; to?: number; q?: number; type?: BiquadFilterType } = {}) {
  const c = ctx!;
  const src = c.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const filter = c.createBiquadFilter();
  filter.type = o.type ?? "bandpass";
  filter.Q.value = o.q ?? 1;
  filter.frequency.setValueAtTime(o.from ?? 1000, at);
  if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, at + length);
  const amp = c.createGain();
  amp.gain.setValueAtTime(o.gain ?? 0.15, at);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  src.connect(filter).connect(amp).connect(master);
  src.start(at, Math.random());
  src.stop(at + length + 0.05);
}

/** A plucked string: bright attack, slow buzzy decay. */
function pluck(at: number, semi: number, gain = 0.16, length = 1.1) {
  tone(at, hz(semi), length, { type: "sawtooth", gain, cutoff: 1800 });
  tone(at, hz(semi) * 2.003, length * 0.6, { type: "triangle", gain: gain * 0.5 });
}

/** Tabla: "dha" is bass and ring, "na" is ring only. */
const dha = (at: number, gain = 0.5) => { tone(at, 150, 0.32, { type: "sine", gain, to: 68 }); na(at, gain * 0.35); };
const na = (at: number, gain = 0.2) => { tone(at, 392, 0.14, { type: "sine", gain }); hiss(at, 0.03, { gain: gain * 0.6, from: 3200 }); };

const boom = (at: number) => { hiss(at, 0.7, { gain: 0.35, from: 900, to: 120, type: "lowpass" }); tone(at, 90, 0.5, { type: "sine", gain: 0.5, to: 35 }); };
const whistle = (at: number) => tone(at, 500, 0.45, { type: "sine", gain: 0.06, to: 2200 });
const horn = (at: number, length = 0.18) => { tone(at, 392, length, { type: "square", gain: 0.09, cutoff: 1500 }); tone(at, 494, length, { type: "square", gain: 0.07, cutoff: 1500 }); };

const REVEALS: Record<Outcome, (t: number) => void> = {
  aam: (t) => { [0, 0.16, 0.27, 0.42].forEach((d, i) => tone(t + d, 210 - i * 22, 0.12, { type: "sine", gain: 0.3, to: 90 })); pluck(t + 0.5, 0, 0.12, 0.5); },
  khaas: (t) => { [0, 4, 7].forEach((n, i) => pluck(t + i * 0.13, n)); hiss(t, 0.9, { gain: 0.05, from: 2500, to: 5000 }); },
  hatke: (t) => { horn(t); horn(t + 0.24, 0.12); horn(t + 0.4, 0.34); [0, 4, 7, 11, 12].forEach((n, i) => pluck(t + 0.8 + i * 0.09, n)); dha(t + 0.8); na(t + 0.98); na(t + 1.07); dha(t + 1.16); },
  zabardast: (t) => { hiss(t, 1.4, { gain: 0.16, from: 2000, to: 7000, q: 0.6 }); [0, 0.18, 0.27, 0.36, 0.54, 0.72].forEach((d, i) => (i % 2 ? na : dha)(t + d)); [0, 4, 7, 12, 16, 19].forEach((n, i) => pluck(t + 0.36 + i * 0.08, n)); boom(t + 0.9); },
  anmol: (t) => { [0, 4, 7, 11, 14, 19, 24].forEach((n, i) => { tone(t + i * 0.1, hz(n + 12), 2, { type: "sine", gain: 0.11 }); pluck(t + i * 0.1, n, 0.08, 1.6); }); [0, 7, 12].forEach((n) => tone(t + 0.7, hz(n), 2.4, { type: "sawtooth", gain: 0.05, attack: 0.5, cutoff: 1400 })); },
  lakhon: (t) => {
    tone(t, 60, 0.9, { type: "sine", gain: 0.4, to: 40 });
    const go = t + 0.9;
    [0, 0.125, 0.25, 0.3125, 0.375, 0.5, 0.625, 0.75, 0.8125, 0.875].forEach((d, i) => (i % 3 ? na : dha)(go + d, 0.45));
    [0, 4, 7, 12, 11, 12, 16, 19, 24].forEach((n, i) => pluck(go + i * 0.11, n, 0.17, 1.4));
    [0, 4, 7, 12, 16].forEach((n) => tone(go + 1, hz(n), 2.8, { type: "sawtooth", gain: 0.055, attack: 0.12, cutoff: 2600 }));
    [0.2, 0.9, 1.5, 2.1].forEach((d) => { whistle(go + d); boom(go + d + 0.45); });
  },
  invalid: (t) => { hiss(t, 0.7, { gain: 0.14, from: 3000, q: 0.3 }); tone(t + 0.1, 185, 0.28, { type: "square", gain: 0.07, cutoff: 900 }); tone(t + 0.38, 139, 0.5, { type: "square", gain: 0.07, cutoff: 700 }); },
  pending: (t) => { [0, 3, 2].forEach((n, i) => pluck(t + i * 0.2, n + 7, 0.12, 0.6)); },
  timeout: (t) => { tone(t, 420, 1.3, { type: "sawtooth", gain: 0.09, to: 32, cutoff: 1200 }); hiss(t + 1.1, 0.1, { gain: 0.12, from: 1500 }); },
};

function play(fn: (t: number) => void) {
  if (!useSettings.getState().effects) return;
  const c = ready();
  if (c) fn(c.currentTime + 0.01);
}

let drone: { stop: () => void } | null = null;

export const sound = {
  tap: () => play((t) => tone(t, 520, 0.06, { type: "square", gain: 0.05, to: 300, cutoff: 1800 })),
  pick: () => play((t) => { na(t, 0.25); pluck(t, 7, 0.08, 0.3); }),
  drop: () => play((t) => tone(t, 300, 0.1, { type: "sine", gain: 0.15, to: 140 })),
  curtain: () => play((t) => { hiss(t, 1.2, { gain: 0.1, from: 400, to: 1800 }); [0, 0.2, 0.4, 0.5, 0.6].forEach((d) => dha(t + d, 0.35)); pluck(t + 0.8, 12); pluck(t + 0.8, 7); }),
  question: () => play((t) => { pluck(t, 0, 0.12, 0.7); pluck(t + 0.12, 7, 0.12, 0.9); }),
  tick: (urgent: boolean) => play((t) => tone(t, urgent ? 1050 : 760, 0.04, { type: "square", gain: urgent ? 0.07 : 0.03, cutoff: 2500 })),
  lock: () => play((t) => { tone(t, 160, 0.09, { type: "square", gain: 0.12, cutoff: 700 }); [0.3, 0.85, 1.3, 1.6].forEach((d) => { tone(t + d, 62, 0.18, { type: "sine", gain: 0.5, to: 40 }); tone(t + d + 0.14, 55, 0.14, { type: "sine", gain: 0.3, to: 38 }); }); tone(t, 110, 1.9, { type: "sawtooth", gain: 0.05, to: 225, attack: 0.4, cutoff: 700 }); }),
  lifeline: () => play((t) => { [7, 12, 16].forEach((n, i) => pluck(t + i * 0.07, n, 0.13, 0.6)); }),
  ring: () => play((t) => [0, 0.5].forEach((d) => { for (let i = 0; i < 8; i++) tone(t + d + i * 0.045, i % 2 ? 960 : 800, 0.04, { gain: 0.08 }); })),
  count: () => play((t) => tone(t, 880, 0.03, { type: "square", gain: 0.025, cutoff: 2500 })),
  checkpoint: () => play((t) => { [0, 7, 12, 7, 12, 19].forEach((n, i) => pluck(t + i * 0.12, n)); [0, 0.24, 0.48, 0.6].forEach((d) => dha(t + d)); }),
  stamp: () => play((t) => { boom(t); }),
  reveal: (outcome: Outcome) => play(REVEALS[outcome]),
  /** A tanpura-like bed under the question. */
  startDrone() {
    if (drone || !useSettings.getState().music || !ready()) return;
    const bus = ctx!.createGain();
    bus.gain.value = 0.5;
    bus.connect(master);
    let next = ctx!.currentTime + 0.1;
    let step = 0;
    const strings = [-5, 0, 0, -12];
    const timer = setInterval(() => {
      if (!ctx) return;
      if (ctx.currentTime > next) next = ctx.currentTime;
      while (next < ctx.currentTime + 0.5) {
        const f = hz(strings[step++ % 4]);
        tone(next, f, 2.6, { type: "sawtooth", gain: 0.07, attack: 0.05, cutoff: 900, out: bus });
        tone(next, f * 3.004, 2, { type: "sine", gain: 0.02, attack: 0.3, out: bus });
        next += 0.62;
      }
    }, 200);
    drone = {
      stop() {
        clearInterval(timer);
        bus.gain.setTargetAtTime(0, ctx!.currentTime, 0.15);
        setTimeout(() => bus.disconnect(), 1200);
      },
    };
  },
  stopDrone() {
    drone?.stop();
    drone = null;
  },
};

const BUZZ: Partial<Record<Outcome, number[]>> = {
  aam: [30], khaas: [30, 40, 30], hatke: [40, 30, 40, 30, 80], zabardast: [60, 30, 60, 30, 120],
  anmol: [40, 40, 40, 40, 200], lakhon: [100, 50, 100, 50, 100, 50, 400], invalid: [120], timeout: [200],
};

export function buzz(pattern: number | Outcome) {
  if (typeof navigator === "undefined" || !navigator.vibrate || !useSettings.getState().haptics) return;
  navigator.vibrate(typeof pattern === "number" ? pattern : (BUZZ[pattern] ?? 20));
}
