import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { TOWN_IDLE_TALK_PCT } from './config.ts';
import { blockedWords } from './net/chatFilter.ts';
import { createNewPlayer } from './newPlayer.ts';
import { PARK_LINES, parkIdleLine, parkTapLine, type ParkTalkStop } from './parkTalk.ts';
import { TOWN_TALK_LINES, townTalkFacts } from './townTalk.ts';

const STOPS: ParkTalkStop[] = ['pier', 'bench', 'stroll'];
const all = (): string[] => [...PARK_LINES.pier, ...PARK_LINES.bench, ...PARK_LINES.stroll, ...PARK_LINES.fire, ...PARK_LINES.tap];

describe('park talk data', () => {
  it('every kind has lines; short, plain, no pressure, no money words, no bad words', () => {
    for (const s of STOPS) expect(PARK_LINES[s].length, s).toBeGreaterThanOrEqual(4);
    expect(PARK_LINES.tap.length).toBeGreaterThanOrEqual(4);
    for (const l of all()) {
      expect(l.length, l).toBeLessThanOrEqual(70);
      expect(l.trim(), l).toBe(l);
      expect(blockedWords(l), l).toEqual([]);
    }
    const text = all().join(' ').toLowerCase();
    for (const bad of ['last chance', 'today only', 'hurry', 'sold out', '% off', 'discount', 'sale', 'limited', 'ends soon', "don't miss", 'buy', 'cheap', 'deal', 'gem', 'gold', 'coin', 'price', 'streak'])
      expect(text.includes(bad), bad).toBe(false);
  });
});

describe('park idle lines', () => {
  it('the same inputs give the same line, and the line belongs to its kind of stop', () => {
    fc.assert(
      fc.property(fc.nat(5000), fc.nat(2), fc.nat(200), fc.constantFrom(...STOPS), (day, who, n, stop) => {
        const a = parkIdleLine(day, who, n, stop);
        expect(parkIdleLine(day, who, n, stop)).toBe(a);
        if (a !== null) expect(PARK_LINES[stop]).toContain(a);
      }),
    );
  });

  it('most stops stay quiet (about TOWN_IDLE_TALK_PCT of them talk)', () => {
    let said = 0;
    const N = 3000;
    for (let i = 0; i < N; i++) if (parkIdleLine(400 + (i % 30), i % 3, i, STOPS[i % 3]!) !== null) said++;
    const pct = (said / N) * 100;
    expect(pct).toBeGreaterThan(TOWN_IDLE_TALK_PCT - 8);
    expect(pct).toBeLessThan(TOWN_IDLE_TALK_PCT + 8);
  });
});

describe('park tap lines', () => {
  const facts = townTalkFacts(createNewPlayer(undefined, 1_000), 2_000);

  it('without facts: always a park line, never the last one twice', () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const a = parkTapLine(null, seed);
        expect(a.id.startsWith('park:')).toBe(true);
        expect(PARK_LINES.tap).toContain(a.text);
        expect(parkTapLine(null, seed, a.id).id).not.toBe(a.id);
      }),
    );
  });

  it('with facts: a mix of park lines and lines about you, filled in (no {slot} left)', () => {
    let park = 0;
    let you = 0;
    for (let seed = 0; seed < 400; seed++) {
      const l = parkTapLine(facts, seed);
      expect(l.text).not.toMatch(/[{}]/);
      if (l.id.startsWith('park:')) park++;
      else {
        expect(TOWN_TALK_LINES.some((t) => t.id === l.id)).toBe(true);
        you++;
      }
    }
    expect(park).toBeGreaterThan(120);
    expect(you).toBeGreaterThan(120);
  });

  it('never repeats the last line (both kinds)', () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const a = parkTapLine(facts, seed);
        expect(parkTapLine(facts, seed, a.id).id).not.toBe(a.id);
      }),
    );
  });
});
