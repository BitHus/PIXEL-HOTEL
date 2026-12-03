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

describe('realm sweeps (GP3-5)', () => {
  it('steel breaks the line of 3 away from the feet; each block pays its own drops, no gems', () => {
    const { s, g, body, line } = lineKit();
    const res = sweepHitRealm(s, g, line[0]!, 1000, 0, always(0), body, { tier: 'steel', ground: false });
    if (!res.ok || res.kind !== 'broken') throw new Error('not broken');
    expect(res.swept).toEqual([line[1], line[2]]);
    for (const c of line) expect(kindOf(g, c.x, c.y, c.z)).toBe('air');
    expect(res.state.ledger.filter((e) => e.reason === 'block_break')).toHaveLength(3);
    expect(res.state.player.wallet.gems).toBe(s.player.wallet.gems);
  });

  it('the ghost preview names the same cells; iron 1 behind, hand none, Sweep off none', () => {
    const { s, g, body, line } = lineKit();
    expect(realmSweepPreview(s.realm, g, line[0]!, body, 'steel', true)).toEqual([line[1], line[2]]);
    expect(realmSweepPreview(s.realm, g, line[0]!, body, 'iron', true)).toEqual([line[1]]);
    expect(realmSweepPreview(s.realm, g, line[0]!, body, 'hand', true)).toEqual([]);
    expect(realmSweepPreview(s.realm, g, line[0]!, body, 'steel', false)).toEqual([]);
  });

  it('a plant stops the line (plants are never swept) and its host stays', () => {
    const { s, g, body, line } = lineKit();
    const p = plantRealmSeed(s, g, line[1]!, 'dirt_seed', 10, body);
    if (!p.ok) throw new Error(p.problem);
    expect(realmSweepPreview(p.state.realm, g, line[0]!, body, 'steel', true)).toEqual([]);
    const res = sweepHitRealm(p.state, g, line[0]!, 1000, 0, always(0), body, { tier: 'steel', ground: false });
    expect(res.ok && res.swept).toBeFalsy();
    expect(kindOf(g, line[1]!.x, line[1]!.y, line[1]!.z)).not.toBe('air');
    expect(kindOf(g, line[2]!.x, line[2]!.y, line[2]!.z)).not.toBe('air');
  });

  it('air stops the line; a refused first hit sweeps nothing', () => {
    const { s, g, body, line } = lineKit();
    setCell(g, line[1]!.x, line[1]!.y, line[1]!.z, R_AIR);
    expect(realmSweepPreview(s.realm, g, line[0]!, body, 'steel', true)).toEqual([]);
    expect(sweepHitRealm(s, g, line[0]!, 1000, 990, always(0), body, { tier: 'steel' })).toEqual({ ok: false, problem: 'cooldown' });
  });
});
