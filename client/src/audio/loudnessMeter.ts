// PURE, TESTS ONLY (loudness.test.ts): how loud a built sound is, without a speaker. It draws the samples the way sound.ts plays them (oscillators,
// filtered noise, the same envelopes), weighs them for the ear (A-weighting) and takes the loudest moment of a 125 ms meter ("fast").
// It says how loud, never how nice: that takes ears.
import type { SoundPart } from './sound.ts';
import { HISS_ATTACK_S, TONE_ATTACK_S } from './sound.ts';
import { mulberry32 } from './musicForm.ts';

const SR = 48000;
type Part = SoundPart & { at?: number };

function wave(kind: OscillatorType, phase: number): number {
  const p = phase - Math.floor(phase);
  if (kind === 'square') return p < 0.5 ? 1 : -1;
  if (kind === 'sawtooth') return p < 0.5 ? 2 * p : 2 * p - 2;
  if (kind === 'triangle') return p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4;
  return Math.sin(2 * Math.PI * p);
}

/** sound.ts's envelope: a straight rise to `g` over `a`, then an exponential fall to nothing at `s`. */
function envelope(t: number, g: number, a: number, s: number): number {
  if (t < a) return (g * t) / a;
  return g * (0.0001 / g) ** ((t - a) / (s - a));
}

/** Web Audio's biquad (Q 1 as in a new BiquadFilterNode: plain for bandpass, dB for the other two). */
function biquad(type: BiquadFilterType, freq: number): (x: number) => number {
  const w = (2 * Math.PI * Math.min(freq, SR * 0.49)) / SR;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * (type === 'bandpass' ? 1 : 10 ** (1 / 20)));
  const b = type === 'bandpass' ? [alpha, 0, -alpha] : type === 'lowpass' ? [(1 - cos) / 2, 1 - cos, (1 - cos) / 2] : [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2];
  const a0 = 1 + alpha;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => {
    const y = (b[0]! * x + b[1]! * x1 + b[2]! * x2 + 2 * cos * y1 - (1 - alpha) * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}

/** The sound as samples (48 kHz), with a fifth of a second of quiet after it. */
export function render(parts: readonly Part[], seed = 1): Float32Array {
  const end = Math.max(0, ...parts.map((p) => (p.at ?? 0) + (p.t === 'tone' ? (p.delay ?? 0) : 0) + p.s));
  const out = new Float32Array(Math.ceil((end + 0.2) * SR));
  const rng = mulberry32(seed);
  for (const p of parts) {
    if (p.g <= 0.0001) continue;
    const from = Math.round(((p.at ?? 0) + (p.t === 'tone' ? (p.delay ?? 0) : 0)) * SR);
    const n = Math.floor(p.s * SR);
    const attack = p.a ?? (p.t === 'tone' ? TONE_ATTACK_S : Math.min(HISS_ATTACK_S, p.s / 4));
    const filter = p.t === 'hiss' ? biquad(p.filter, p.freq) : null;
    let phase = 0;
    for (let i = 0; i < n; i++) {
      let x: number;
      if (p.t === 'tone') {
        x = wave(p.wave, phase);
        phase += (p.f0 * (p.f1 / p.f0) ** (i / n)) / SR;
      } else x = filter!(rng() * 2 - 1);
      out[from + i]! += x * envelope(i / SR, p.g, attack, p.s);
    }
  }
  return out;
}

/** A-weighting from its analogue poles (20.6 twice, 107.7, 737.9 Hz high-pass; 12194 Hz low-pass twice), 0 dB at 1 kHz. */
function weigh(): (x: number) => number {
  const hp = (hz: number): ((x: number) => number) => {
    const k = Math.exp((-2 * Math.PI * hz) / SR);
    let px = 0, py = 0;
    return (x) => { py = k * (py + x - px); px = x; return py; };
  };
  const lp = (hz: number): ((x: number) => number) => {
    const k = 1 - Math.exp((-2 * Math.PI * hz) / SR);
    let y = 0;
    return (x) => (y += k * (x - y));
  };
  const chain = [hp(20.6), hp(20.6), hp(107.7), hp(737.9), lp(12194), lp(12194)];
  return (x) => 1.2589 * chain.reduce((v, f) => f(v), x);
}

/** The loudest moment in dB (full scale sine at 1 kHz = -3). -Infinity = silent. */
export function loudness(parts: readonly Part[]): number {
  const x = render(parts);
  const w = weigh();
  const k = 1 - Math.exp(-1 / (0.125 * SR));
  let mean = 0;
  let top = 0;
  for (const v of x) {
    const y = w(v);
    mean += k * (y * y - mean);
    if (mean > top) top = mean;
  }
  return 10 * Math.log10(top);
}
