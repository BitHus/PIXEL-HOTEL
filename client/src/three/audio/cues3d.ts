// PURE (cues3d.test.ts): the LIVING TAVERN sound cues, built as tone and noise parts (audio/sound.ts SoundPart) that audio3d.ts plays.
// All synthesised (no files). `at` = start offset in seconds (noise parts have no delay of their own; audio3d schedules them).
// Random variation comes in as rng (0..1) so every cue is testable. Gains are small: the master volume does the rest.
import type { SoundPart } from '../../audio/sound.ts';

export type CuePart = SoundPart & { at?: number };
export type Rng = () => number;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** POUR GURGLE pitch: fill 0..1 (pourControl's glug pitch = fill / top of the perfect window) maps to 170 Hz .. 520 Hz, rising (an octave and a half). */
export function gurgleHz(fill: number): number {
  return 170 * 2 ** (1.6 * clamp01(fill));
}

/** One glug of the tap while the mug fills: a bubbly sine that bends up, a wet hiss that brightens with the fill. */
export function pourGurgle(fill: number, rng: Rng): CuePart[] {
  const hz = gurgleHz(fill) * (0.96 + rng() * 0.08);
  return [
    { t: 'tone', wave: 'sine', f0: hz, f1: hz * 1.3, s: 0.08, g: 0.06 },
    { t: 'tone', wave: 'sine', f0: hz * 1.5, f1: hz * 1.8, s: 0.05, g: 0.025, delay: 0.035 },
    { t: 'hiss', s: 0.09, g: 0.03, filter: 'bandpass', freq: 900 + 900 * clamp01(fill) },
  ];
}

/** The three ways a mug lands: as it always did, fuller and lower, light and quick. */
const MUG_LANDS = [
  { thud: 190, a: 2093, b: 2794, gap: 0.045 },
  { thud: 160, a: 1760, b: 2349, gap: 0.06 },
  { thud: 215, a: 2349, b: 2637, gap: 0.035 },
] as const;

/** A mug set on the table: a wooden thunk and two glassy notes, one of three (24 Dec: a serve you hear all evening is never the same one). */
export function mugClink(rng: Rng): CuePart[] {
  const l = MUG_LANDS[Math.min(MUG_LANDS.length - 1, Math.floor(rng() * MUG_LANDS.length))]!;
  const v = 0.97 + rng() * 0.06;
  return [
    { t: 'tone', wave: 'sine', f0: l.thud, f1: l.thud * 0.58, s: 0.08, g: 0.09 },
    { t: 'tone', wave: 'triangle', f0: l.a * v, f1: l.a * v, s: 0.09, g: 0.055, delay: 0.04 },
    { t: 'tone', wave: 'triangle', f0: l.b * v, f1: l.b * v, s: 0.16, g: 0.035, delay: 0.04 + l.gap },
  ];
}

/** Payment (28 Dec, no cash register): a leather purse rustles and three coins are put down on the wood, unevenly. */
export function kaChing(): CuePart[] {
  return [
    { t: 'hiss', s: 0.12, g: 0.03, filter: 'bandpass', freq: 850, a: 0.04 },
    { t: 'tone', wave: 'sine', f0: 260, f1: 150, s: 0.05, g: 0.05, delay: 0.09 },
    { t: 'tone', wave: 'triangle', f0: 1370, f1: 1340, s: 0.08, g: 0.03, delay: 0.095 },
    { t: 'tone', wave: 'sine', f0: 235, f1: 140, s: 0.05, g: 0.04, delay: 0.2 },
    { t: 'tone', wave: 'triangle', f0: 1610, f1: 1580, s: 0.07, g: 0.026, delay: 0.205 },
    { t: 'tone', wave: 'sine', f0: 280, f1: 160, s: 0.05, g: 0.045, delay: 0.265 },
    { t: 'tone', wave: 'triangle', f0: 1190, f1: 1170, s: 0.12, g: 0.028, delay: 0.27 },
  ];
}

/**
 * 2.26 EUI9: money lands in the gem pill. `clinks` (1..4) small coin notes 55 ms apart; `low` 0..1 lowers and warms them (a bigger
 * amount sounds heavier: 2349 Hz down to about 1250 Hz) and makes them a little louder.
 * RJ2: `semis` shifts the pitch (the ladder: +1 semitone per quick payment, -12 .. 12) and `gain` scales the volume (0 .. 1).
 */
export function pillClink(clinks: number, low: number, semis = 0, gain = 1): CuePart[] {
  const n = Math.max(1, Math.min(4, Math.round(clinks)));
  const l = clamp01(low);
  const base = 2349 * 2 ** (-0.9 * l) * 2 ** (Math.max(-12, Math.min(12, semis)) / 12);
  const g = (0.024 + 0.016 * l) * clamp01(gain);
  const parts: CuePart[] = [];
  for (let i = 0; i < n; i++) {
    const f = base * (i % 2 ? 1.122 : 1);
    parts.push({ t: 'tone', wave: 'triangle', f0: f, f1: f, s: 0.12, g, delay: i * 0.055 });
  }
  return parts;
}

/**
 * LF3 PAY JUICE: the RICH landing (a perfect-pour tip or 25+ gems) over the pill clinks: a quick rising sparkle of five soft bell notes
 * (a small "shimmer" up the scale) and a warm low ring under it. Quiet (gains 0.012 .. 0.03), under half a second.
 */
export function coinShower(): CuePart[] {
  const notes = [1568, 1760, 2093, 2349, 2794];
  const parts: CuePart[] = notes.map((f, i) => ({ t: 'tone', wave: 'sine', f0: f, f1: f, s: 0.14, g: 0.03 - i * 0.004, delay: 0.06 + i * 0.045 }));
  parts.push({ t: 'tone', wave: 'triangle', f0: 784, f1: 784, s: 0.3, g: 0.02, delay: 0.02 });
  return parts;
}

/** Guests cheer (On the house, a perfect pour): a short crowd "hey!" (noise vowels) and rising voiced tones. `size` 1..3 = how many voices. */
export function cheer(size: number, rng: Rng): CuePart[] {
  const n = Math.max(1, Math.min(3, Math.round(size)));
  const parts: CuePart[] = [{ t: 'hiss', s: 0.35, g: 0.055, filter: 'bandpass', freq: 900, a: 0.08 }];
  for (let i = 0; i < n; i++) {
    const hz = 210 + rng() * 140;
    const d = i * 0.05 + rng() * 0.04;
    parts.push({ t: 'tone', wave: 'sawtooth', f0: hz, f1: hz * 1.35, s: 0.28, g: 0.018, delay: d });
  }
  return parts;
}

/** One guest's thanks when a perfect pour or a dish lands (28 Dec: was a cheerful "hey-ya!"): a grunt, a low "thank you", or a mug knocked on the table. */
export function guestYay(rng: Rng): CuePart[] {
  const kind = Math.min(2, Math.floor(rng() * 3));
  const hz = 165 + rng() * 60;
  if (kind === 0) return [
    { t: 'tone', wave: 'triangle', f0: hz, f1: hz * 0.86, s: 0.2, g: 0.04 },
    { t: 'hiss', s: 0.12, g: 0.01, filter: 'lowpass', freq: 600 },
  ];
  if (kind === 1) return [
    { t: 'tone', wave: 'triangle', f0: hz * 1.2, f1: hz * 1.12, s: 0.1, g: 0.032 },
    { t: 'tone', wave: 'triangle', f0: hz, f1: hz * 0.88, s: 0.18, g: 0.036, delay: 0.12 },
  ];
  return [0, 0.13].flatMap((delay): CuePart[] => [
    { t: 'tone', wave: 'sine', f0: 190, f1: 110, s: 0.07, g: 0.055, delay },
    { t: 'hiss', s: 0.03, g: 0.016, filter: 'lowpass', freq: 1100, at: delay },
  ]);
}

/** A page of the inn's book turned: the sound of an ordinary guide step (28 Dec; bells are for finished quests). */
export function pageTurn(): CuePart[] {
  return [
    { t: 'hiss', s: 0.16, g: 0.03, filter: 'bandpass', freq: 2100, a: 0.06 },
    { t: 'hiss', s: 0.09, g: 0.022, filter: 'bandpass', freq: 1200, a: 0.02, at: 0.15 },
  ];
}

/** The full-house party: a quiet rising three-note flourish (C-E-G-C) with a soft crowd "hooray" under it and a little sparkle on top. */
export function partyCheer(rng: Rng): CuePart[] {
  const notes = [659, 784, 988, 1319];
  const parts: CuePart[] = notes.map((hz, i) => ({ t: 'tone' as const, wave: 'triangle' as const, f0: hz, f1: hz, s: i === 3 ? 0.4 : 0.11, g: 0.03, delay: i * 0.08 }));
  parts.push({ t: 'hiss', s: 0.55, g: 0.035, filter: 'bandpass', freq: 1000, a: 0.14 });
  for (let i = 0; i < 3; i++) {
    const hz = 220 + rng() * 120;
    parts.push({ t: 'tone', wave: 'sawtooth', f0: hz, f1: hz * 1.4, s: 0.35, g: 0.014, delay: 0.05 + i * 0.06 });
  }
  parts.push({ t: 'tone', wave: 'sine', f0: 2637, f1: 2637, s: 0.3, g: 0.018, delay: 0.3 });
  return parts;
}

/** TAVERN 10 DEC TOAST: `n` mugs meet (2..8): glassy clinks a few ms apart (no two the same pitch) over one wooden knock. */
export function toastClink(n: number, rng: Rng): CuePart[] {
  const k = Math.max(2, Math.min(8, Math.round(n)));
  const parts: CuePart[] = [{ t: 'tone', wave: 'sine', f0: 170, f1: 105, s: 0.07, g: 0.05 }];
  for (let i = 0; i < k; i++) {
    const hz = 1900 + rng() * 900;
    const d = i * (0.025 + rng() * 0.02);
    parts.push({ t: 'tone', wave: 'triangle', f0: hz, f1: hz * 0.995, s: 0.14, g: 0.04 / Math.sqrt(k / 2), delay: d });
  }
  return parts;
}

/** TAVERN 10 DEC KITCHEN: a pan on a cooking stove sizzles (a soft high hiss that fades, sometimes a little spit). */
export function sizzle(rng: Rng): CuePart[] {
  const parts: CuePart[] = [{ t: 'hiss', s: 0.45 + rng() * 0.4, g: 0.018 + rng() * 0.01, filter: 'highpass', freq: 3800 + rng() * 1500, a: 0.05 }];
  if (rng() < 0.4) parts.push({ t: 'hiss', s: 0.03, g: 0.03, filter: 'bandpass', freq: 5200, at: 0.1 + rng() * 0.3 });
  return parts;
}

/** TAVERN 10 DEC KITCHEN: a brewing barrel bubbles: one or two low round "blub"s. */
export function bubble(rng: Rng): CuePart[] {
  const n = rng() < 0.5 ? 1 : 2;
  return Array.from({ length: n }, (_, i) => {
    const hz = 140 + rng() * 70;
    return { t: 'tone' as const, wave: 'sine' as const, f0: hz, f1: hz * 1.9, s: 0.07, g: 0.035, delay: i * (0.12 + rng() * 0.1) };
  });
}

/** A soft guest laugh: three falling "ha" pulses. */
export function laugh(rng: Rng): CuePart[] {
  const hz = 240 + rng() * 120;
  return [0, 1, 2].map((i) => ({ t: 'tone' as const, wave: 'triangle' as const, f0: hz * (1 - i * 0.06), f1: hz * (0.9 - i * 0.06), s: 0.09, g: 0.03, delay: i * 0.13 }));
}

/** The tavern-night bell: a struck bell (inharmonic partials, long ring), rung `strikes` times. */
export function nightBell(strikes: number): CuePart[] {
  const parts: CuePart[] = [];
  for (let i = 0; i < strikes; i++) {
    const d = i * 0.55;
    parts.push(
      { t: 'tone', wave: 'sine', f0: 523, f1: 523, s: 1.6, g: 0.045, delay: d },
      { t: 'tone', wave: 'sine', f0: 523 * 2.76, f1: 523 * 2.76, s: 0.9, g: 0.016, delay: d },
      { t: 'tone', wave: 'sine', f0: 523 * 5.4, f1: 523 * 5.4, s: 0.4, g: 0.008, delay: d },
    );
  }
  return parts;
}

/** One fire crackle at the hearth: one to three tiny high noise pops, sometimes a low wood "thup". */
export function fireCrackle(rng: Rng): CuePart[] {
  const parts: CuePart[] = [];
  const pops = 1 + Math.floor(rng() * 3);
  for (let i = 0; i < pops; i++) parts.push({ t: 'hiss', s: 0.02 + rng() * 0.03, g: 0.015 + rng() * 0.015, filter: 'highpass', freq: 2500 + rng() * 2500, at: i * (0.03 + rng() * 0.06) });
  if (rng() < 0.25) parts.push({ t: 'hiss', s: 0.12, g: 0.02, filter: 'lowpass', freq: 300 });
  return parts;
}

/** A swell of table talk (on top of the murmur bed): louder with more guests (crowd 0..1). */
export function chatter(crowd: number, rng: Rng): CuePart[] {
  const c = clamp01(crowd);
  const s = 0.8 + rng() * 0.8;
  return [{ t: 'hiss', s, g: 0.02 + 0.03 * c, filter: 'bandpass', freq: 500 + rng() * 300, a: s * 0.25 }];
}

// ---------- one sound per meaning (27 Dec): an order, the cat, the dog, a broken pot and a thing set down were all the same "pop" ----------

/** A GUEST ORDERS: two knuckles on the table top, the second a touch higher. */
export function orderKnock(rng: Rng): CuePart[] {
  const v = 0.96 + rng() * 0.08;
  return [0, 0.13].flatMap((delay, i): CuePart[] => [
    { t: 'tone', wave: 'triangle', f0: (470 + i * 60) * v, f1: (300 + i * 40) * v, s: 0.06, g: 0.075, delay },
    { t: 'tone', wave: 'sine', f0: 200 * v, f1: 130 * v, s: 0.07, g: 0.06, delay },
  ]);
}

/** THE CAT PURRS: a low rattle of small beats that comes up and dies away, about two thirds of a second. */
export function catPurr(rng: Rng): CuePart[] {
  const hz = 118 + rng() * 14;
  const n = 15;
  return Array.from({ length: n }, (_, i): CuePart => {
    const f = hz * (0.97 + rng() * 0.06);
    return { t: 'tone', wave: 'sawtooth', f0: f * 1.12, f1: f, s: 0.05, g: 0.012 + 0.03 * Math.sin((Math.PI * (i + 1)) / (n + 1)), delay: i * 0.043, a: 0.012 };
  });
}

/** THE DOG ANSWERS: one soft "woof", up and quickly down, with a breath in it. */
export function dogWoof(rng: Rng): CuePart[] {
  const hz = 270 + rng() * 40;
  return [
    { t: 'tone', wave: 'triangle', f0: hz, f1: hz * 1.45, s: 0.07, g: 0.05, a: 0.015 },
    { t: 'tone', wave: 'triangle', f0: hz * 1.45, f1: hz * 0.6, s: 0.16, g: 0.085, delay: 0.04, a: 0.015 },
    { t: 'hiss', s: 0.12, g: 0.06, filter: 'bandpass', freq: 750, a: 0.03 },
  ];
}

/** SOMETHING BREAKS (a pot, bones, a rock): a dry crack and shards that fall dull. `pitch` 0..1 = heavy to light (0.3 = a pot). */
export function shatter(pitch: number, rng: Rng): CuePart[] {
  const v = 2 ** (clamp01(pitch) - 0.3) * (0.95 + rng() * 0.1);
  return [
    { t: 'hiss', s: 0.05, g: 0.085, filter: 'bandpass', freq: 1700 * v },
    { t: 'tone', wave: 'triangle', f0: 540 * v, f1: 300 * v, s: 0.07, g: 0.06 },
    { t: 'tone', wave: 'triangle', f0: 860 * v, f1: 640 * v, s: 0.05, g: 0.032, delay: 0.06 },
    { t: 'tone', wave: 'triangle', f0: 690 * v, f1: 500 * v, s: 0.06, g: 0.026, delay: 0.12 },
    { t: 'hiss', s: 0.06, g: 0.035, filter: 'bandpass', freq: 2300 * v, at: 0.09 },
  ];
}

/** A THING IS SET DOWN: one soft wooden tock. `pitch` 0..1 = heavy to light. */
export function setDown(pitch: number, rng: Rng): CuePart[] {
  const v = 2 ** (clamp01(pitch) * 0.6) * (0.96 + rng() * 0.08);
  return [
    { t: 'tone', wave: 'triangle', f0: 330 * v, f1: 200 * v, s: 0.07, g: 0.075 },
    { t: 'tone', wave: 'sine', f0: 160 * v, f1: 100 * v, s: 0.09, g: 0.07 },
    { t: 'hiss', s: 0.03, g: 0.03, filter: 'lowpass', freq: 1000 },
  ];
}

/** A SEED GOES IN: a hand pats the soil: a soft earthy thump and a short crumble. */
export function plantPat(rng: Rng): CuePart[] {
  const v = 0.95 + rng() * 0.1;
  return [
    { t: 'tone', wave: 'sine', f0: 240 * v, f1: 130 * v, s: 0.09, g: 0.075 },
    { t: 'hiss', s: 0.11, g: 0.055, filter: 'bandpass', freq: 750 * v, a: 0.012 },
    { t: 'tone', wave: 'triangle', f0: 520 * v, f1: 700 * v, s: 0.07, g: 0.03, delay: 0.1 },
  ];
}

/** NOT RIPE YET: a leaf brushed and two short level notes, the second lower ("mm-mm"). */
export function unripeNope(): CuePart[] {
  return [
    { t: 'hiss', s: 0.06, g: 0.03, filter: 'highpass', freq: 3000, a: 0.012 },
    { t: 'tone', wave: 'triangle', f0: 370, f1: 370, s: 0.07, g: 0.055, delay: 0.03 },
    { t: 'tone', wave: 'triangle', f0: 311, f1: 311, s: 0.1, g: 0.055, delay: 0.13 },
  ];
}

/** A SLIME is hit (a wet squeak) or bursts in two (`split`: a second one, lower). */
export function squish(split: boolean, rng: Rng): CuePart[] {
  const hz = 430 + rng() * 60;
  const parts: CuePart[] = [
    { t: 'tone', wave: 'sine', f0: hz, f1: hz * 1.9, s: 0.08, g: 0.055 },
    { t: 'hiss', s: 0.09, g: 0.04, filter: 'lowpass', freq: 1300, a: 0.015 },
  ];
  if (split) parts.push({ t: 'tone', wave: 'sine', f0: hz * 0.7, f1: hz * 1.4, s: 0.1, g: 0.05, delay: 0.09 });
  return parts;
}

/** UI: a soft tick for a button. */
export function uiTick(): CuePart[] {
  return [{ t: 'tone', wave: 'triangle', f0: 1200, f1: 900, s: 0.03, g: 0.05 }];
}

/** UI: a panel opens (rising air) or closes (falling air). */
export function whoosh(open: boolean): CuePart[] {
  return [
    { t: 'hiss', s: 0.12, g: 0.04, filter: 'bandpass', freq: open ? 1800 : 1100, a: 0.03 },
    { t: 'tone', wave: 'triangle', f0: open ? 520 : 760, f1: open ? 780 : 460, s: 0.08, g: 0.04 },
  ];
}

/** A toast: good = a light two-note chime, info = one soft note. */
export function toastChime(tone: 'good' | 'info'): CuePart[] {
  if (tone === 'info') return [{ t: 'tone', wave: 'sine', f0: 988, f1: 988, s: 0.18, g: 0.035 }];
  return [
    { t: 'tone', wave: 'sine', f0: 1319, f1: 1319, s: 0.14, g: 0.027 },
    { t: 'tone', wave: 'sine', f0: 1760, f1: 1760, s: 0.24, g: 0.024, delay: 0.08 },
  ];
}

/** A rank-up or level-up: a short four-note fanfare with a held top note. */
export function fanfare(): CuePart[] {
  const notes = [523, 659, 784, 1047];
  const parts: CuePart[] = notes.map((hz, i) => ({ t: 'tone' as const, wave: 'square' as const, f0: hz, f1: hz, s: i === 3 ? 0.45 : 0.1, g: 0.021, delay: i * 0.09 }));
  parts.push({ t: 'tone', wave: 'triangle', f0: 1047, f1: 1047, s: 0.5, g: 0.036, delay: 0.27 });
  return parts;
}

/** A refused action: a low, short two-step buzz (soft, never harsh). */
export function errorBuzz(): CuePart[] {
  return [
    { t: 'tone', wave: 'square', f0: 196, f1: 185, s: 0.07, g: 0.035 },
    { t: 'tone', wave: 'square', f0: 165, f1: 150, s: 0.1, g: 0.035, delay: 0.08 },
  ];
}

/** Outdoors: a wind gust (low noise that fades). `strength` 0..1. */
export function windGust(strength: number, rng: Rng): CuePart[] {
  const s = 1.6 + rng() * 1.4;
  return [{ t: 'hiss', s, g: 0.025 + 0.03 * clamp01(strength), filter: 'lowpass', freq: 260 + rng() * 260, a: s * 0.4 }];
}

/** Outdoors by day: one bird, two to four quick chirps that slide. */
export function birdChirp(rng: Rng): CuePart[] {
  const base = 2200 + rng() * 1400;
  const n = 2 + Math.floor(rng() * 3);
  const parts: CuePart[] = [];
  for (let i = 0; i < n; i++) {
    const hz = base * (0.92 + rng() * 0.16);
    parts.push({ t: 'tone', wave: 'sine', f0: hz, f1: hz * (rng() < 0.5 ? 1.25 : 0.8), s: 0.06, g: 0.025, delay: i * (0.08 + rng() * 0.05) });
  }
  return parts;
}

/** LW4 lake at night: a frog, two low throaty croaks (a short sine slide with a buzzy square under it). */
export function frogCroak(rng: Rng): CuePart[] {
  const hz = 150 + rng() * 60;
  const n = rng() < 0.5 ? 2 : 3;
  const parts: CuePart[] = [];
  for (let i = 0; i < n; i++) {
    parts.push({ t: 'tone', wave: 'sine', f0: hz, f1: hz * 1.5, s: 0.09, g: 0.03, delay: i * 0.14 });
    parts.push({ t: 'tone', wave: 'square', f0: hz * 0.5, f1: hz * 0.7, s: 0.07, g: 0.008, delay: i * 0.14 });
  }
  return parts;
}

/** ARTIST 18 DEC the guide frog's voice: 'happy' = a quick rising "ribbit" (two bright chirps), 'oops' = one low falling "hrm",
 *  'hello' = a soft rising croak. Quieter than the lake frog (it sits right beside you). */
export function frogVoice(kind: 'happy' | 'oops' | 'hello', rng: Rng): CuePart[] {
  const hz = 210 + rng() * 30;
  if (kind === 'happy') {
    return [
      { t: 'tone', wave: 'sine', f0: hz * 1.3, f1: hz * 2.1, s: 0.07, g: 0.028 },
      { t: 'tone', wave: 'square', f0: hz * 0.65, f1: hz, s: 0.06, g: 0.006 },
      { t: 'tone', wave: 'sine', f0: hz * 1.6, f1: hz * 2.6, s: 0.08, g: 0.026, delay: 0.1 },
      { t: 'tone', wave: 'square', f0: hz * 0.8, f1: hz * 1.3, s: 0.06, g: 0.005, delay: 0.1 },
    ];
  }
  if (kind === 'oops') {
    return [
      { t: 'tone', wave: 'sine', f0: hz * 0.9, f1: hz * 0.6, s: 0.16, g: 0.026 },
      { t: 'tone', wave: 'square', f0: hz * 0.45, f1: hz * 0.3, s: 0.14, g: 0.006 },
    ];
  }
  return [
    { t: 'tone', wave: 'sine', f0: hz, f1: hz * 1.45, s: 0.11, g: 0.022 },
    { t: 'tone', wave: 'square', f0: hz * 0.5, f1: hz * 0.72, s: 0.09, g: 0.005 },
  ];
}

/** LW4 coast by day: one gull, a thin falling cry with a second shorter one. */
export function gullCry(rng: Rng): CuePart[] {
  const hz = 1500 + rng() * 400;
  return [
    { t: 'tone', wave: 'triangle', f0: hz * 0.8, f1: hz * 1.2, s: 0.12, g: 0.02 },
    { t: 'tone', wave: 'triangle', f0: hz * 1.25, f1: hz * 0.7, s: 0.3, g: 0.02, delay: 0.12 },
    { t: 'tone', wave: 'triangle', f0: hz * 1.1, f1: hz * 0.65, s: 0.2, g: 0.012, delay: 0.5 },
  ];
}

/** FV10 crows on the field: two or three hoarse "kraa"s (a falling sawtooth through a rasp) and a flutter of wings taking off. */
export function crowCaw(rng: Rng): CuePart[] {
  const n = 2 + Math.floor(rng() * 2);
  const out: CuePart[] = [{ t: 'hiss', s: 0.35, g: 0.014, filter: 'bandpass', freq: 1800 + rng() * 600, a: 0.05 }];
  for (let i = 0; i < n; i++) {
    const hz = 520 + rng() * 120;
    const at = 0.05 + i * (0.22 + rng() * 0.08);
    out.push({ t: 'tone', wave: 'sawtooth', f0: hz, f1: hz * 0.72, s: 0.16, g: 0.016, delay: at });
    out.push({ t: 'hiss', s: 0.14, g: 0.01, filter: 'bandpass', freq: 1100 + rng() * 300, at });
  }
  return out;
}

/** LW4 mill: a slow wooden creak (a rough saw sliding down) and a soft thump of the sail beam. */
export function millCreak(rng: Rng): CuePart[] {
  const hz = 95 + rng() * 30;
  return [
    { t: 'tone', wave: 'sawtooth', f0: hz * 1.6, f1: hz, s: 0.5, g: 0.012 },
    { t: 'hiss', s: 0.45, g: 0.012, filter: 'bandpass', freq: 700 + rng() * 300, a: 0.15 },
    { t: 'tone', wave: 'sine', f0: 70, f1: 55, s: 0.14, g: 0.03, delay: 0.55 },
  ];
}

/** MINE and CRYPT: a drop falls far away and rings twice off the rock. */
export function caveDrip(rng: Rng): CuePart[] {
  const hz = 1100 + rng() * 700;
  return [0, 0.19, 0.38].map((delay, i) => ({ t: 'tone' as const, wave: 'sine' as const, f0: hz, f1: hz * 0.62, s: 0.07 + i * 0.03, g: 0.018 / 2.2 ** i, delay }));
}

/** DEEP MINE: the rock shifts far off, a long low grumble. */
export function deepRumble(rng: Rng): CuePart[] {
  const hz = 62 + rng() * 16;
  return [
    { t: 'hiss', s: 1.1, g: 0.035, filter: 'lowpass', freq: 170, a: 0.35 },
    { t: 'tone', wave: 'triangle', f0: hz * 1.2, f1: hz, s: 1.2, g: 0.022, delay: 0.1, a: 0.3 },
  ];
}

/** LW4 standing stones: a low humming chord that swells and fades (fifth apart, slow). */
export function stoneHum(rng: Rng): CuePart[] {
  const hz = 110 * (rng() < 0.5 ? 1 : 1.125);
  return [
    { t: 'tone', wave: 'sine', f0: hz, f1: hz, s: 2.4, g: 0.02, a: 0.9 },
    { t: 'tone', wave: 'sine', f0: hz * 1.5, f1: hz * 1.5, s: 2.2, g: 0.012, delay: 0.2, a: 0.8 },
  ];
}

/** Outdoors by night: a cricket, a burst of three very short high pulses. */
export function cricket(rng: Rng): CuePart[] {
  const hz = 3100 + rng() * 300;
  return [0, 1, 2].map((i) => ({ t: 'tone' as const, wave: 'sine' as const, f0: hz, f1: hz, s: 0.03, g: 0.011, delay: i * 0.045 }));
}

// ---------- C3 TOY BLOCKS (shared/src/toyBlocks.ts) ----------

/** SONG BLOCK: one wooden-key note at `hz` (a soft marimba: the note, a short bright overtone, a low body). */
export function songChime(hz: number): CuePart[] {
  return [
    { t: 'tone', wave: 'sine', f0: hz, f1: hz, s: 0.55, g: 0.055 },
    { t: 'tone', wave: 'triangle', f0: hz * 4, f1: hz * 4, s: 0.09, g: 0.01 },
    { t: 'tone', wave: 'sine', f0: hz * 0.5, f1: hz * 0.5, s: 0.18, g: 0.015 },
  ];
}

/** SPRING CUSHION: a soft "boing" that bends up more for a higher throw (apex in blocks). */
export function springBoing(apex: number): CuePart[] {
  const top = 220 * (1.4 + Math.min(4, Math.max(0, apex)) * 0.18);
  return [
    { t: 'tone', wave: 'sine', f0: 150, f1: top, s: 0.26, g: 0.12 },
    { t: 'tone', wave: 'triangle', f0: 75, f1: top / 2, s: 0.18, g: 0.05 },
    { t: 'hiss', s: 0.05, g: 0.03, filter: 'lowpass', freq: 600 },
  ];
}

/** D7 TOY DOOR: opening = a short wooden creak that bends up; shutting = a soft knock (a low thud and a click of the latch). */
export function toyDoor(open: boolean): CuePart[] {
  if (open) {
    return [
      { t: 'tone', wave: 'sawtooth', f0: 180, f1: 260, s: 0.22, g: 0.018 },
      { t: 'hiss', s: 0.18, g: 0.015, filter: 'bandpass', freq: 1400 },
    ];
  }
  return [
    { t: 'tone', wave: 'sine', f0: 140, f1: 90, s: 0.12, g: 0.09 },
    { t: 'hiss', s: 0.03, g: 0.04, filter: 'bandpass', freq: 2200, at: 0.05 },
  ];
}

/** D7 KICK BALL: a soft leather thump, then a short rolling rumble that lasts longer the farther it rolls (cells 0 = only a dull bump). */
export function ballKick(cells: number): CuePart[] {
  const parts: CuePart[] = [
    { t: 'tone', wave: 'sine', f0: 210, f1: 120, s: 0.09, g: 0.1 },
    { t: 'hiss', s: 0.03, g: 0.04, filter: 'lowpass', freq: 900 },
  ];
  if (cells > 0) parts.push({ t: 'hiss', s: 0.12 + 0.1 * Math.min(4, cells), g: 0.02, filter: 'lowpass', freq: 380, at: 0.06 });
  return parts;
}

/** FV18 RIPE CHIME: a plant you can see just ripened. Two soft rising bell notes, quieter than the call bell. */
export function ripeChime(): CuePart[] {
  return [
    { t: 'tone', wave: 'sine', f0: 1175, f1: 1175, s: 0.32, g: 0.021 },
    { t: 'tone', wave: 'sine', f0: 1568, f1: 1568, s: 0.4, g: 0.018, delay: 0.09 },
    { t: 'tone', wave: 'triangle', f0: 3136, f1: 3136, s: 0.1, g: 0.005, delay: 0.09 },
  ];
}

/** CALL BELL: one bright "ding" of a counter bell (higher and shorter than the night bell). */
export function callBellDing(): CuePart[] {
  return [
    { t: 'tone', wave: 'sine', f0: 1318, f1: 1318, s: 0.9, g: 0.024 },
    { t: 'tone', wave: 'sine', f0: 1318 * 2.76, f1: 1318 * 2.76, s: 0.35, g: 0.007 },
    { t: 'tone', wave: 'triangle', f0: 2600, f1: 2200, s: 0.03, g: 0.015 },
  ];
}
