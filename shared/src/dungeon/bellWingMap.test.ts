import { expect, it } from 'vitest';
import { DUNGEON_BLOCK as U } from '../config.ts';
import { newRun } from './run.ts';
import { findPath } from '../nav.ts';
import { blockAt, dungeonNavGrid, onFloor, solidPropAt } from './grid.ts';
import { offerWing } from './bellWing.ts';
import { mapWing, touchWing, wingGates } from './bellWingMap.ts';

const floor = (seed: number) => newRun({ seed, xp: 0, gear: [], potions: 1, life: true, mobs: true, dodge: true });
it('uses reachable extras and real positions on non-final regular floors', () => {
  let playable = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const run = floor(seed);
    const before = JSON.stringify(run);
    const m = mapWing(run);
    if (!m) continue;
    playable++;
    expect(mapWing(run)).toEqual(m);
    expect(JSON.stringify(run)).toBe(before);
    const grid = dungeonNavGrid(run.map);
    const start = offerWing(run)!;
    const at = (p: { x: number; y: number }) => ({ ...run, player: { ...run.player, ...p } });
    expect(touchWing(m, start, run, 'enter').state.phase).toBe('offer');
    let w = touchWing(m, start, at(m.bell), 'enter').state;
    for (const light of ['brazier', 'statue', 'basin'] as const) {
      expect(touchWing(m, w, at(m.bell), { light }).state).toBe(w);
      w = touchWing(m, w, at(m.altars[light]), { light }).state;
    }
    const gates = wingGates(m, w);
    const open = gates.filter(g => g.open);
    const short = gates.find(g => g.point === m.paths.basin.short)!;
    const later = { ...at(short.point), timeMs: w.clock + 2000 };
    expect(touchWing(m, w, later, { cross: short.door }).state.phase).toBe('chase');
    expect(touchWing(m, w, at(short.point), 'retreat').state.phase).toBe('retreated');
    expect(open.length).toBe(2);
    for (const p of [m.bell, ...Object.values(m.altars), ...gates.map(g => g.point)]) {
      const { c, r } = blockAt(p);
      expect(findPath(grid, run.map.spawn, p)?.at(-1)).toEqual(p);
      expect(onFloor(run.map, p) && !solidPropAt(run.map, c, r)).toBe(true);
      expect({ c, r }).not.toEqual(run.map.exit);
      expect(run.traps?.items.some(t => t.c === c && t.r === r)).toBeFalsy();
    }
    for (const g of open) {
      expect(touchWing(m, w, at(m.bell), { cross: g.door }).state).toBe(w);
      const back = touchWing(m, w, at(g.point), { cross: g.door }).state;
      expect(back.phase).toBe('home');
      expect(touchWing(m, back, at({ ...m.bell, x: m.bell.x + U }), 'bell').trophy).toBe(false);
      expect(touchWing(m, back, at(m.bell), 'bell').trophy).toBe(true);
    }
  }
  expect(playable).toBeGreaterThanOrEqual(3);
});

it('skips missing extras, daily runs and final floors', () => {
  const run = floor(1);
  expect(mapWing({ ...run, map: { ...run.map, extras: [] } })).toBeNull();
  expect(mapWing({ ...run, daily: { day: 1, twist: 'cold' } })).toBeNull();
  expect(mapWing({ ...run, floor: run.maxFloors })).toBeNull();
});
