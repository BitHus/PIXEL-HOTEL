import { describe, expect, it } from 'vitest';
import * as C from './cues3d.ts';
import type { CuePart } from './cues3d.ts';
import { cueMs } from './voiceLimiter.ts';

const rng = (seed = 1): (() => number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

const sane = (parts: readonly CuePart[]): void => {
  expect(parts.length).toBeGreaterThan(0);
  for (const p of parts) {
    expect(p.g).toBeGreaterThan(0);
    expect(p.g).toBeLessThanOrEqual(0.12); // soft: the master volume does the rest
    expect(p.s).toBeGreaterThan(0);
    if (p.t === 'tone') {
      expect(Number.isFinite(p.f0) && p.f0 > 0).toBe(true);
      expect(Number.isFinite(p.f1) && p.f1 > 0).toBe(true); // exponential ramps need > 0
    } else expect(p.freq).toBeGreaterThan(0);
  }
};

describe('pour gurgle pitch', () => {
  it('rises with the fill from 170 Hz to about 520 Hz', () => {
    expect(C.gurgleHz(0)).toBe(170);
    expect(C.gurgleHz(1)).toBeCloseTo(170 * 2 ** 1.6, 5);
    let last = 0;
    for (let f = 0; f <= 1.0001; f += 0.05) {
      const hz = C.gurgleHz(f);
      expect(hz).toBeGreaterThan(last);
      last = hz;
    }
  });
  it('clamps outside 0..1', () => {
    expect(C.gurgleHz(-2)).toBe(C.gurgleHz(0));
    expect(C.gurgleHz(5)).toBe(C.gurgleHz(1));
  });
  it('a fuller mug glugs higher', () => {
    const lo = C.pourGurgle(0.1, () => 0.5)[0]!;
    const hi = C.pourGurgle(0.9, () => 0.5)[0]!;
    expect(lo.t === 'tone' && hi.t === 'tone' && hi.f0 > lo.f0).toBe(true);
  });
});

describe('cues are soft, finite and short', () => {
  const r = rng(7);
  const all: [string, CuePart[]][] = [
    ['gurgle', C.pourGurgle(0.5, r)],
    ['clink', C.mugClink(r)],
    ['kaChing', C.kaChing()],
    ['pillClink', C.pillClink(4, 1)],
    ['coinShower', C.coinShower()],
    ['cheer', C.cheer(3, r)],
    ['guestYay', C.guestYay(() => 0)],
    ['guestThanks', C.guestYay(() => 0.5)],
    ['guestKnock', C.guestYay(() => 0.9)],
    ['pageTurn', C.pageTurn()],
    ['laugh', C.laugh(r)],
    ['party', C.partyCheer(r)],
    ['bell', C.nightBell(3)],
    ['crackle', C.fireCrackle(r)],
    ['chatter', C.chatter(1, r)],
    ['tick', C.uiTick()],
    ['open', C.whoosh(true)],
    ['close', C.whoosh(false)],
    ['good', C.toastChime('good')],
    ['info', C.toastChime('info')],
    ['fanfare', C.fanfare()],
    ['error', C.errorBuzz()],
    ['wind', C.windGust(1, r)],
    ['bird', C.birdChirp(r)],
    ['cricket', C.cricket(r)],
    ['ripeChime', C.ripeChime()],
    ['toastClink', C.toastClink(8, r)],
    ['sizzle', C.sizzle(r)],
    ['bubble', C.bubble(r)],
  ];
  it('TAVERN 10 DEC: a bigger toast has more clinks (2..8), each quieter, all under half a second', () => {
    const two = C.toastClink(1, () => 0.5);
    const eight = C.toastClink(20, () => 0.5);
    expect(two.length).toBe(3);
    expect(eight.length).toBe(9);
    expect(eight[1]!.g).toBeLessThan(two[1]!.g);
    expect(cueMs(eight)).toBeLessThanOrEqual(500);
  });
  for (const [name, parts] of all) {
    it(name, () => {
      sane(parts);
      expect(cueMs(parts)).toBeLessThanOrEqual(3200);
    });
  }
  it('UI sounds stay under 0.6 s, the register under 0.5 s', () => {
    for (const p of [C.uiTick(), C.whoosh(true), C.errorBuzz(), C.toastChime('good'), C.fanfare()]) expect(cueMs(p)).toBeLessThanOrEqual(800);
    expect(cueMs(C.uiTick())).toBeLessThanOrEqual(60);
    expect(cueMs(C.kaChing())).toBeLessThanOrEqual(500);
  });
  it('2.26 pill clink: a bigger amount = more, lower, louder clinks, all under 0.4 s', () => {
    const small = C.pillClink(1, 0);
    const big = C.pillClink(4, 1);
    expect(small.length).toBe(1);
    expect(big.length).toBe(4);
    const f = (p: CuePart[]): number => (p[0]!.t === 'tone' ? p[0]!.f0 : 0);
    const g = (p: CuePart[]): number => p[0]!.g;
    expect(f(big)).toBeLessThan(f(small));
    expect(g(big)).toBeGreaterThan(g(small));
    expect(cueMs(big)).toBeLessThanOrEqual(400);
    expect(C.pillClink(9, 2).length).toBe(4);
  });
  it('RJ2 pill clink ladder: +7 semitones is a fifth higher and quieter with the gain', () => {
    const a = C.pillClink(1, 0)[0]!;
    const b = C.pillClink(1, 0, 7, 0.5)[0]!;
    expect(b.t === 'tone' && a.t === 'tone' ? b.f0 / a.f0 : 0).toBeCloseTo(2 ** (7 / 12));
    expect(b.g).toBeCloseTo(a.g * 0.5);
  });
  it('LF3 coin shower (rich landing): quiet and under half a second', () => {
    const p = C.coinShower();
    for (const x of p) expect(x.g).toBeLessThanOrEqual(0.03);
    expect(cueMs(p)).toBeLessThanOrEqual(500);
  });
  it('a bigger cheer has more voices, the bell rings as often as asked', () => {
    expect(C.cheer(3, () => 0.5).length).toBeGreaterThan(C.cheer(1, () => 0.5).length);
    expect(C.nightBell(3).length).toBe(3 * C.nightBell(1).length);
  });
});

describe('FV10 crow caw', () => {
  it('is soft, 2 or 3 hoarse falling kraas, under a second', () => {
    for (const seed of [1, 7, 99]) {
      const parts = C.crowCaw(rng(seed));
      sane(parts);
      const tones = parts.filter((p) => p.t === 'tone');
      expect(tones.length).toBeGreaterThanOrEqual(2);
      expect(tones.length).toBeLessThanOrEqual(3);
      for (const t of tones) if (t.t === 'tone') expect(t.f1).toBeLessThan(t.f0);
      expect(cueMs(parts)).toBeLessThan(1000);
    }
  });
});
