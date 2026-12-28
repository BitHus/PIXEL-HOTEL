import { describe, expect, it } from 'vitest';
import { loudness } from '../../audio/loudnessMeter.ts';
import { actCue } from './actionCues3d.ts';
import { plantPat, uiTick, unripeNope, type CuePart } from './cues3d.ts';
import { MINE_GAP_MS, MINE_TOAST, mineCue, type MineCue } from './mineCues3d.ts';

const mid = (): number => 0.5;
const db = (parts: readonly CuePart[]): number => loudness(parts) - loudness(uiTick());
const KINDS = Object.keys(MINE_GAP_MS) as MineCue[];
/** The highest note: where a lantern's pitch sits. */
const tones = (k: MineCue, share = 0): { f0: number; f1: number } => mineCue(k, mid, share).find((p) => p.t === 'tone') as { f0: number; f1: number };

describe('mine cues', () => {
  it('each sounds different, is heard and is never louder than a reward', () => {
    expect(new Set(KINDS.map((k) => JSON.stringify(mineCue(k, mid)))).size).toBe(KINDS.length);
    for (const k of KINDS) {
      expect(db(mineCue(k, mid)), k).toBeGreaterThan(-3);
      expect(db(mineCue(k, mid)), k).toBeLessThan(12);
    }
  });
  it('a lantern going on rises, going off falls, and more lanterns sound higher', () => {
    expect(tones('lanternOn').f1).toBeGreaterThan(tones('lanternOn').f0);
    expect(tones('lanternOff').f1).toBeLessThan(tones('lanternOff').f0);
    expect(tones('lanternOn', 1).f0).toBeGreaterThan(tones('lanternOn', 0).f0 * 1.3);
  });
});

describe('the toast a mine cue speaks for', () => {
  it('is its own and never another warning', () => {
    for (const k of KINDS) {
      for (const other of ['Too far', 'Gas! Step away!', 'Too hard: mithril needs a steel pickaxe. Bram forges one at The Square Anvil.', 'Bag full: that one stays on the ground.']) expect(MINE_TOAST[k].test(other), `${k} ${other}`).toBe(false);
    }
    expect(MINE_TOAST.chestLocked.test("The miners' chest is locked. Light every lantern first.")).toBe(true);
    expect(MINE_TOAST.drink.test('+12 hp')).toBe(true);
  });
});

describe('planting, unripe and the knife', () => {
  it('are their own sounds at everyday strength', () => {
    const all = [plantPat(mid), unripeNope(), actCue('knife', mid), actCue('axe', mid)];
    expect(new Set(all.map((p) => JSON.stringify(p))).size).toBe(all.length);
    for (const p of all) {
      expect(db(p)).toBeGreaterThan(-6);
      expect(db(p)).toBeLessThan(7);
    }
  });
});
