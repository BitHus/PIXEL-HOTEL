// 3.1 TRIP LINE + EXIT CARD: the card keeps the goal picked at entry and words the exit and result lines.
import type { RunBag, RunResult } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { tripCard, tripEntryLine } from './tripCard3d.ts';

const p = { materials: { copper_bar: 2, copper_ore: 3 }, gear: [], unlockedStyles: [] };
const ore = (qty: number): RunBag => ({ slots: [{ kind: 'material', id: 'copper_ore', qty }], gold: 0, gems: 0 });

describe('tripCard', () => {
  it('entry line and HUD line name the goal', () => {
    expect(tripEntryLine(p, 'mine')).toBe('Aim: Copper sword: 3 of 4 bars.');
    expect(tripCard(p, 'mine').hudLine()).toBe('Goal: Copper sword: 3 of 4 bars');
  });

  it('exit notes count the bag and give its worth', () => {
    const notes = tripCard(p, 'mine').exitNotes(ore(3));
    expect(notes[0]).toBe('For: Copper sword: all 4 bars, forge it at home (+1 this trip)');
    expect(notes[1]).toBe('This bag is worth about 18 coins cooked or forged.');
  });

  it('hudUpdate only redraws when the bag changes', () => {
    const card = tripCard(p, 'mine');
    const seen: (string | null)[] = [];
    card.hudUpdate(ore(1), (t) => seen.push(t));
    card.hudUpdate(ore(1), (t) => seen.push(t));
    card.hudUpdate(ore(3), (t) => seen.push(t));
    expect(seen.length).toBe(2);
  });

  it('result notes: lost worth only on death', () => {
    const empty: RunBag = { slots: [], gold: 0, gems: 0 };
    const dead = { status: 'dead', banked: empty, lost: ore(6) } as unknown as RunResult;
    const notes = tripCard(p, 'mine').resultNotes(dead);
    expect(notes).toContain('Lost: worth about 36 coins cooked or forged.');
    const left = { status: 'left', banked: ore(6), lost: empty } as unknown as RunResult;
    expect(tripCard(p, 'mine').resultNotes(left).some((n) => n.startsWith('Lost'))).toBe(false);
  });
});
