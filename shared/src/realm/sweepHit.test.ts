import { describe, expect, it } from 'vitest';
import { getCell, kindOf, R_AIR, setCell, type RealmCell } from './grid.ts';
import { plantRealmSeed } from './plants.ts';
import { realmSweepPreview, sweepHitRealm } from './sweepHit.ts';
import { always, realmKit } from './testKit.ts';

/** The spawn kit with the ground cell and the two behind it (+x, same height) all the ground's kind, open air above. */
function lineKit() {
  const k = realmKit();
  const idx = getCell(k.g, k.ground.x, k.ground.y, k.ground.z);
  const line: RealmCell[] = [0, 1, 2].map((i) => ({ x: k.ground.x + i, y: k.ground.y, z: k.ground.z }));
  for (const c of line) {
    setCell(k.g, c.x, c.y, c.z, idx);
    for (let y = c.y + 1; y < c.y + 4; y++) setCell(k.g, c.x, y, c.z, R_AIR);
  }
  return { ...k, line };
}

describe('realm sweeps (GP3-5; owner 3 Dec: one block per swing)', () => {
  it('steel breaks ONLY the hit block; the blocks behind it stay; no gems', () => {
    const { s, g, body, line } = lineKit();
    const res = sweepHitRealm(s, g, line[0]!, 1000, 0, always(0), body, { tier: 'steel', ground: false });
    if (!res.ok || res.kind !== 'broken') throw new Error('not broken');
    expect(res.swept).toBeFalsy();
    expect(kindOf(g, line[0]!.x, line[0]!.y, line[0]!.z)).toBe('air');
    for (const c of [line[1]!, line[2]!]) expect(kindOf(g, c.x, c.y, c.z)).not.toBe('air');
    expect(res.state.ledger.filter((e) => e.reason === 'block_break')).toHaveLength(1);
    expect(res.state.player.wallet.gems).toBe(s.player.wallet.gems);
  });

  it('the ghost preview shows no extra cells for any tier', () => {
    const { s, g, body, line } = lineKit();
    for (const tier of ['hand', 'copper', 'iron', 'steel'] as const) expect(realmSweepPreview(s.realm, g, line[0]!, body, tier, true)).toEqual([]);
  });

  it('a plant beside the hit stays, and so does its host', () => {
    const { s, g, body, line } = lineKit();
    const p = plantRealmSeed(s, g, line[1]!, 'dirt_seed', 10, body);
    if (!p.ok) throw new Error(p.problem);
    expect(realmSweepPreview(p.state.realm, g, line[0]!, body, 'steel', true)).toEqual([]);
    const res = sweepHitRealm(p.state, g, line[0]!, 1000, 0, always(0), body, { tier: 'steel', ground: false });
    expect(res.ok && res.swept).toBeFalsy();
    expect(kindOf(g, line[1]!.x, line[1]!.y, line[1]!.z)).not.toBe('air');
    expect(kindOf(g, line[2]!.x, line[2]!.y, line[2]!.z)).not.toBe('air');
  });

  it('a refused first hit changes nothing', () => {
    const { s, g, body, line } = lineKit();
    setCell(g, line[1]!.x, line[1]!.y, line[1]!.z, R_AIR);
    expect(realmSweepPreview(s.realm, g, line[0]!, body, 'steel', true)).toEqual([]);
    expect(sweepHitRealm(s, g, line[0]!, 1000, 990, always(0), body, { tier: 'steel' })).toEqual({ ok: false, problem: 'cooldown' });
  });
});
