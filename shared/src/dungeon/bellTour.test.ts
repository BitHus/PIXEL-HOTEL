import { expect, it } from 'vitest';
import { DUNGEON_BLOCK as U } from '../config.ts';
import { newRun } from './run.ts';
import { BellTour } from './bellTour.ts';

const floor = (seed = 15) => newRun({ seed, xp: 0, gear: [], potions: 1, life: true, mobs: true, dodge: true });

it('guides a walker at 80px/s through real floor cells and keeps the crown only until the run ends', () => {
  let total = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const run = floor(seed);
    const t = new BellTour();
    t.floor(run);
    const bell = t.target;
    if (!bell) continue;
    total++;
    t.select(run, false);
    expect(t.active).toBe(false);
    Object.assign(run.player, bell.point);
    t.update(run);
    expect(t.active).toBe(false);
    t.select(run, true);
    expect(t.active).toBe(false);
    t.select(run, false);
    t.update(run);
    expect(t.active).toBe(true);
    for (let i = 0; t.active && i < 114; i++) {
      const next = t.trail[0]!;
      expect(next).toBeDefined();
      expect(Math.hypot(next.x - run.player.x, next.y - run.player.y)).toBe(U);
      Object.assign(run.player, next);
      run.timeMs += 1000 * U / 80;
      t.update(run);
    }
    expect(t.phase).toBe('escaped');
    expect(t.crowned).toBe(true);
    t.floor({ ...run, floor: run.maxFloors });
    expect(t.crowned).toBe(true);
    expect(t.target).toBeUndefined();
    t.clear();
    expect(t.crowned).toBe(false);
  }
  expect(total).toBeGreaterThanOrEqual(3);
});

it('switches the guide without moving the player and supports manual retreat and daily exclusion', () => {
  const r = floor();
  const t = new BellTour();
  t.floor(r);
  Object.assign(r.player, t.target!.point);
  const before = JSON.stringify(r);
  t.select(r, false);
  t.update(r);
  const first = t.target!.name;
  t.select(r, false);
  t.update(r);
  expect(t.target!.name).not.toBe(first);
  expect(JSON.stringify(r)).toEqual(before);
  for (let i = 0; i < 3; i++) {
    Object.assign(r.player, t.target!.point);
    t.update(r);
  }
  expect(t.phase).toBe('chase');
  const safe = t.target!;
  t.select(r, false);
  r.timeMs += 2000;
  t.update(r);
  expect(t.target!.open).toBe(false);
  t.select(r, false);
  expect(t.target).toEqual(safe);
  t.retreat(r);
  expect(t.active).toBe(false);
  t.select(r, false);
  expect(t.phase).toBe('retreated');
  t.floor({ ...r, daily: { day: 1, twist: 'cold' } });
  expect(t.target).toBeUndefined();
});
