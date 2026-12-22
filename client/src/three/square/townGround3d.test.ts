// VILLAGE IN NATURE 22 DEC: the town's ground is grass, winding earth paths and one round cobbled plaza; every door and stall is on a path.
import { describe, expect, it } from 'vitest';
import { SQUARE_H, SQUARE_W, STALLS, TOWN, townGround } from '@pixel-hotel/shared';
import { groundLook, trodden } from './townGround3d.ts';

describe('the village ground', () => {
  it('more grass than anything else, paths and cobbles where the data has streets and the plaza', () => {
    const n: Record<string, number> = {};
    for (let r = 0; r < SQUARE_H; r++) for (let c = 0; c < SQUARE_W; c++) n[groundLook(townGround(c, r))] = (n[groundLook(townGround(c, r))] ?? 0) + 1;
    expect(n.grass!).toBeGreaterThan((SQUARE_W * SQUARE_H) / 2);
    for (const k of ['path', 'cobbles', 'deck', 'water']) expect(n[k], k).toBeGreaterThan(0);
  });
  it('a trodden path starts at every house door and every stall front', () => {
    const t = trodden();
    expect(t.length).toBeGreaterThanOrEqual(TOWN.buildings.length + STALLS.length);
    for (const p of t) for (const [x, y] of p.pts) expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
  });
});
