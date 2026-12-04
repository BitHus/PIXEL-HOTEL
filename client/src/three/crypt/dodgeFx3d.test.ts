// L7 dodge fx 3D: what the cheap meshes draw (3 instanced meshes = at most 3 draw calls), nothing without the flag, reduced motion =
// a still picture, an arrow in flight, the lit-block rule. The draw plan itself is dodgeLines.test.ts.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DUNGEON_BLOCK, newRun, step, type DungeonRun } from '@pixel-hotel/shared';
import { DodgeFx3d } from './dodgeFx3d.ts';

const U = DUNGEON_BLOCK;
const COLS = 12;

/** A flagged run in one open 12 x 12 room: the player at block (2, 5), a bowman 4 blocks to the right or a sentinel 2 blocks below. */
function runWith(kinds: ('ash_bowman' | 'laser_sentinel')[]): DungeonRun {
  const run = newRun({ seed: 3, round: 2, xp: 0, gear: [], potions: 0, dodge: true });
  const blocks: DungeonRun['map']['blocks'] = [];
  for (let r = 0; r < COLS; r++) for (let c = 0; c < COLS; c++) blocks.push(c > 0 && r > 0 && c < COLS - 1 && r < COLS - 1 ? 'floor' : 'wall');
  const at = { x: 2.5 * U, y: 5.5 * U };
  const proto = { mimic: false, hp: 99, maxHp: 99, windupMs: 0, cooldownMs: 0, path: [], repathMs: 0 };
  return {
    ...run,
    map: { seed: 1, n: 1, round: 2, cols: COLS, rows: COLS, blocks, rooms: [{ x: 1, y: 1, w: 10, h: 10 }], spawn: at, exit: { c: 10, r: 10 } },
    player: { ...run.player, ...at },
    chests: [],
    dodge: { ...run.dodge!, emitters: [] },
    enemies: kinds.map((kind, i) => ({ ...proto, id: i + 1, kind, x: kind === 'ash_bowman' ? at.x + 4 * U : at.x, y: kind === 'ash_bowman' ? at.y : at.y + 2 * U })),
  };
}
const ALL_LIT: ReadonlySet<number> = new Set(Array.from({ length: COLS * COLS }, (_, i) => i));
const meshes = (fx: DodgeFx3d): THREE.InstancedMesh[] => fx.group.children as THREE.InstancedMesh[];
const counts = (fx: DodgeFx3d): number[] => meshes(fx).map((m) => m.count);
const drawCalls = (fx: DodgeFx3d): number => meshes(fx).filter((m) => m.count > 0).length;
const bars = (fx: DodgeFx3d): number[] => Array.from(meshes(fx)[0]!.instanceMatrix.array.slice(0, meshes(fx)[0]!.count * 16));

describe('L7 dodge fx 3D', () => {
  it('three instanced meshes, nothing drawn in a run without the flag', () => {
    const scene = new THREE.Scene();
    const fx = new DodgeFx3d(scene);
    expect(meshes(fx).length).toBe(3);
    expect(meshes(fx).every((m) => m.isInstancedMesh)).toBe(true);
    fx.update(1, newRun({ seed: 3, round: 2, xp: 0, gear: [], potions: 0 }), ALL_LIT, false);
    expect(counts(fx)).toEqual([0, 0, 0]);
    expect(drawCalls(fx)).toBe(0);
    fx.dispose();
    expect(scene.children.length).toBe(0);
  });

  it('a whole bowman + sentinel fight never needs more than 3 draw calls; an aim line, a beam and an arrow are all seen', () => {
    const fx = new DodgeFx3d(new THREE.Scene());
    let r = runWith(['ash_bowman', 'laser_sentinel']);
    let sawBars = false;
    let sawArrow = false;
    let most = 0;
    for (let i = 0; i < 80; i++) {
      r = step(r, [], 100, () => 0.5);
      fx.update(i * 0.1, r, ALL_LIT, false);
      const [b, a] = counts(fx);
      sawBars ||= b! > 0;
      sawArrow ||= a! > 0;
      most = Math.max(most, b!);
      expect(drawCalls(fx)).toBeLessThanOrEqual(3);
      expect(a!).toBe(Math.min(16, r.dodge!.shots.length));
    }
    expect(sawBars).toBe(true);
    expect(sawArrow).toBe(true);
    expect(most).toBeLessThanOrEqual(220);
    // The run without its dodge state (left the crypt, an old save): everything goes.
    fx.update(9, { ...r, dodge: undefined }, ALL_LIT, false);
    expect(counts(fx)).toEqual([0, 0, 0]);
  });

  it('reduced motion: the same moment drawn at two clock times is the same picture (no marching dashes)', () => {
    const fx = new DodgeFx3d(new THREE.Scene());
    let r = runWith(['ash_bowman']);
    for (let i = 0; i < 3; i++) r = step(r, [], 100, () => 0.5);
    expect(r.enemies[0]!.aim).toBeDefined();
    fx.update(1, r, ALL_LIT, true);
    const a = bars(fx);
    expect(a.length).toBeGreaterThan(0);
    fx.update(1.37, r, ALL_LIT, true);
    expect(bars(fx)).toEqual(a);
    // With motion the dashes march.
    fx.update(1, r, ALL_LIT, false);
    const m1 = bars(fx);
    fx.update(1.37, r, ALL_LIT, false);
    expect(bars(fx)).not.toEqual(m1);
  });

  it('a line in the dark is not drawn', () => {
    const fx = new DodgeFx3d(new THREE.Scene());
    let r = runWith(['ash_bowman']);
    for (let i = 0; i < 3; i++) r = step(r, [], 100, () => 0.5);
    fx.update(1, r, new Set(), false);
    expect(counts(fx)).toEqual([0, 0, 0]);
  });
});
