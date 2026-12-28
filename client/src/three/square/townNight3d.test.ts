import { describe, expect, it } from 'vitest';
import { plazaSpots, squareGrid, squareScene } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { TOWN_POOL_CAP } from '@pixel-hotel/shared';
import { createTownNight, GLOW_DAY_SHARE, gradeExposure, housePools, isNightSky, nightPools, poolGeometry, puddlePools, STAGE_EXPOSURE, TAVERN_DOOR, townDarkNow, townTarget, WINDOW_EVERY } from './townNight3d.ts';
import { bakedGlow } from './squareBake.ts';

describe('town night pools (TN1)', () => {
  const scene = squareScene();
  it('is deterministic and covers lamps, windows, stalls, the fountain and both doors', () => {
    const a = nightPools(scene);
    expect(nightPools(scene)).toEqual(a);
    const kinds = new Set(a.map((p) => p.kind));
    for (const k of ['lamp', 'window', 'stall', 'fountain', 'door']) expect(kinds.has(k as never)).toBe(true);
    expect(a.filter((p) => p.kind === 'door').length).toBe(2);
    expect(a.every((p) => p.w > 0 && p.d > 0 && p.k > 0 && p.k <= 1)).toBe(true);
  });
  it('keeps the quad budget small (2 triangles each)', () => {
    const geo = poolGeometry(nightPools(scene));
    expect((geo.index?.count ?? 0) / 3).toBeLessThan(260);
  });
  it('window light lies on the street side of the front, the tavern is always lit', () => {
    const b = { col: 10, row: 10, w: 6, d: 3, front: 'down' as const, typeId: 'town_tavern' };
    const p = housePools(b, 0);
    expect(p.length).toBe(Math.max(1, Math.round(6 / WINDOW_EVERY)));
    expect(p.every((q) => q.z > b.row + b.d - 0.5)).toBe(true);
    const up = housePools({ ...b, front: 'up' }, 0);
    expect(up.every((q) => q.z < b.row + 0.5)).toBe(true);
  });
  it('SQ5: the tavern door pool is the warmest light in town (less green and blue than every window), and never white', () => {
    const pools = nightPools(scene);
    const door = pools.find((p) => p.kind === 'door' && p.rgb === TAVERN_DOOR)!;
    expect(door).toBeTruthy();
    const warmth = (p: { rgb: readonly number[] }): number => p.rgb[0]! - (p.rgb[1]! + p.rgb[2]!) / 2;
    for (const w of pools.filter((p) => p.kind === 'window')) expect(warmth(door)).toBeGreaterThan(warmth(w));
    expect(Math.min(...door.rgb)).toBeLessThan(0.5);
  });
  it('SQ5 fix: the stage day sky is day and its night sky is night (three colours are linear)', () => {
    expect(isNightSky(new THREE.Color('#8fc9ee'))).toBe(false);
    expect(isNightSky(new THREE.Color('#141a33'))).toBe(true);
    expect(isNightSky(null)).toBe(false);
  });
  it('rain puddles stay on free cells; each lamp gets a reflection streak', () => {
    const lamps = scene.items.filter((i) => i.typeId === 'square_lamp').length;
    const p = puddlePools(scene, (c, r) => c > 2 && r > 2 && c < 20 && r < 20, 48, 36);
    expect(p.length).toBeGreaterThanOrEqual(lamps);
    expect(p.length).toBeLessThanOrEqual(16 + lamps);
  });
  it('SQ6: pool vertex colours are softened and never pass the cap (never white on pale stone)', () => {
    const col = poolGeometry(nightPools(scene)).getAttribute('color');
    for (let i = 0; i < col.count * 3; i++) expect(col.array[i]!).toBeLessThanOrEqual(TOWN_POOL_CAP + 1e-6);
  });
  it('25 DEC: a pool lights the ground (ground x light), it never paints its colour over snow; only a puddle keeps its sheen on top', () => {
    const parent = new THREE.Group();
    const n = createTownNight(parent, scene, 48, true, () => true, 36, () => 22);
    const mat = (name: string): THREE.Material => (parent.getObjectByName(name) as THREE.Mesh).material as THREE.Material;
    for (const name of ['town-night-0', 'town-night-1']) expect([mat(name).blending, mat(name).blendSrc, mat(name).blendDst]).toEqual([THREE.CustomBlending, THREE.DstColorFactor, THREE.OneFactor]);
    expect(mat('town-puddles').blending).toBe(THREE.AdditiveBlending);
    n.dispose();
  });
  it('MW1: the hour wins over the stage night toggle (the square follows the clock); no hour = honey day or night', () => {
    expect(townTarget(true, 12).key).toBe('day');
    expect(townTarget(true, 19.5).key).toBe('dusk');
    expect(townTarget(true, 23).key).toBe('night');
    expect(townTarget(false, null).key).toBe('day');
    expect(townTarget(true, null).key).toBe('night');
    expect(townTarget(false, 6.5).key).toBe('dawn');
    expect(townTarget(false, 19.5).key).toBe('dusk');
  });
  it('SQ6: grades the stage sky and lights while open, follows a stage night toggle, and gives the stage its own back on dispose', () => {
    const sc = new THREE.Scene();
    const hemi = new THREE.HemisphereLight('#6f7fc4', '#2a1a24', 1.5);
    const sun = new THREE.DirectionalLight('#8ea4ff', 1.1);
    sc.add(hemi, sun);
    const stageBg = new THREE.Color('#141a33');
    sc.background = stageBg;
    const parent = new THREE.Group();
    sc.add(parent);
    const n = createTownNight(parent, scene, 48, false, () => true, 36, () => null);
    n.update(0.016, 0, true);
    expect(sc.background).not.toBe(stageBg);
    expect(n.night).toBe(true);
    // The stage switches to day (a NEW colour object, its day lights): the town follows to the honey day.
    sc.background = new THREE.Color('#8fc9ee');
    hemi.color.set('#fff4e0');
    hemi.intensity = 1.7;
    for (let i = 0; i < 300; i++) n.update(0.05, i * 0.05, true);
    expect(n.night).toBe(false);
    expect(isNightSky(sc.background)).toBe(false);
    const dayBg = new THREE.Color('#8fc9ee');
    n.dispose();
    expect((sc.background as THREE.Color).getHex()).toBe(dayBg.getHex());
    expect(hemi.color.getHex()).toBe(new THREE.Color('#fff4e0').getHex());
    expect(hemi.intensity).toBe(1.7);
    expect(townDarkNow()).toBeNull();
    expect(bakedGlow.color.r).toBe(1);
  });
  it('MW1: by a clock day under the stage night, the lights make up for the night exposure, the glow dims, the dark signal is 0', () => {
    const sc = new THREE.Scene();
    const hemi = new THREE.HemisphereLight('#6f7fc4', '#2a1a24', 1.5);
    const sun = new THREE.DirectionalLight('#8ea4ff', 1.1);
    sc.add(hemi, sun);
    sc.background = new THREE.Color('#141a33');
    const parent = new THREE.Group();
    sc.add(parent);
    const n = createTownNight(parent, scene, 48, false, () => true, 36, () => 12.5);
    n.update(0.016, 0, true);
    expect(n.night).toBe(false);
    expect(townDarkNow()).toBe(0);
    expect(bakedGlow.color.r).toBeCloseTo(GLOW_DAY_SHARE);
    expect(sun.intensity).toBeCloseTo(townTarget(false, 12.5).sunI / STAGE_EXPOSURE.night);
    expect(gradeExposure(1)).toBe(STAGE_EXPOSURE.night);
    n.dispose();
  });
  it('THE LAMPLIGHTER: at dusk the lamps he walks round wait for him; one he never reached lights once he is gone', () => {
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(), new THREE.DirectionalLight());
    const parent = new THREE.Group();
    sc.add(parent);
    let hour = 17;
    const n = createTownNight(parent, scene, 48, false, () => true, 36, () => hour);
    const mine = plazaSpots(scene, squareGrid(scene)).lamps.map((l) => l.lamp);
    expect(mine.length).toBeGreaterThan(2);
    const glow = (p: { x: number; y: number }): number => {
      for (const name of ['town-night-0', 'town-night-1']) {
        const g = (parent.getObjectByName(name) as THREE.Mesh).geometry;
        const [pos, col] = [g.getAttribute('position'), g.getAttribute('color')];
        for (let i = 0; i < pos.count; i += 4) {
          const [x, z] = [(pos.getX(i) + pos.getX(i + 2)) / 2, (pos.getZ(i) + pos.getZ(i + 2)) / 2];
          if (Math.hypot(x - p.x / 32, z - 0.15 - p.y / 32) < 0.01) return col.getX(i);
        }
      }
      throw new Error('no such lamp');
    };
    const run = (s: number, keeper: typeof mine | null): void => { for (let t = 0; t < s; t += 0.05) n.update(0.05, t, false, keeper); };
    run(1, mine);
    hour = 20;
    run(60, mine);
    expect(mine.map(glow).every((v) => v === 0)).toBe(true);
    n.tend(mine[0]!);
    run(1, mine);
    const full = glow(mine[0]!);
    expect([full > 0, glow(mine[1]!)]).toEqual([true, 0]);
    n.tend(mine[0]!);
    run(0.7, mine);
    expect(glow(mine[0]!)).toBeLessThan(full * 0.5); // trimmed: it sinks ...
    run(1.5, mine);
    expect(glow(mine[0]!)).toBeCloseTo(full, 5); // ... and comes up again
    run(1, null);
    expect(glow(mine[1]!)).toBeGreaterThan(0);
    n.dispose();
  });
});
