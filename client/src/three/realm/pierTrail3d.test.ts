import { expect, it } from 'vitest';
import { Scene, type InstancedMesh } from 'three';
import { kindIndex, newGrid, R_WATER, setCell } from '@pixel-hotel/shared';
import { createPierTrail, pierProgress } from './pierTrail3d.ts';

const path = [0, 1, 2, 3].map(x => ({ x, y: x ? 2 : 1, z: 1 }));

it('tracks an actual crossing, including a pause on a stair and a repeated frame at the lamp', () => {
  let next = 0;
  const walk = (i: number) => next = pierProgress(path, next, path[i]!);
  expect([0, 1, 1, 2, 3, 3].map(walk)).toEqual([1, 2, 2, 3, 4, 4]);
});

it('does not count missing a plank or approaching the lantern from the water', () => {
  expect(pierProgress(path, 0, path[3]!)).toBe(0);
  expect(pierProgress(path, 1, path[2]!)).toBe(0);
  expect(pierProgress(path, 3, { ...path[3]!, y: 1 })).toBe(0);
  expect(pierProgress(path, 3, path[0]!)).toBe(1);
});

function crossing() {
  const g = newGrid(1, 17, 16);
  const x = g.x0 + 2, z = g.z0 + 3;
  const block = (dx: number, y: number, kind: string, dz = 0) =>
    setCell(g, x + dx, y, z + dz, kindIndex(g, kind));
  block(0, 2, 'grass');
  block(1, 3, 'landing_stairs@1');
  setCell(g, x + 2, 2, z, R_WATER);
  block(2, 3, 'dock_planks');
  block(3, 3, 'planks');
  block(4, 3, 'sea_brick');
  block(4, 4, 'lantern_block');
  block(4, 5, 'terracotta_edge');
  block(4, 3, 'shell_tile', 1);
  block(4, 4, 'glass', 1);
  const scene = new Scene();
  const trail = createPierTrail(scene);
  const sync = () => trail.sync(g, [{ x: x + 4, y: 4, z, beacon: true }]);
  sync();
  const bank = { x, y: 3, z };
  trail.step(bank, false);
  const route = trail.inspect()!.path;
  const step = (i: number) => trail.step(route[i]!, false);
  const finish = () => { for (let i = 1; i < route.length; i++) step(i); };
  const removeStair = () => { block(1, 3, 'planks'); sync(); };
  return { trail, sync, step, finish, removeStair, start: bank, end: route[route.length - 1]!, route, scene };
}

it('waits for the choice at the beacon and returns over each blue arrow to the same bank once', () => {
  const { trail, step, finish, sync, start, end, route, scene } = crossing();
  expect(trail.backToShore(start)).toBe(false);
  finish();
  expect(trail.inspect()).toMatchObject({ done: true, returning: false });
  expect(trail.backToShore(start)).toBe(false);
  expect(trail.backToShore(end)).toBe(true);
  expect(trail.backToShore(end)).toBe(false);
  const dots = scene.getObjectByName('pierTrail') as InstancedMesh;
  expect(dots.instanceColor!.getZ(0)).toBeGreaterThan(dots.instanceColor!.getX(0));
  expect(trail.inspect()).toMatchObject({ returning: true, path: [...route].reverse(), next: 1 });
  expect(step(2)).toBeNull();
  sync();
  expect(step(2)).toBeNull();
  expect(trail.inspect()).toMatchObject({ returning: true, next: 2 });
  expect(step(1)).toBeNull();
  expect(step(0)).toBe('shore');
  expect(step(0)).toBeNull();
  expect(trail.inspect()).toMatchObject({ returning: false, next: 1, path: route });
  expect(dots.instanceColor!.getX(0)).toBeGreaterThan(dots.instanceColor!.getZ(0));
});

it('cancels the optional return on steering, a missing stair or leaving the island', () => {
  for (const reason of ['steer', 'remove', 'leave']) {
    const { trail, finish, step, removeStair, end } = crossing();
    finish();
    expect(trail.backToShore(end)).toBe(true);
    step(2);
    if (reason === 'steer') trail.cancelReturn();
    else if (reason === 'remove') removeStair();
    else trail.clear();
    expect(trail.inspect()).toBeNull();
    expect(step(0)).toBeNull();
  }
});
