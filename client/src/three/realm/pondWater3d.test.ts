import { describe, expect, it } from 'vitest';
import { decodeRealm, newRealmTerrain, pondOf, pondWaterCells, REALM_POND_PLOT, REALM_POND_WATER_TOP } from '@pixel-hotel/shared';
import { createPondWater, pondQuads } from './pondWater3d.ts';

describe('pondWater3d (W6)', () => {
  it('one quad per water column at the surface height, all in ONE mesh', () => {
    const g = decodeRealm(newRealmTerrain(42));
    const cells = pondWaterCells(g);
    const y = pondOf(g).level + REALM_POND_WATER_TOP;
    const q = pondQuads(cells, y);
    expect(q.idx.length).toBe(cells.length * 6);
    expect(q.pos.length).toBe(cells.length * 12);
    for (let i = 1; i < q.pos.length; i += 3) expect(q.pos[i]).toBe(y);
    const w = createPondWater(g);
    expect(w.mesh).not.toBeNull();
    expect(w.y).toBeCloseTo(y, 6);
    expect(w.mesh!.geometry.index!.count).toBe(REALM_POND_PLOT * REALM_POND_PLOT * 6);
    w.update(1.5);
    w.dispose();
  });
});
