import { describe, expect, it } from 'vitest';
import { BUILD_CELL } from '../config.ts';
import { DROP_LIFE_MS, DROP_PICKUP_DELAY_MS, ROOM_DROP_CAP } from '../config/drops.ts';
import { bankExpiredDrops, dropLying } from '../roomDrops.ts';
import { ledgerMaterials } from '../testState.ts';
import { addRealmDrops, dropRealmItem, popRealmBreakDrops, stepRealmDrops } from './drops.ts';
import { hitRealmBlock } from './punch.ts';
import { always, realmKit } from './testKit.ts';

describe('realm drops (S2)', () => {
  it('a break drop flies into the bag of a body near it after the pickup delay (one pickup entry)', () => {
    const { s, g, ground, body } = realmKit();
    const r = hitRealmBlock(s, g, ground, 1000, 0, always(0), body, { quick: true }); // grass: 1 hit with Quick break
    if (!r.ok) throw new Error(r.problem);
    expect(dropLying(r.state, 'dirt_seed')).toBe(true);
    let st = r.state;
    let picked = 0;
    for (let t = 1100; t <= 1000 + DROP_PICKUP_DELAY_MS + 2000; t += 100) {
      const step = stepRealmDrops(st, body, 100, t);
      st = step.state;
      picked += step.picked.length;
    }
    expect(picked).toBe(3); // dirt, its seed and (S3, rng 0) a madder seed from the wild grass
    expect(st.realm.drops).toEqual([]);
    expect(st.player.materials.dirt).toBe(21);
    expect(st.ledger.filter((e) => e.reason === 'pickup').length).toBe(3);
    expect(ledgerMaterials(st).dirt_seed).toBe(6);
  });

  it('a player drop lies on the land beside the body, never in a room, and comes back when they step to it', () => {
    const { s, g, body } = realmKit();
    const r = dropRealmItem(s, g, 'dirt', 5, body, { x: 0, y: 1 }, 0);
    if (!r.ok) throw new Error(r.problem);
    expect(r.state.rooms.every((x) => (x.drops ?? []).length === 0)).toBe(true);
    expect(r.state.realm.drops).toHaveLength(1);
    expect(r.drop).toMatchObject({ item: 'dirt', qty: 5, by: 'player', lvl: body.y });
    expect(r.state.player.materials.dirt).toBe(15);
    let st = r.state;
    for (let t = 100; t <= 10_000; t += 100) st = stepRealmDrops(st, body, 100, t, { grid: g }).state;
    const d = st.realm.drops[0]!;
    expect(Math.hypot(d.x / BUILD_CELL - body.x, d.y / BUILD_CELL - body.z)).toBeGreaterThan(0.75);
    const there = { ...body, x: d.x / BUILD_CELL, z: d.y / BUILD_CELL };
    for (let t = 10_100; t <= 11_000; t += 100) st = stepRealmDrops(st, there, 100, t, { grid: g }).state;
    expect(st.realm.drops).toEqual([]);
    expect(st.player.materials.dirt).toBe(20);
    expect(ledgerMaterials(st).dirt).toBe(ledgerMaterials(s).dirt);
    expect(dropRealmItem(s, g, 'dirt', 999, body, { x: 0, y: 1 }, 0)).toEqual({ ok: false, problem: 'not_enough' });
  });

  it('a body more than REALM_DROP_LEVELS levels away does not pull it', () => {
    const { s, body, ground } = realmKit();
    const st = popRealmBreakDrops(s, { ...ground, y: ground.y - 4 }, { dirt: 1 }, 'block_break', 0);
    let cur = st;
    for (let t = 100; t <= 3000; t += 100) cur = stepRealmDrops(cur, body, 100, t).state;
    expect(cur.realm.drops.length).toBe(1);
    expect(cur.player.materials.dirt).toBe(20);
  });

  it('bankExpiredDrops ends the life of realm drops (back in the bag, note expired)', () => {
    const { s, ground } = realmKit();
    const st = popRealmBreakDrops(s, ground, { dirt: 2 }, 'block_break', 0);
    expect(bankExpiredDrops(st, DROP_LIFE_MS - 1).banked).toEqual([]);
    const b = bankExpiredDrops(st, DROP_LIFE_MS);
    expect(b.banked.length).toBe(1);
    expect(b.state.realm.drops).toEqual([]);
    expect(b.state.player.materials.dirt).toBe(22);
    expect(b.state.ledger.at(-1)).toMatchObject({ reason: 'pickup', note: 'expired block_break' });
  });

  it('past ROOM_DROP_CAP a drop merges into the nearest pile of the same item on the same level', () => {
    const { s, ground } = realmKit();
    let st = s;
    for (let i = 0; i < ROOM_DROP_CAP; i++) st = addRealmDrops(st, ground, [{ item: 'stone', qty: 1 }], { by: 'break', from: 'block_break', now: 0 }).state;
    const more = addRealmDrops(st, ground, [{ item: 'stone', qty: 1 }], { by: 'break', from: 'block_break', now: 5 });
    expect(more.state.realm.drops.length).toBe(ROOM_DROP_CAP);
    expect(more.state.realm.drops.reduce((n, d) => n + d.qty, 0)).toBe(ROOM_DROP_CAP + 1);
    const other = addRealmDrops(st, { ...ground, y: ground.y + 3 }, [{ item: 'stone', qty: 1 }], { by: 'break', from: 'block_break', now: 5 });
    expect(other.overflow).toEqual([{ item: 'stone', qty: 1 }]);
  });

  it('TESTER 20 DEC CLARITY 4: a harvest punched from the corner of reach (3 + 3 columns away) still flies into the bag', () => {
    const { s, body, ground } = realmKit();
    const cell = { x: Math.floor(body.x) + 3, y: ground.y, z: Math.floor(body.z) + 3 };
    let cur = popRealmBreakDrops(s, cell, { turnip: 2 }, 'harvest', 0);
    for (let t = 100; t <= DROP_PICKUP_DELAY_MS + 4000; t += 100) cur = stepRealmDrops(cur, { ...body, y: ground.y + 1 }, 100, t).state;
    expect(cur.realm.drops).toEqual([]);
    expect(cur.player.materials.turnip ?? 0).toBe((s.player.materials.turnip ?? 0) + 2);
  });
});
