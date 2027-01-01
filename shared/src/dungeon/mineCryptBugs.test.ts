import { expect, it } from 'vitest';
import { startPacks } from './fight2Packs.ts';
import { newCaveRun, type DungeonRun } from './run.ts';
import { addToBag } from './runBag.ts';
import { step } from './step.ts';
import { stopPoint } from './stopPoint.ts';
import { B, enemyAt, testRun } from './testRun.ts';

const mine = () => newCaveRun({ seed: 7, xp: 0, gear: [], potions: 0 });
const descend = (r: DungeonRun) => step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 0, () => 0);

it('keeps progress to the fifth rock and tenth swing across depths', () => {
  const r = mine();
  Object.assign(r.dig!, { rocksXp: 4, swings: 9, broken: 4 });
  const next = descend(r);
  expect(next.floor).toBe(2);
  expect(next.dig).toMatchObject({ rocksXp: 4, swings: 9 });
  expect(next.dig!.broken ?? 0).toBe(0);
  const c = 10, row = 10, cell = row * next.map.cols + c;
  for (const i of [cell, cell + 1]) {
    next.dig!.kinds[i] = 'stone';
    next.map.blocks[i] = 'wall';
    if (next.dig!.finds) delete next.dig!.finds[i];
  }
  Object.assign(next.player, { x: (c - 0.5) * B, y: (row + 0.5) * B, hitsPerSwing: 10, skill: { blastEvery: 10 } });
  const hit = step(next, [{ t: 'click_dig', c, r: row }], 0, () => 0);
  expect(hit.xpGained).toBe(next.xpGained + 1);
  expect(hit.dig!.kinds[cell + 1]).toBe('');
});

it('only queues a rhythm bonus for a rock already within reach', () => {
  const r = mine();
  r.player.pickReadyAt = 10;
  const cell = r.dig!.kinds.findIndex(k => k === 'stone');
  expect(cell).toBeGreaterThanOrEqual(0);
  const c = cell % r.map.cols;
  const row = Math.floor(cell / r.map.cols);
  const tap = (offset: number) => {
    Object.assign(r.player, { x: (c + offset + 0.5) * B, y: (row + 0.5) * B });
    return step(r, [{ t: 'click_dig', c, r: row, tap: true }], 0, () => 0).player;
  };
  expect(tap(1)).toMatchObject({ pendingDig: true, pendingTimed: true });
  expect(tap(4)).toMatchObject({ pendingDig: true, pendingTimed: false });
});

it('walks around a corner before hitting and excludes hidden foes from the finisher', () => {
  const x = 5 * B;
  const at = { x: x - 6, y: x + 12 };
  const hidden = enemyAt(1, x + 12, x - 6);
  const visible = enemyAt(2, x - 4, x - 8);
  const r = testRun({ at, enemies: [hidden, visible] });
  r.map.blocks[5 * r.map.cols + 5] = 'wall';
  r.fight2 = true;
  const waiting = step(r, [{ t: 'attack', id: 1, hold: true }], 0, () => 0);
  expect(waiting.player.pendingHit).toBe(true);
  expect(step(waiting, [], 300, () => 0).events.some(e => e.t === 'hit')).toBe(true);
  r.player.combo = { step: 2, at: 0 };
  const hit = step(r, [{ t: 'attack', id: 2 }], 0, () => 0);
  expect(hit.events.filter(e => e.t === 'hit')).toHaveLength(1);
});

function cornerFight(y: number) {
  const x = 5 * B;
  const r = testRun({ at: { x: x - 6, y }, enemies: [enemyAt(1, x + 12, x - 6)] });
  r.map.blocks[5 * r.map.cols + 5] = 'wall';
  return r;
}

it.each([false, true])('rounds a wall inside stopping distance before winding up (fight2=%s)', fight2 => {
  const r = cornerFight(5 * B + 9); // 18 across, 15 down: closer than either stop radius.
  if (fight2) r.fight2 = true;
  const first = step(r, [], 100, () => 0);
  expect(first.enemies[0]!.windupMs).toBe(0);
  expect(first.enemies[0]!.x).toBeLessThan(r.enemies[0]!.x);
  const next = step(first, [], 500, () => 0);
  expect(next.events.some(e => e.t === 'windup')).toBe(true);
});

it('does not start a melee attack through a wall corner', () => {
  const after = step(cornerFight(5 * B + 12), [], 100, () => 0);
  expect(after.enemies[0]!.windupMs).toBe(0);
  expect(after.events.some(e => e.t === 'windup')).toBe(false);
});

it('misses if the player steps behind the corner during the wind-up', () => {
  const ready = step(cornerFight(5 * B - 6), [], 100, () => 0);
  const duration = ready.enemies[0]!.windupMs;
  expect(duration).toBeGreaterThan(0);
  const land = () => step(ready, [], Math.ceil(duration / 100) * 100, () => 0);
  expect(land().player.hp).toBeLessThan(ready.player.hp);
  ready.player.y = 5 * B + 12;
  const missed = land();
  expect(missed.player.hp).toBe(ready.player.hp);
  expect(missed.events).toContainEqual({ t: 'enemy_miss', enemyId: 1 });
});

it('spends only the cache protection that went into the bank with the king', () => {
  const at = { x: 4 * B, y: 4 * B };
  const r = testRun({ at, enemies: [enemyAt(1, at.x + 15, at.y, 'bone_king', 1)] });
  r.caches = { floor: 1, total: 1, opened: 1, kept: [{ item: 'bone', qty: 3 }] };
  r.bag = addToBag(r.bag, [{ item: 'bone', qty: 2 }]).bag;
  const after = step(r, [{ t: 'attack', id: 1 }], 0, () => 0);
  expect(after.bossDefeated).toBe(true);
  expect(after.caches!.kept).toEqual([{ item: 'bone', qty: 1 }]);
  expect(r.caches.kept[0]!.qty).toBe(3);
});

function pair() {
  const at = { x: 4 * B, y: 4 * B };
  const r = testRun({ at, enemies: [1, 2].map(id => enemyAt(id, at.x + 20, at.y + id, 'slime', 1)) });
  r.packs = startPacks([{ room: 0, ids: [1, 2] }]);
  r.fight2 = true;
  return r;
}

it('warns about held loot without releasing it until descent', () => {
  const r = step(pair(), [{ t: 'attack', id: 1 }], 0, () => 0);
  const held = r.packs![0]!.held!;
  expect(held.pickups.length).toBeGreaterThan(0);
  const card = stopPoint(r);
  expect(card.risk?.calm).toBe(false);
  expect(r.packs![0]!.held).toBe(held);
  expect(card.carry).toBe(stopPoint(descend(r)).carry);
});

it('gives both gem drops distinct IDs when one finisher clears a pair', () => {
  const r = pair();
  r.player.combo = { step: 2, at: 0 };
  const after = step(r, [{ t: 'attack', id: 1 }], 0, () => 0);
  const ids = after.pickups.map(g => g.id);
  expect(ids.length).toBeGreaterThanOrEqual(2);
  expect(new Set(ids).size).toBe(ids.length);
});
