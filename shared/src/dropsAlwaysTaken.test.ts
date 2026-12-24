// Owner 24 Dec: "I chopped a rune stone block tree and I cannot pick up the seed and the blocks." What drops falls on the ground, comes to
// you when you are near (also standing still) and always goes in the bag.
import { describe, expect, it } from 'vitest';
import { BAG_SLOTS, BUILD_CELL, DROP_LIFE_MS } from './config.ts';
import { stepDrops, type Drop } from './drops.ts';
import type { GameState } from './gameState.ts';
import { MATERIAL_TYPES } from './materials.ts';
import { popRealmBreakDrops, realmDropPoint, settleRealmDrop, stepRealmDrops } from './realm/drops.ts';
import { getCell, isStandTop, kindIndex, R_AIR, setCell } from './realm/grid.ts';
import { hitRealmPlant } from './realm/plants.ts';
import { realmKey } from './realm/state.ts';
import { realmKit } from './realm/testKit.ts';
import type { RealmBody } from './realm/walk.ts';
import { addRoomDrops, stepRoomDrops } from './roomDrops.ts';
import { seededRng } from './rng.ts';

const RUNE = ['rune_stone', 'rune_stone_seed'];
const fullBag = (s: GameState): GameState => ({
  ...s,
  player: { ...s.player, materials: Object.fromEntries(MATERIAL_TYPES.filter((m) => !RUNE.includes(m.id)).slice(0, BAG_SLOTS).map((m) => [m.id, 1])) },
});
const have = (s: GameState): number => (s.player.materials.rune_stone ?? 0) + (s.player.materials.rune_stone_seed ?? 0);
function stand(s: GameState, body: RealmBody, from: number, ms = 3000): GameState {
  for (let t = 100; t <= ms; t += 100) s = stepRealmDrops(s, body, 100, from + t).state;
  return s;
}
/** Harvests a ripe rune stone tree standing `up` blocks above the ground and 3 + 3 columns away. */
function chop(s0: GameState, ground: { x: number; y: number; z: number }, body: RealmBody, up: number) {
  const host = { x: Math.floor(body.x) + 3, y: ground.y + up, z: Math.floor(body.z) + 3 };
  const s = { ...s0, realm: { ...s0.realm, plants: { [realmKey(host)]: { seed: 'rune_stone_seed', plantedAt: 0, readyAt: 1 } } } } as GameState;
  const r = hitRealmPlant(s, host, 10_000, 0, seededRng(4), body);
  if (!r.ok) throw new Error(r.problem);
  const lying = r.state.realm.drops.reduce((n, d) => n + d.qty, 0);
  expect(lying).toBeGreaterThan(0);
  return { s: r.state, lying };
}

describe('drops always reach the player', () => {
  it('the rune stone tree with every bag slot taken: the blocks and the seed go in, standing still', () => {
    const { s, ground, body } = realmKit();
    const c = chop(fullBag(s), ground, body, 0);
    const end = stand(c.s, body, 10_000);
    expect(end.realm.drops).toEqual([]);
    expect(have(end)).toBe(c.lying);
  });

  it('the rune stone tree on a raised bed (the highest one the punch reaches)', () => {
    const { s, ground, body } = realmKit();
    const c = chop(s, ground, body, 3); // two above the feet
    const end = stand(c.s, body, 10_000);
    expect(end.realm.drops).toEqual([]);
    expect(have(end)).toBe(c.lying);
  });

  it('a flying drop whose player goes far up or down for a moment is not lost in nowhere', () => {
    const { s, ground, body } = realmKit();
    let cur = popRealmBreakDrops(s, { ...ground, x: ground.x + 3, y: body.y }, { rune_stone: 2 }, 'block_break', 0);
    for (let t = 100; cur.realm.drops[0]?.state !== 'magnet'; t += 50) cur = stepRealmDrops(cur, body, 50, t).state;
    cur = stepRealmDrops(cur, { ...body, y: body.y + 9 }, 50, 1000).state;
    expect(Number.isFinite(cur.realm.drops[0]!.x)).toBe(true);
    expect(have(stand(cur, body, 1000))).toBe(2);
  });

  it('a drop an older build left without a place, or marked full, still comes', () => {
    const { s, ground, body } = realmKit();
    const cur = popRealmBreakDrops(s, { ...ground, y: body.y }, { rune_stone: 2, rune_stone_seed: 1 }, 'block_break', 0);
    const [a, b] = cur.realm.drops;
    const drops = [{ ...a!, x: null as never, y: null as never, state: 'magnet' as const, ageMs: 900 }, { ...b!, state: 'rest' as const, full: true, ageMs: 900 }];
    expect(have(stand({ ...cur, realm: { ...cur.realm, drops } }, body, 0))).toBe(3);
  });

  it('in a room: full bag and the edge of the longest punch', () => {
    const { s } = realmKit();
    const at = { x: 100, y: 100 };
    let cur = addRoomDrops(fullBag(s), s.currentRoomId, at, [{ item: 'rune_stone', qty: 2 }], { by: 'break', from: 'block_break', now: 0 }).state;
    for (let t = 100; t <= 3000; t += 100) cur = stepRoomDrops(cur, s.currentRoomId, { x: at.x + 4.4 * BUILD_CELL, y: at.y }, 100, t).state;
    expect(have(cur)).toBe(2);
  });

  it('a small bag (mine, crypt): it stays put, says full once, and comes by itself once there is room', () => {
    let room = false;
    let drops: Drop[] = [{ id: 1, item: 'coal', qty: 1, rank: 'common', x: 60, y: 0, vx: 0, vy: 0, ageMs: 500, state: 'rest' }];
    const step = (n: number) => {
      const out = { picked: 0, full: 0 };
      for (let i = 0; i < n; i++) {
        const r = stepDrops(drops, { x: 0, y: 0 }, 50, () => room, undefined, undefined, () => room);
        drops = r.drops;
        out.picked += r.picked.length;
        out.full += r.full.length;
      }
      return out;
    };
    expect(step(40)).toEqual({ picked: 0, full: 1 });
    expect(drops[0]).toMatchObject({ x: 60, full: true, state: 'rest' });
    room = true;
    expect(step(40)).toEqual({ picked: 1, full: 0 });
  });
});

describe('drops lie on the ground of the land', () => {
  const kit = () => {
    const k = realmKit();
    const cur = popRealmBreakDrops(k.s, { ...k.ground, y: k.ground.y + 6 }, { rune_stone: 1 }, 'block_break', 0);
    return { ...k, d: { ...cur.realm.drops[0]!, state: 'rest' as const, ageMs: 500 } };
  };
  it('falls to the ground under it, and rises out of a block built over it', () => {
    const { g, d, ground } = kit();
    expect(settleRealmDrop(g, d).lvl).toBe(ground.y + 1);
    setCell(g, ground.x, ground.y + 1, ground.z, kindIndex(g, 'stone'));
    expect(settleRealmDrop(g, { ...d, lvl: ground.y + 1 }).lvl).toBe(ground.y + 2);
  });
  it('over a hole in the land it lands on the nearest ground beside it', () => {
    const { g, d, ground } = kit();
    for (let y = 0; y <= ground.y; y++) setCell(g, ground.x, y, ground.z, R_AIR);
    const e = settleRealmDrop(g, d);
    const [x, z] = [Math.floor(e.x / BUILD_CELL), Math.floor(e.y / BUILD_CELL)];
    expect(realmDropPoint(x, z)).toEqual({ x: e.x, y: e.y });
    expect(Math.max(Math.abs(x - ground.x), Math.abs(z - ground.z))).toBe(1);
    expect(isStandTop(g, x, e.lvl - 1, z) && getCell(g, x, e.lvl, z) === R_AIR).toBe(true);
  });
  it('a drop nobody pulls falls during the steps; its life end still pays it', () => {
    const { s, g, d, ground, body } = kit();
    const far = { ...body, x: body.x + 20 };
    let cur: GameState = { ...s, realm: { ...s.realm, drops: [d] } };
    for (let t = 100; t <= 1000; t += 100) cur = stepRealmDrops(cur, far, 100, t, { grid: g }).state;
    expect(cur.realm.drops[0]!.lvl).toBe(ground.y + 1);
    expect(have(stepRealmDrops(cur, far, 100, DROP_LIFE_MS, { grid: g }).state)).toBe(1);
  });
});
