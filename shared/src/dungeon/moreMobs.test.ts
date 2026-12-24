// MORE MONSTERS (24 Dec): what each of the five asks of the player, and that they only live in runs started with them.
import { describe, expect, it } from 'vitest';
import { BELL_RING_MS, LID_BROKEN_MS, MITE_RUN_MS, WORM_UP_MISS_MS, type EnemyKind } from '../config.ts';
import { seededRng } from '../rng.ts';
import { actionTarget, isFoe } from './combat.ts';
import { generateFloor } from './generate.ts';
import { ladderHintOn } from './mineStep.ts';
import { applyCryptMobs, applyMineMobs, lidGuards, richCells } from './moreMobs.ts';
import { caveFloor, newCaveRun, newRun, type DungeonInput, type DungeonRun, type RunEvent } from './run.ts';
import { step } from './step.ts';
import { enemyAt, openMap, testRun } from './testRun.ts';
import { inDanger } from './unstuck.ts';

const rng = seededRng(5);
function play(run: DungeonRun, ms: number, inputs: DungeonInput[] = []): { r: DungeonRun; ev: RunEvent[] } {
  let r = step(run, inputs, 0, rng);
  const ev = [...r.events];
  for (let t = 0; t < ms; t += 100) {
    r = step(r, [], 100, rng);
    ev.push(...r.events);
  }
  return { r, ev };
}
/** A foe that rests, so its own blow does not get in the way. */
const crypt = (kind: EnemyKind, dx: number): DungeonRun => ({ ...testRun({ at: { x: 160, y: 160 }, enemies: [{ ...enemyAt(1, 160 + dx, 160, kind), cooldownMs: 9000 }] }), fight2: true, foeMoves: true });
/** A small open mine floor (no nodes) with one critter. */
function mine(kind: EnemyKind, dx: number, kinds: Record<number, 'gold_vein'> = {}): DungeonRun {
  const map = openMap();
  const run = testRun({ map, at: { x: 176, y: 176 }, enemies: [{ ...enemyAt(1, 176 + dx, 176, kind), ...(kind === 'glint_beetle' ? {} : { hid: true as const }) }] });
  const all = map.blocks.map((b, i) => kinds[i] ?? (b === 'wall' ? ('bedrock' as const) : ('' as const)));
  for (const i of Object.keys(kinds)) map.blocks[Number(i)] = 'wall';
  return { ...run, place: 'mine', critters: true, dig: { depth: 3, kinds: all, hits: {}, hazards: [], rare: Object.keys(kinds).map(Number), rev: 0, cave: true, ladder: 0, mobs: 0 } };
}

describe('spawns', () => {
  it('the crypt changes kinds only, keeps ids and places, and floor 1 stays as it was', () => {
    let wardens = 0;
    let bells = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const one = generateFloor(seed, 1, 2);
      expect(applyCryptMobs(one, seed, 1)).toBe(one);
      const plan = generateFloor(seed, 2, 2);
      const got = applyCryptMobs(plan, seed, 2);
      expect(applyCryptMobs(plan, seed, 2)).toEqual(got);
      got.enemies.forEach((e, i) => {
        const was = plan.enemies[i]!;
        expect([e.id, e.x, e.y]).toEqual([was.id, was.x, was.y]);
        if (e.kind !== was.kind) expect(['skeleton', 'ash_bowman', 'twin_ooze']).toContain(was.kind);
        wardens += Number(e.kind === 'lid_warden');
        bells += Number(e.kind === 'bell_keeper');
      });
    }
    expect(wardens).toBeGreaterThan(30);
    expect(bells).toBeGreaterThan(30);
  });

  it('the mine keeps half its slimes and bats, the warden stays, and a beetle only comes where a rich vein stands', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 80; seed++) {
      for (const depth of [1, 3, 5]) {
        const cave = caveFloor(seed, depth, null, false);
        const got = applyMineMobs(cave, seed, depth, false);
        for (const e of got.enemies) seen.add(e.kind);
        const added = got.enemies.length - cave.enemies.length;
        expect(added).toBe(got.enemies.filter((e) => e.kind === 'glint_beetle').length);
        if (added) expect(richCells(got.dig, false).length).toBeGreaterThan(0);
        if (depth === 1) expect(got.enemies).toEqual(cave.enemies);
        const plain = (l: typeof got.enemies): number => l.filter((e) => e.kind === 'slime' || e.kind === 'bat').length;
        expect(plain(got.enemies)).toBe(depth === 1 ? plain(cave.enemies) : Math.floor(plain(cave.enemies) / 2));
      }
    }
    for (const k of ['pebble_mite', 'rock_worm', 'glint_beetle']) expect(seen.has(k)).toBe(true);
  });

  it('only a run started with the switch has them', () => {
    const o = { seed: 4, round: 2 as const, xp: 0, gear: [], potions: 0, fight2: true };
    expect(newRun(o).mobs2).toBeUndefined();
    expect(newRun({ ...o, mobs2: true }).mobs2).toBe(true);
    expect(newRun({ ...o, fight2: false, mobs2: true }).mobs2).toBeUndefined();
    expect(newCaveRun({ ...o, depth: 3 }).enemies.some((e) => e.hid)).toBe(false);
  });
});

describe('Lid Warden', () => {
  it('takes blows from the front, not from behind, and turns too slowly for a roll past it', () => {
    const { r } = play(crypt('lid_warden', 34), 100);
    const e = r.enemies[0]!;
    expect(lidGuards(e, r.player)).toBe(true);
    expect(lidGuards(e, { x: e.x + 34, y: e.y })).toBe(false);
    const past = play({ ...r, player: { ...r.player, x: e.x + 34 } }, 300).r;
    expect(lidGuards(past.enemies[0]!, past.player)).toBe(false);
  });

  it('a held button still fells it: two blows glance off, the finisher knocks the lid aside', () => {
    const start = play(crypt('lid_warden', 34), 100).r;
    const { r, ev } = play(start, 1000, [{ t: 'attack', hold: true }]);
    const at = ev.findIndex((e) => e.t === 'hit');
    expect(ev.slice(0, at).filter((e) => e.t === 'blocked')).toHaveLength(2);
    expect(ev[at]).toMatchObject({ finisher: true });
    expect(r.enemies[0]?.guardMs ?? LID_BROKEN_MS).toBeGreaterThan(0);
    expect(play(r, 5000).r.enemies).toHaveLength(0);
  });
});

describe('Bell Keeper', () => {
  const withPack = (): DungeonRun => {
    const map = { ...openMap(20, 12), rooms: [{ x: 1, y: 1, w: 7, h: 10 }, { x: 12, y: 1, w: 7, h: 10 }] };
    const run = testRun({ map, at: { x: 80, y: 176 }, enemies: [enemyAt(1, 200, 176, 'bell_keeper'), enemyAt(2, 500, 176, 'skeleton'), enemyAt(3, 520, 200, 'bat')] });
    return { ...run, fight2: true, foeMoves: true, life: true, packs: [{ room: 0, ids: [1] }, { room: 1, ids: [2, 3] }] };
  };

  it('its ring wakes the one sleeping room, and they come from any distance', () => {
    const early = play(withPack(), BELL_RING_MS - 200);
    expect(early.r.packs![1]!.woke).toBeUndefined();
    const { r, ev } = play(early.r, 600);
    expect(ev).toContainEqual({ t: 'bell', enemyId: 1, called: 2 });
    expect(r.packs![1]!.woke).toBe(true);
    expect(r.enemies.filter((e) => e.called).map((e) => e.id)).toEqual([2, 3]);
    const x = r.enemies.find((e) => e.id === 2)!.x;
    expect(play(r, 1000).r.enemies.find((e) => e.id === 2)!.x).toBeLessThan(x);
  });

  it('felled in time, nobody wakes; a finisher breaks the ring off', () => {
    const run = play(withPack(), 300).r;
    expect(run.enemies[0]!.ringing).toBe(true);
    const gone = play({ ...run, enemies: run.enemies.slice(1) }, 3000);
    expect(gone.ev.some((e) => e.t === 'bell')).toBe(false);
    const broken = play({ ...run, enemies: run.enemies.map((e) => (e.id === 1 ? { ...e, windupMs: 0, staggerMs: 300 } : e)) }, 2000);
    expect(broken.ev.some((e) => e.t === 'bell')).toBe(false);
  });
});

describe('Pebble Mite', () => {
  it('is a rock until you come near, then it runs and digs itself in', () => {
    const still = play(mine('pebble_mite', 90), 1000);
    expect(still.r.enemies[0]!.hid).toBe(true);
    expect(actionTarget(still.r, { x: 1, y: 0 }, 0, null, 200)).toBeNull();
    const { r, ev } = play(mine('pebble_mite', 40), 1000);
    expect(ev.some((e) => e.t === 'mite_run')).toBe(true);
    expect(isFoe(r.enemies[0]!)).toBe(true);
    expect(Math.hypot(r.enemies[0]!.x - r.player.x, r.enemies[0]!.y - r.player.y)).toBeGreaterThan(80);
    const end = play(r, MITE_RUN_MS);
    expect(end.r.enemies).toHaveLength(0);
    expect(end.ev.some((e) => e.t === 'critter_gone')).toBe(true);
    expect(end.r.player.hp).toBe(end.r.player.maxHp);
  });

  it('caught, it gives up one ore', () => {
    const run = mine('pebble_mite', 30);
    run.enemies[0]!.hp = 1;
    const { r, ev } = play(run, 1500, [{ t: 'click_enemy', id: 1 }]);
    expect(ev.some((e) => e.t === 'kill')).toBe(true);
    expect([...(r.drops ?? []).map((d) => d.item), ...r.bag.slots.map((s) => (s.kind === 'material' ? s.id : ''))]).toContain('copper_ore');
  });
});

describe('Rock Worm', () => {
  it('cannot be hit under the floor; stepping off the bulge makes it bite into nothing and stand there longer', () => {
    const run = mine('rock_worm', 60);
    expect(step(run, [{ t: 'click_enemy', id: 1 }], 0, rng).player.targetEnemyId).toBeNull();
    const bulge = play(run, 300).r;
    expect(bulge.enemies[0]!.spot).toEqual({ x: 176, y: 176 });
    const { r, ev } = play({ ...bulge, player: { ...bulge.player, x: 260 } }, 900);
    expect(ev).toContainEqual({ t: 'worm_up', enemyId: 1, x: 176, y: 176, hit: false });
    expect(r.player.hp).toBe(r.player.maxHp);
    expect(isFoe(r.enemies[0]!)).toBe(true);
    expect(play(r, WORM_UP_MISS_MS).r.enemies[0]!.hid).toBe(true);
  });

  it('standing still hurts', () => {
    const { r, ev } = play(mine('rock_worm', 60), 1300);
    expect(ev.some((e) => e.t === 'worm_up' && e.hit)).toBe(true);
    expect(r.lastHitBy).toBe('rock_worm');
  });
});

describe('Glint Beetle', () => {
  it('leads to the rich vein, waits for you, cannot be hit, and flies off when the vein is gone', () => {
    const cell = 5 * 12 + 9; // three blocks to the right of the player
    const run = mine('glint_beetle', 20, { [cell]: 'gold_vein' });
    expect(step(run, [{ t: 'attack' }], 0, rng).events).toContainEqual({ t: 'no_target' });
    expect(inDanger(run)).toBe(false);
    const far = play({ ...run, player: { ...run.player, x: 48, y: 336 } }, 1000).r.enemies[0]!;
    expect(far.x).toBe(196);
    const { r, ev } = play(run, 2500);
    expect(ev).toContainEqual({ t: 'beetle_vein', enemyId: 1, cell });
    expect(Math.hypot(r.enemies[0]!.x - (9.5 * 32), r.enemies[0]!.y - (5.5 * 32))).toBeLessThan(34);
    const dug = { ...r, dig: { ...r.dig!, kinds: r.dig!.kinds.map((k, i) => (i === cell ? ('' as const) : k)) } };
    expect(play(dug, 300).r.enemies).toHaveLength(0);
  });

  it('harmless critters never hold back the ladder hint', () => {
    const run = mine('glint_beetle', 20);
    expect(ladderHintOn({ ...run, dig: { ...run.dig!, mobs: 1 } })).toBe(true);
    expect(ladderHintOn(run)).toBe(false);
  });
});
