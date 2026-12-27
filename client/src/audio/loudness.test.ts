import { describe, expect, it } from 'vitest';
import { actCue } from '../three/audio/actionCues3d.ts';
import { barrelReady, buyChime, pickupClink, questDone, stoveReady } from '../three/audio/eventCues3d.ts';
import { BASE, blockVoice, type BlockMaterial } from '../three/audio/blockVoice.ts';
import * as C from '../three/audio/cues3d.ts';
import { fightCue, rankBangCue } from '../three/audio/feelCues3d.ts';
import { landedFlourish } from '../three/audio/fishCues3d.ts';
import { footstep, STEP_SOUND, type Surface } from '../three/audio/surfaces3d.ts';
import { surfWash } from '../three/audio/townCues.ts';
import { baseParts } from './baseSounds.ts';
import { loudness, render } from './loudnessMeter.ts';
import type { SoundName, SoundPart } from './sound.ts';
import { MIN_GAP_MS } from './sound.ts';

// THE LOUDNESS RULE (vault 'Geluid en muziek'): dB against a button tick. Steps -6..0, everyday actions up to +6, rewards up to +12, danger
// +10..+14, nothing above. What sounds often must be softer. Half a dB to one dB of play for the meter.
const mid = (): number => 0.5;
const flat = { pitch: 1, vol: 1 };
const tick = loudness(C.uiTick());
const db = (parts: readonly SoundPart[]): number => loudness(parts) - tick;

describe('the meter', () => {
  it('a 1 kHz tone is 3 dB under its peak; half the gain is 6 dB less; the ear hardly hears 60 Hz', () => {
    const at = (hz: number, g: number): number => loudness([{ t: 'tone', wave: 'sine', f0: hz, f1: hz, s: 1, g, a: 0.9 }]);
    expect(at(1000, 0.1) - at(1000, 0.05)).toBeCloseTo(6, 0);
    expect(at(1000, 0.1)).toBeGreaterThan(-26);
    expect(at(1000, 0.1)).toBeLessThan(-22);
    expect(at(1000, 0.1) - at(60, 0.1)).toBeGreaterThan(20);
  });
});

describe('old and new sounds are one set', () => {
  it('nothing is louder than danger', () => {
    for (const n of Object.keys(MIN_GAP_MS) as SoundName[]) expect(db(baseParts(n, 'legendary', 0.5)), n).toBeLessThanOrEqual(12);
    for (const m of Object.keys(BASE) as BlockMaterial[]) for (const k of ['hit', 'break', 'place'] as const) expect(db(blockVoice(m, k, 1, flat)), `${m} ${k}`).toBeLessThanOrEqual(10);
  });
  it('what you hear all evening stays between -6 and +7', () => {
    const often: Record<string, readonly SoundPart[]> = {
      order: C.orderKnock(mid), place: C.setDown(0, mid), break: C.shatter(0.3, mid), purr: C.catPurr(mid), woof: C.dogWoof(mid), squish: C.squish(true, mid),
      pay: C.kaChing(), gems: C.pillClink(4, 1), serve: C.mugClink(mid), counterBell: C.callBellDing(), ripe: C.ripeChime(), toast: C.toastChime('good'),
      pickup: pickupClink('common', 0), buy: buyChime(), stove: stoveReady(), barrel: barrelReady(),
      coin: baseParts('coin'), pop: baseParts('pop'), collect: baseParts('collect'), arrive: baseParts('arrive'), clink: baseParts('clink'), hit: baseParts('hit'), confirm: baseParts('confirm'),
    };
    for (const [name, parts] of Object.entries(often)) {
      expect(db(parts), name).toBeGreaterThan(-6);
      expect(db(parts), name).toBeLessThan(7);
    }
  });
  it('steps are heard on every ground and never beat an action', () => {
    for (const s of Object.keys(STEP_SOUND) as Surface[]) {
      expect(db(footstep(s, false, mid)), s).toBeGreaterThan(-7);
      expect(db(footstep(s, false, mid)), s).toBeLessThan(0);
    }
  });
  it('a reward stands out, danger more than your own blow', () => {
    for (const p of [questDone(), landedFlourish('rare'), rankBangCue('legendary'), C.fanfare()]) {
      expect(db(p)).toBeGreaterThan(6);
      expect(db(p)).toBeLessThan(12.5);
    }
    for (const k of ['slam', 'caveIn'] as const) {
      expect(db(actCue(k, mid)), k).toBeGreaterThan(9.5);
      expect(db(actCue(k, mid)), k).toBeLessThan(14);
      expect(db(actCue(k, mid)), k).toBeGreaterThan(db(fightCue('finisher')));
    }
  });
});

describe('noise starts', () => {
  /** The share of its loudest 20 ms a sound has in its first 20 ms. */
  const start = (parts: readonly SoundPart[]): number => {
    const x = render(parts);
    const n = 960;
    const e: number[] = [];
    for (let i = 0; i + n <= x.length; i += n) e.push(Math.sqrt(x.slice(i, i + n).reduce((s, v) => s + v * v, 0) / n));
    return e[0]! / Math.max(...e);
  };
  it('wind, surf and talk swell; a blow does not', () => {
    for (const p of [C.windGust(0.5, mid), surfWash(1, mid), C.chatter(1, mid)]) expect(start(p)).toBeLessThan(0.25);
    expect(start(actCue('axe', mid))).toBeGreaterThan(0.9);
  });
  it('no noise begins at full strength: the first sample is silent', () => {
    expect(Math.abs(render(footstep('stone', false, mid))[0]!)).toBeLessThan(0.001);
  });
});

describe('one sound per meaning', () => {
  it('order, cat, dog, break, place and slime are all different, and none is the old pop', () => {
    const all = [C.orderKnock(mid), C.catPurr(mid), C.dogWoof(mid), C.shatter(0.3, mid), C.setDown(0, mid), C.squish(false, mid), C.squish(true, mid), baseParts('pop')];
    expect(new Set(all.map((p) => JSON.stringify(p))).size).toBe(all.length);
  });
  it('the pitch counts: a light thing breaks higher than a heavy one', () => {
    const top = (p: number): number => Math.max(...C.shatter(p, mid).flatMap((x) => (x.t === 'tone' ? [x.f0] : [])));
    expect(top(1)).toBeGreaterThan(top(0.2) * 1.4);
  });
});
