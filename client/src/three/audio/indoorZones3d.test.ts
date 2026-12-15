import { describe, expect, it } from 'vitest';
import { AmbienceClock, cuesFor } from './ambience3d.ts';
import { INDOOR_BEDS, indoorCues, indoorZoneAt, zoneCrowd, type IndoorRect } from './indoorZones3d.ts';
import { ZoneHold, ZONE_HOLD_MS } from './soundZone3d.ts';

const rects: IndoorRect[] = [
  { zone: 'kitchen', x0: 7, y0: 0, x1: 10, y1: 3 },
  { zone: 'brewhouse', x0: 0, y0: 0, x1: 3, y1: 3 },
];

describe('D19 indoor zone beds', () => {
  it('finds the zone of a cell, null (the hall) elsewhere', () => {
    expect(indoorZoneAt(rects, 8.4, 1.2)).toBe('kitchen');
    expect(indoorZoneAt(rects, 0, 0)).toBe('brewhouse');
    expect(indoorZoneAt(rects, 10, 1)).toBeNull(); // x1 exclusive
    expect(indoorZoneAt(rects, 5, 5)).toBeNull();
  });
  it('kitchen sizzles and burbles while cooking, only embers when idle; brewhouse bubbles only while brewing', () => {
    expect(indoorCues('kitchen', { cooking: true, brewing: false })).toContain('pot');
    expect(indoorCues('kitchen', { cooking: false, brewing: true })).toEqual(['embers']);
    expect(indoorCues('brewhouse', { cooking: false, brewing: true })).toContain('bubble');
    expect(indoorCues('brewhouse', undefined)).not.toContain('bubble');
  });
  it('the hall (or no zone) keeps exactly today\'s tavern cues', () => {
    const s = { scene: 'tavern' as const, crowd: 0.5, night: false, kitchen: { cooking: true, brewing: false } };
    expect(cuesFor({ ...s, indoor: 'hall' })).toEqual(cuesFor(s));
    expect(cuesFor({ ...s, indoor: null })).toEqual(cuesFor(s));
    expect(cuesFor({ ...s, indoor: 'kitchen' })).toEqual(indoorCues('kitchen', s.kitchen));
  });
  it('the murmur is softer away from the hall', () => {
    expect(zoneCrowd(null, 0.8)).toBe(0.8);
    expect(zoneCrowd('hall', 0.8)).toBe(0.8);
    expect(zoneCrowd('kitchen', 0.8)).toBeCloseTo(0.8 * INDOOR_BEDS.kitchen.crowdScale);
    expect(zoneCrowd('brewhouse', 0.8)).toBeLessThan(zoneCrowd('kitchen', 0.8));
  });
  it('ZoneHold works for indoor zones (no flapping on an edge)', () => {
    const h = new ZoneHold<'hall' | 'kitchen' | 'brewhouse'>();
    expect(h.update('kitchen', 0)).toBeNull();
    expect(h.update('kitchen', ZONE_HOLD_MS)).toBe('kitchen');
    expect(h.update(null, ZONE_HOLD_MS + 100)).toBe('kitchen');
  });
  it('the clock plays the new cues in a zone', () => {
    const c = new AmbienceClock();
    const due = new Set<string>();
    for (let i = 0; i < 400; i++) for (const q of c.tick({ scene: 'tavern', crowd: 0, night: false, indoor: 'brewhouse', kitchen: { cooking: false, brewing: true } }, 100, Math.random)) due.add(q);
    expect(due.has('bubble')).toBe(true);
    expect(due.has('drip')).toBe(true);
    expect(due.has('crackle')).toBe(false);
  });
});
