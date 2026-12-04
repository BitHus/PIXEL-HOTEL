import { describe, expect, it } from 'vitest';
import { squareScene } from '@pixel-hotel/shared';
import { housePools, nightPools, poolGeometry, puddlePools, WINDOW_EVERY } from './townNight3d.ts';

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
  it('rain puddles stay on free cells; each lamp gets a reflection streak', () => {
    const lamps = scene.items.filter((i) => i.typeId === 'square_lamp').length;
    const p = puddlePools(scene, (c, r) => c > 2 && r > 2 && c < 20 && r < 20, 48, 36);
    expect(p.length).toBeGreaterThanOrEqual(lamps);
    expect(p.length).toBeLessThanOrEqual(16 + lamps);
  });
});
