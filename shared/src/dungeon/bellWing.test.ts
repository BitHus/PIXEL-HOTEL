import { describe, expect, it } from 'vitest';
import { offerWing, stepWing, wingDoors, WING_LIMIT_MS, WING_CHASE_MS, type Altar, type BellWing, type WingAction } from './bellWing.ts';

const run = { place: 'crypt', seed: 777, floor: 1, maxFloors: 4, status: 'active', timeMs: 200 } as const;
const start = offerWing(run)!;
const step = (w: BellWing, a: WingAction, timeMs = w.clock) => stepWing(w, { ...run, timeMs }, a).state;
const entered = step(start, 'enter');
const first = step(entered, { light: 'brazier' });
const second = step(first, { light: 'statue' });
const chase = step(second, { light: 'basin' }, 1000);
const home = step(chase, { cross: 'gallery' });

describe('Bell wing', () => {
  it('only offers normal active crypt floors and never starts by proximity', () => {
    expect(offerWing({ ...run, daily: { day: 1, twist: 'cold' } })).toBeNull();
    expect(offerWing({ ...run, place: 'mine' })).toBeNull();
    expect(offerWing({ ...run, floor: 4 })).toBeNull();
    expect(offerWing({ ...run, status: 'left' })).toBeNull();
    expect(step(start, 'tick', 99_000)).toBe(start);
    expect(step(start, { light: 'statue' })).toBe(start);
    expect(step(start, 'enter', 99_000).deadline).toBe(99_000 + WING_LIMIT_MS);
  });

  it('changes the route with each distinct altar and does not reset the clock', () => {
    expect(step(first, { light: 'brazier' })).toBe(first);
    expect(step(first, 'enter')).toBe(first);
    expect(wingDoors(first).map(g => g.route)).toEqual(['guarded', 'locked', 'locked']);
    expect(wingDoors(second).map(g => g.route)).toEqual(['guarded', 'long', 'locked']);
    expect(step(second, { cross: 'gallery' })).toBe(second);
    expect(chase.deadline).toBe(1000 + WING_CHASE_MS);
    expect(step(second, { light: 'basin' }, entered.deadline - 500).deadline).toBe(entered.deadline);
  });

  it('keeps a safe exit for each of the six altar orders while the shade sweeps the short one', () => {
    const altars: Altar[] = ['brazier', 'statue', 'basin'];
    const variants = new Set<string>();
    for (const a of altars) for (const b of altars) for (const c of altars) {
      if (new Set([a, b, c]).size !== 3) continue;
      const w = [a, b, c].reduce((s, light) => step(s, { light }), entered);
      variants.add(wingDoors(w).map(g => g.route).join());
      for (const g of wingDoors(w)) {
        const cross = { cross: g.door };
        expect(step(w, cross).phase).toBe(g.route === 'guarded' ? 'chase' : 'home');
        expect(step(w, cross, w.clock + 2000).phase).toBe(g.route === 'long' ? 'home' : 'chase');
      }
    }
    expect(variants.size).toBe(6);
  });

  it('requires a return to the bell and emits the trophy only on the first timely arrival', () => {
    expect(step(chase, 'bell')).toBe(chase);
    expect(step(home, 'tick', 1)).toBe(home);
    const win = stepWing(home, { ...run, timeMs: home.deadline - 1 }, 'bell');
    expect(win.trophy).toBe(true);
    expect(win.state.phase).toBe('escaped');
    expect(stepWing(win.state, run, 'bell').trophy).toBe(false);
    expect(step(home, 'bell', home.deadline).phase).toBe('timeout');
  });

  it('allows retreat and rejects stale or defeated runs before a payout', () => {
    for (const w of [start, entered, first, second, chase, home]) {
      for (const result of [
        stepWing(w, run, 'retreat'),
        stepWing(w, run, 'disconnect'),
        stepWing(w, { ...run, status: 'dead' }, 'bell'),
        stepWing(w, { ...run, floor: 2 }, 'bell'),
        stepWing(w, { ...run, seed: 12 }, 'bell'),
      ]) {
        expect(['retreated', 'defeat', 'disconnect']).toContain(result.state.phase);
        expect(result.trophy).toBe(false);
        expect(step(result.state, 'enter')).toBe(result.state);
        expect(stepWing(result.state, run, 'bell').trophy).toBe(false);
      }
    }
  });
});
