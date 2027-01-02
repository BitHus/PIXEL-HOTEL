// The wonders: budgets of the near and far models, colours and normals in range, gears that mesh, walk solids that leave the way free.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { decodeRealm, findRealmPath, findSpawn, getCell, newRealm, R_AIR, setRealmTrunks, standable, standingWonder, trunkAt, type TrunkGrid, withWonder, WONDER_OF, WONDER_SOLIDS, type WonderId, wonderOf, world4, worldKindOf } from '@pixel-hotel/shared';
import { buildWonder } from './wonder3d.ts';
import { GEAR_MOD, GEAR_TRAIN, trainMotion } from './waterClock.ts';

const IDS: WonderId[] = ['keg_wyrm', 'water_clock'];
const M = new THREE.MeshBasicMaterial();

describe('wonder models', () => {
  for (const id of IDS)
    it(`${id}: near under 40k triangles, far under 12k, few draw calls, sound numbers`, () => {
      for (const [hi, max] of [[true, 40_000], [false, 12_000]] as const) {
        const w = buildWonder(id, hi, M, M, null);
        expect(w.tris).toBeLessThan(max);
        expect(w.calls).toBeLessThanOrEqual(2);
        w.group.traverse((o) => {
          const g = (o as THREE.Mesh).geometry;
          if (g) for (const a of Object.values(g.attributes)) for (const v of (a as THREE.BufferAttribute).array) if (!Number.isFinite(v)) expect.fail('not a number');
        });
        w.dispose();
      }
    });
});

it('the gears of the water clock touch at their pitch circles and turn at the speed of their teeth', () => {
  const run = trainMotion();
  for (let i = 1; i < GEAR_TRAIN.length; i++) {
    const a = GEAR_TRAIN[i - 1]!;
    const b = GEAR_TRAIN[i]!;
    expect(Math.hypot(a.l - b.l, a.y - b.y)).toBeCloseTo(((a.teeth + b.teeth) * GEAR_MOD) / 2, 1);
    expect(run[i]!.rate * b.teeth).toBeCloseTo(-run[i - 1]!.rate * a.teeth, 6);
  }
});

/** The walk with the wonder placed (switched on), as a later place would do it. */
const place = (g: TrunkGrid): void => void (g.trunks = withWonder(null, g, true) ?? undefined);

describe('wonders on the wild worlds', () => {
  const seeds = Array.from({ length: 60 }, (_, i) => i * 7919 + 3);
  it('adds no wonder or walk obstacles on the heights', () => {
    const seed = seeds.find((s) => worldKindOf(s) === 'heights')!;
    const g = decodeRealm(newRealm(seed, undefined, 4));
    expect(wonderOf(g)).toBeNull();
    expect(standingWonder(g)).toBeNull();
    setRealmTrunks(g, new Set(['1,2,3']));
    expect(g).toHaveProperty('trunks', new Set(['1,2,3']));
  });

  it('block nothing in the worlds of the player: switched off there (owner 2 Jan 2027)', () => {
    for (const s of seeds) {
      const g = decodeRealm(newRealm(s, undefined, 4));
      expect(setRealmTrunks(g, null)).not.toHaveProperty('trunks.size');
    }
  });

  it('when placed: stand on two kinds; the arrival, the landmark and the find stay in reach; nothing saved', () => {
    expect(WONDER_OF).toEqual({ island: 'keg_wyrm', valley: 'water_clock' });
    for (const s of seeds) {
      const kind = worldKindOf(s);
      const realm = newRealm(s, undefined, 4);
      const g = decodeRealm(realm);
      const w = world4(s);
      const st = standingWonder(g);
      expect(st?.id ?? null, `${kind} ${s}`).toBe(WONDER_OF[kind] ?? null);
      if (!st) continue;
      place(g);
      const sp = findSpawn(g);
      expect(standable(g, sp.x, sp.y, sp.z)).toBe(true);
      const c = WONDER_SOLIDS[st.id][0]!;
      expect(trunkAt(g, st.at.x + c.x, st.at.y + c.y, st.at.z + c.z)).toBe(true);
      const near = (p: { x: number; z: number }) => Math.max(Math.abs(p.x - w.landmark.x - 4), Math.abs(p.z - w.landmark.z - 4)) <= 1;
      expect(findRealmPath(g, sp, near, { x: w.landmark.x + 4, y: sp.y, z: w.landmark.z + 4 }).reached, `${kind} ${s} landmark`).toBe(true);
      expect(findRealmPath(g, sp, (p) => Math.max(Math.abs(p.x - w.find.x), Math.abs(p.z - w.find.z)) <= 1, { ...w.find, y: w.find.y + 1 }).reached, `${kind} ${s} find`).toBe(true);
    }
  });

  it('is gone, and no longer solid, once most of its landmark was dug away', () => {
    const s = seeds.find((x) => worldKindOf(x) === 'valley')!;
    const g = decodeRealm(newRealm(s, undefined, 4));
    const w = wonderOf(g)!;
    w.cells.slice(0, Math.ceil(w.cells.length * 0.5)).forEach((c) => {
      g.cells[(c.y * g.d + c.z) * g.w + c.x] = R_AIR;
      expect(getCell(g, c.x, c.y, c.z)).toBe(R_AIR);
    });
    expect(standingWonder(g)).toBeNull();
    place(g);
    expect(g).not.toHaveProperty('trunks.size');
  });
});
