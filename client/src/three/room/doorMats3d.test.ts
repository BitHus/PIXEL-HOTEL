import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { castleRoom, createRoom, innDoorSpots } from '@pixel-hotel/shared';
import { setParkOnForTest } from '../square/parkFlag.ts';
import { buildDoorMats, matTriangles, RING_RUNES, ringTriangles, roomMats } from './doorMats3d.ts';
import { MAT_CHEVRONS } from './doorLanguage.ts';

describe('door light mats (DOORS D1)', () => {
  const spec = { w: 2, depth: 1.25, chevronStart: 0.22, chevronGap: 0.28, color: new THREE.Color(1, 0.8, 0.2) };

  it('stays in front of the doorway, inside its width and depth', () => {
    const t = matTriangles(spec);
    for (let k = 0; k < t.pos.length; k += 3) {
      expect(Math.abs(t.pos[k]!)).toBeLessThanOrEqual(spec.w / 2 + 0.25 + 1e-6);
      expect(t.pos[k + 2]!).toBeGreaterThanOrEqual(-1e-6);
      expect(t.pos[k + 2]!).toBeLessThanOrEqual(spec.depth + 1e-6);
    }
  });

  it('every chevron points at the doorway (its tip is its lowest z) and they are numbered from the door out', () => {
    const t = matTriangles(spec);
    const tips: number[] = [];
    for (let i = 0; i < MAT_CHEVRONS; i++) {
      const zs: number[] = [];
      const xs: number[] = [];
      for (let v = 0; v < t.idx.length; v++) if (t.idx[v] === i) [xs[xs.length], zs[zs.length]] = [t.pos[v * 3]!, t.pos[v * 3 + 2]!];
      const minZ = Math.min(...zs);
      // The lowest z sits on the middle line (the tip), the arms rise to both sides.
      for (let v = 0; v < zs.length; v++) if (zs[v] === minZ) expect(xs[v]).toBeCloseTo(0, 6);
      expect(Math.min(...xs)).toBeLessThan(0);
      expect(Math.max(...xs)).toBeGreaterThan(0);
      tips.push(minZ);
    }
    expect(tips).toEqual([...tips].sort((a, b) => a - b));
  });

  it('a new tavern lights its front door and every Inn door; one mesh, never a pick target', () => {
    const tavern = createRoom(2, 'shop', 1, 1);
    const mats = roomMats(tavern);
    expect(mats.map((m) => m.key)).toEqual([...innDoorSpots(tavern).map((d) => d.id), 'front']);
    const mesh = buildDoorMats(tavern)!;
    expect(mesh.userData.onFloor).toBe(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(mats[0]!.x, 5, mats[0]!.z + 0.5), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObject(mesh)).toEqual([]);
  });

  it('the front mat turns up into the room; a farm has no front mat', () => {
    const tavern = createRoom(2, 'shop', 1, 1);
    const front = roomMats(tavern).find((m) => m.key === 'front')!;
    expect(front.yaw).toBeCloseTo(Math.PI, 6);
    expect(roomMats(createRoom(3, 'farm', 1, 1)).some((m) => m.key === 'front')).toBe(false);
  });

  it('DOORS 18 DEC day look: every chevron has a dark rim drawn UNDER it (earlier in the buffer), so it reads on a sunny floor', () => {
    const t = matTriangles(spec);
    for (let i = 0; i < MAT_CHEVRONS; i++) {
      const verts = t.idx.flatMap((v, k) => (v === i ? [k] : []));
      const dark = verts.filter((k) => t.col[k * 3]! < 0.5);
      const bright = verts.filter((k) => t.col[k * 3]! >= 0.5);
      expect(dark.length).toBeGreaterThan(0);
      expect(bright.length).toBeGreaterThan(0);
      expect(Math.max(...dark)).toBeLessThan(Math.min(...bright));
    }
  });

  it('DOORS D5 rune ring: a round plate with RING_RUNES runes on three waves, all inside its radius', () => {
    const t = ringTriangles({ ...spec, w: 1.2 });
    for (let k = 0; k < t.pos.length; k += 3) expect(Math.hypot(t.pos[k]!, t.pos[k + 2]!)).toBeLessThanOrEqual(0.6 + 1e-6);
    // Each rune = a rim diamond + a bright diamond = 12 vertices.
    expect(t.idx.filter((i) => i >= 0).length).toBe(RING_RUNES * 12);
    expect(new Set(t.idx.filter((i) => i >= 0))).toEqual(new Set([0, 1, 2]));
  });

  it('DOORS D5 / D9: the great hall and (park on) the town park light their way back out', () => {
    expect(roomMats(castleRoom()).map((m) => m.key)).toContain('front');
    const lake = createRoom(7, 'lakeside', 1, 1);
    setParkOnForTest(true);
    expect(roomMats(lake).some((m) => m.key === 'front')).toBe(true);
    setParkOnForTest(false);
    expect(roomMats(lake).some((m) => m.key === 'front')).toBe(false);
    setParkOnForTest(null);
  });
});
