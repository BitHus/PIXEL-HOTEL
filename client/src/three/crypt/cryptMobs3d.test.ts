import { DUNGEON_BLOCK, newRun } from '@pixel-hotel/shared';
import { Group } from 'three';
import { expect, it, vi } from 'vitest';
import { CryptMobs3d } from './cryptMobs3d.ts';
import { GroundShade3d } from './groundShade3d.ts';
import { FoeRim3d } from './foeRim3d.ts';
import * as feel from './runFeel3d.ts';

it('keeps the incoming ring and outline in sync while the body holds still', () => {
  const scene = new Group();
  const mobs = new CryptMobs3d(scene, new GroundShade3d(scene));
  const r = newRun({ seed: 1, round: 2, xp: 0, gear: [], potions: 0, fight2: true });
  const e = { ...r.enemies[0]!, kind: 'slime' as const, windupMs: 0 };
  r.enemies = [e];
  const avatar = { x: e.x / DUNGEON_BLOCK, z: e.y / DUNGEON_BLOCK };
  const lit = new Set([Math.floor(avatar.z) * r.map.cols + Math.floor(avatar.x)]);
  const tells = vi.spyOn(feel, 'createWindTell');
  const rims = vi.spyOn(FoeRim3d.prototype, 'update');
  try {
    mobs.update(0.016, 1, r, lit, avatar);
    const ring = tells.mock.results[0]!.value.ground;
    const body = mobs.modelOf(e.id)!;
    const at = body.position.clone();
    expect(ring.visible).toBe(false);
    e.windupMs = 200;
    e.x += DUNGEON_BLOCK;
    mobs.update(0.016, 1.016, r, lit, avatar, { frozen: true });
    expect(body.position).toEqual(at);
    expect(ring.visible).toBe(true);
    expect(rims.mock.calls.at(-1)![0]).toBeGreaterThan(0);
    e.windupMs = 0;
    e.staggerMs = 50;
    mobs.update(0.016, 1.032, r, lit, avatar, { frozen: true });
    expect(ring.visible).toBe(false);
    expect(rims.mock.calls.at(-1)![0]).toBe(0);
  } finally {
    vi.restoreAllMocks();
    mobs.clear();
  }
});
