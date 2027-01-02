import { Group, type Vector3 } from 'three';
import { expect, it } from 'vitest';
import { BUG_DASH_MS, newCaveRun, type MineBug } from '@pixel-hotel/shared';
import { MineBugs3d } from './mineBugs3d.ts';

it('targets the jumping cricket above its shadow and returns to floor height on landing', () => {
  const run = newCaveRun({ seed: 1, xp: 0, gear: [], potions: 0, depth: 6, calm: true });
  const cricket: MineBug = { id: 1, kind: 'frost_cricket', x: 0, y: 0, act: 'go', dx: 1, dy: 0, ms: 0 };
  run.dig!.bugs = [cricket];
  const bugs = new MineBugs3d(new Group());
  const lit = new Set([0]);
  const avatar = { x: 1, z: 1 };
  const project = (p: Vector3) => ({ x: 180, y: 390 - p.y * 100 });
  const tap = (y: number) => bugs.bugAt(run, project, { x: 180, y }, 38);
  const half = BUG_DASH_MS / 2000;
  bugs.update(0, 0, run, lit, avatar);
  expect(tap(370)).toBe(cricket);
  bugs.update(half, half, run, lit, avatar);
  expect(tap(315)).toBe(cricket);
  expect(tap(370)).toBeNull();
  bugs.update(half, half * 2, run, lit, avatar);
  expect(tap(370)).toBe(cricket);
  expect(tap(315)).toBeNull();
  bugs.clear();
});
