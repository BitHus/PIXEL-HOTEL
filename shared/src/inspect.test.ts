import { describe, expect, it } from 'vitest';
import { inspectCard, INSPECT_MAX_LINES, patienceWords, timeLeftText, type InspectThing } from './inspect.ts';
import { comfortLine } from './seatComfort.ts';
import { CROP_TYPES } from './materials.ts';

const crop = CROP_TYPES[0]!;
const things: InspectThing[] = [
  { kind: 'item', id: 'stove' },
  { kind: 'item', id: 'tap_stand', copies: 2 },
  { kind: 'item', id: crop.id },
  { kind: 'item', id: crop.seed },
  { kind: 'block', id: 'dirt', stack: 2 },
  { kind: 'plant', seed: crop.seed, readyInMs: 80_000 },
  { kind: 'seat', typeId: 'bar_stool', comfort: 9 },
  { kind: 'guest', order: { item: crop.id, price: 8 }, patienceFrac: 0.5, craved: true, wish: 'a quiet corner' },
  { kind: 'door', label: 'Garden door' },
];

describe('inspectCard', () => {
  it('every kind gives a title and 1 to max lines', () => {
    for (const t of things) {
      const c = inspectCard(t, { madeFrom: () => ['a', 'b', 'c', 'd'], foundIn: () => ['x', 'y', 'z'] });
      expect(c, JSON.stringify(t)).not.toBeNull();
      expect(c!.title.length).toBeGreaterThan(0);
      expect(c!.lines.length).toBeGreaterThanOrEqual(1);
      expect(c!.lines.length).toBeLessThanOrEqual(INSPECT_MAX_LINES);
    }
  });
  it('is read-only: the input is not changed', () => {
    for (const t of things) {
      const before = JSON.stringify(t);
      inspectCard(t);
      expect(JSON.stringify(t)).toBe(before);
    }
  });
  it('the plant time is the time passed in', () => {
    const c = inspectCard({ kind: 'plant', seed: crop.seed, readyInMs: 80_000 })!;
    expect(c.lines[0]!.text).toBe('Ripe in 1 min 20 s');
    expect(inspectCard({ kind: 'plant', seed: crop.seed, readyInMs: 0 })!.lines[0]!.tone).toBe('good');
  });
  it('the seat line equals comfortLine', () => {
    expect(inspectCard({ kind: 'seat', typeId: 'bar_stool', comfort: 9 })!.lines[0]!.text).toBe(comfortLine(9));
  });
  it('a guest card shows no tolerance and says patience in words', () => {
    const c = inspectCard({ kind: 'guest', order: { item: crop.id, price: 8 }, patienceFrac: 0.1 })!;
    const text = JSON.stringify(c).toLowerCase();
    expect(text).not.toContain('toleran');
    expect(c.lines.find((l) => l.label === 'Mood')!.text).toBe('About to leave');
    expect(patienceWords(0.9).text).toBe('Happy to wait');
    expect(patienceWords(0.4).text).toBe('Getting restless');
  });
  it('unknown things give null', () => {
    expect(inspectCard({ kind: 'item', id: 'no_such_thing' })).toBeNull();
    expect(inspectCard({ kind: 'block', id: 'no_such_block' })).toBeNull();
    expect(inspectCard({ kind: 'seat', typeId: 'no_such', comfort: 1 })).toBeNull();
  });
  it('time text', () => {
    expect(timeLeftText(45_000)).toBe('45 s');
    expect(timeLeftText(3_600_000)).toBe('1 h');
  });
});
