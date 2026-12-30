import { describe, expect, it } from 'vitest';
import { CAVE_ORE_BAND, CRATE_HITS, DIG_COLS, FOSSIL_BONE, GAS_DAMAGE, GAS_TELL_MS, GEODE_HITS, PICKAXE_COOLDOWN_MS, PICK_RHYTHM_MULT } from '../config.ts';
import { seededRng } from '../rng.ts';
import { blockCenter } from './grid.ts';
import type { MineBlockId } from './mineBlocks.ts';
import { caveRhythmVsDig } from './caveSim.ts';
import { withSteadyGems } from './steadyGems.ts';
import { newDigRun, type DungeonRun, type RockFind } from './run.ts';
import { hitNodes, nodeHits } from './oreSize.ts';
import { step } from './step.ts';

// D4 MINE PLAY (owner 14 Dec): M1 pick rhythm and M2 finds in the rock, on the real step().
const idx = (c: number, r: number): number => r * DIG_COLS + c;

/** A dig run on a clean stone floor: the player at (10,10), an open corridor (7..12, 10), no enemies or hazards. */
function run(extra: Partial<DungeonRun['player']> = {}): DungeonRun {
  const r0 = newDigRun({ seed: 7, xp: 0, gear: [], potions: 0 });
  const at = blockCenter(10, 10);
  const dig = { ...r0.dig!, hazards: [], rare: [], kinds: r0.dig!.kinds.map((k) => (k === '' ? 'stone' : k)) as (MineBlockId | '')[] };
  for (const c of [7, 8, 9, 10, 11, 12]) dig.kinds[idx(c, 10)] = '';
  const blocks = dig.kinds.map((k) => (k === '' ? 'floor' : 'wall')) as ('floor' | 'wall')[];
  return { ...r0, enemies: [], dig, map: { ...r0.map, blocks, exit: { c: 40, r: 60 }, spawn: at }, player: { ...r0.player, x: at.x, y: at.y, ...extra } };
}

function withKind(r: DungeonRun, c: number, row: number, kind: MineBlockId | '', hits = 0, find?: RockFind): DungeonRun {
  const kinds = r.dig!.kinds.slice();
  kinds[idx(c, row)] = kind;
  const blocks = r.map.blocks.slice();
  blocks[idx(c, row)] = kind === '' ? 'floor' : 'wall';
  const finds = { ...(r.dig!.finds ?? {}) };
  if (find) finds[idx(c, row)] = find;
  return { ...r, dig: { ...r.dig!, kinds, hits: { ...r.dig!.hits, ...(hits ? { [idx(c, row)]: hits } : {}) }, finds }, map: { ...r.map, blocks } };
}

const mat = (bag: DungeonRun['bag'], id: string): number => bag.slots.reduce((a, s) => a + (s.kind === 'material' && s.id === id ? s.qty : 0), 0);
const dig = (tap?: boolean) => ({ t: 'click_dig' as const, c: 11, r: 10, ...(tap ? { tap: true } : {}) });
const digEvent = (r: DungeonRun) => r.events.find((e) => e.t === 'dig' || e.t === 'dig_broken');

/** Plain rock that takes CRATE_HITS: a crate in dirt. */
const longRock = (r: DungeonRun, hits = 0): DungeonRun => withKind(r, 11, 10, 'dirt', hits, { kind: 'crate', holds: ['copper'] });

describe('M1 pick rhythm on the real step()', () => {
  it('the first swing is plain; a fresh tap as the pickaxe comes ready counts double (event timed)', () => {
    const s = seededRng(1);
    let r = longRock(run())
    r = step(r, [dig(true)], 0, s);
    expect(r.events).toContainEqual({ t: 'dig', cell: idx(11, 10), hits: 1 });
    r = step(r, [], PICKAXE_COOLDOWN_MS, s);
    r = step(r, [dig(true)], 0, s);
    expect(r.events).toContainEqual({ t: 'dig', cell: idx(11, 10), hits: 1 + PICK_RHYTHM_MULT, timed: true });
  });

  it('holding stays as today: a held repeat at the same moment counts once', () => {
    const s = seededRng(1);
    let r = longRock(run());
    r = step(r, [dig()], 0, s);
    r = step(r, [], PICKAXE_COOLDOWN_MS, s);
    r = step(r, [dig()], 0, s);
    expect(r.events).toContainEqual({ t: 'dig', cell: idx(11, 10), hits: 2 });
  });

  it('a timed tap just before ready is queued and lands timed on the ready tick', () => {
    const s = seededRng(1);
    let r = longRock(run());
    r = step(r, [dig(true)], 0, s);
    r = step(r, [], PICKAXE_COOLDOWN_MS - 100, s);
    r = step(r, [dig(true)], 0, s);
    expect(digEvent(r)).toBeUndefined();
    r = step(r, [], 100, s);
    expect(r.events).toContainEqual({ t: 'dig', cell: idx(11, 10), hits: 1 + PICK_RHYTHM_MULT, timed: true });
  });

  it('mashing never pays: a too-early tap makes the next swing plain, the one after is timed again', () => {
    const s = seededRng(1);
    let r = longRock(run());
    r = step(r, [dig(true)], 0, s); // hits 1, ready at 400
    r = step(r, [], 100, s);
    r = step(r, [dig(true)], 0, s); // 300 ms early: ignored, rhythm broken
    r = step(r, [], PICKAXE_COOLDOWN_MS - 100, s);
    r = step(r, [dig(true)], 0, s); // on the beat, but broken
    expect(r.events).toContainEqual({ t: 'dig', cell: idx(11, 10), hits: 2 });
    r = step(r, [], PICKAXE_COOLDOWN_MS, s);
    r = step(r, [dig(true)], 0, s);
    expect(r.events).toContainEqual({ t: 'dig_broken', cell: idx(11, 10), kind: 'dirt', timed: true, find: 'crate' });
  });

  it('a late tap (well after ready) is plain', () => {
    const s = seededRng(1);
    let r = longRock(run());
    r = step(r, [dig(true)], 0, s);
    r = step(r, [], PICKAXE_COOLDOWN_MS + 300, s);
    r = step(r, [dig(true)], 0, s);
    expect(r.events).toContainEqual({ t: 'dig', cell: idx(11, 10), hits: 2 });
  });

  it('an ore node never counts double: the rhythm adds no ore per hit', () => {
    const s = seededRng(1);
    let r = withKind(run(), 11, 10, 'iron');
    r = step(r, [dig(true)], 0, s);
    r = step(r, [], PICKAXE_COOLDOWN_MS, s);
    r = step(r, [dig(true)], 0, s);
    expect(r.events).toContainEqual({ t: 'dig', cell: idx(11, 10), hits: 2 });
  });

  it('still one block per hit: a timed break leaves every other block as it was', () => {
    const s = seededRng(1);
    let r = longRock(run({ pickReadyAt: PICKAXE_COOLDOWN_MS }), CRATE_HITS - 1);
    const before = r.dig!.kinds.slice();
    r = step(r, [], PICKAXE_COOLDOWN_MS, s);
    r = step(r, [dig(true)], 0, s);
    expect(r.events).toContainEqual({ t: 'dig_broken', cell: idx(11, 10), kind: 'dirt', timed: true, find: 'crate' });
    const changed = r.dig!.kinds.flatMap((k, i) => (k !== before[i] ? [i] : []));
    expect(changed).toEqual([idx(11, 10)]);
  });
});

describe('M2 finds in the rock on the real step()', () => {
  /** Swings until the geode opens (`tap` = on the beat), and the run after. */
  const openGeode = (tap: boolean, taps = 0): { n: number; r: DungeonRun } => {
    const s = seededRng(3);
    let r = withKind(run({ pickReadyAt: PICKAXE_COOLDOWN_MS }), 11, 10, 'crystal', 0, { kind: 'geode', taps });
    for (let n = 1; n <= 20; n++) {
      r = step(r, [], PICKAXE_COOLDOWN_MS, s);
      r = step(r, [dig(tap)], 0, s);
      if (r.events.some((e) => e.t === 'dig_broken')) return { n, r };
      expect(r.events).toContainEqual({ t: 'dig', cell: idx(11, 10), hits: taps * 2 + n * (tap ? 2 : 1), ...(tap ? { timed: true } : {}) }); // the cracks grow
    }
    throw new Error('the geode never opened');
  };

  it('a geode opens by holding in GEODE_HITS swings, by timed taps in half of them, and gives its rare item once', () => {
    expect(openGeode(true).n).toBe(GEODE_HITS / PICK_RHYTHM_MULT);
    const held = openGeode(false);
    expect(held.n).toBe(GEODE_HITS);
    expect(held.r.events).toContainEqual({ t: 'dig_broken', cell: idx(11, 10), kind: 'crystal', find: 'geode' });
    expect(held.r.dig!.finds?.[idx(11, 10)]).toBeUndefined();
    expect(mat(step(held.r, [], 1500, seededRng(9)).bag, 'crystal')).toBe(1);
  });

  it('a geode half open in a saved visit keeps its timed taps', () => {
    expect(openGeode(false, 2).n).toBe(GEODE_HITS - 2 * PICK_RHYTHM_MULT);
    // ...and shows them at once, before the first new hit; the bar counts to what the pick needs.
    const d = withKind(run(), 11, 10, 'crystal', 0, { kind: 'geode', taps: 2 }).dig!;
    expect(hitNodes(d)[idx(11, 10)]).toBe(2 * PICK_RHYTHM_MULT);
    expect(nodeHits(d, idx(11, 10))).toBe(GEODE_HITS);
    expect(nodeHits(d, idx(11, 10), { findHitsLess: 0, geodeTapsLess: 1, rhythmLateMs: 0 })).toBe(GEODE_HITS - PICK_RHYTHM_MULT);
  });

  it('a gas pocket hisses when broken and hurts GAS_DAMAGE if you stay', () => {
    const s = seededRng(3);
    let r = withKind(run(), 11, 10, 'stone', 1, { kind: 'gas' });
    const hp = r.player.hp;
    r = step(r, [dig(true)], 0, s);
    expect(r.events).toContainEqual({ t: 'dig_broken', cell: idx(11, 10), kind: 'stone', find: 'gas' });
    expect(r.events.some((e) => e.t === 'gas_hiss')).toBe(true);
    r = step(r, [], GAS_TELL_MS, s);
    expect(r.events).toContainEqual({ t: 'gas_burst', cell: idx(11, 10), damage: GAS_DAMAGE });
    expect(r.player.hp).toBe(hp - GAS_DAMAGE);
  });

  it('stepping away from the hiss in time takes no damage', () => {
    const s = seededRng(3);
    let r = withKind(run(), 11, 10, 'stone', 1, { kind: 'gas' });
    const hp = r.player.hp;
    r = step(r, [dig(true)], 0, s);
    const away = blockCenter(7, 10);
    r = step(r, [{ t: 'click_point', x: away.x, y: away.y }], GAS_TELL_MS, s);
    expect(r.events).toContainEqual({ t: 'gas_burst', cell: idx(11, 10), damage: 0 });
    expect(r.player.hp).toBe(hp);
  });

  it('a fossil gives bone (no stone, no ore)', () => {
    let r = withKind(run(), 11, 10, 'stone', 1, { kind: 'fossil' });
    r = step(r, [dig(true)], 0, () => 0);
    r = step(r, [], 1500, seededRng(9));
    expect(mat(r.bag, 'bone')).toBe(FOSSIL_BONE);
    expect(mat(r.bag, 'stone')).toBe(0);
  });

  it('a buried crate takes CRATE_HITS and gives the ore of the nodes it holds', () => {
    let r = withKind(run(), 11, 10, 'dirt', 0, { kind: 'crate', holds: ['copper', 'iron'] });
    r = step(r, [dig()], 0, seededRng(4));
    expect(r.events).toContainEqual({ t: 'dig', cell: idx(11, 10), hits: 1 }); // dirt alone breaks in 1
    r = withKind(r, 11, 10, 'dirt', CRATE_HITS - 1, { kind: 'crate', holds: ['copper', 'iron'] });
    r = step(r, [], PICKAXE_COOLDOWN_MS, seededRng(4));
    r = step(r, [dig()], 0, seededRng(4));
    expect(r.events).toContainEqual({ t: 'dig_broken', cell: idx(11, 10), kind: 'dirt', find: 'crate' });
    r = step(r, [], 1500, seededRng(9));
    expect(mat(r.bag, 'copper_ore')).toBeGreaterThanOrEqual(1);
    expect(mat(r.bag, 'iron_ore')).toBeGreaterThanOrEqual(1);
  });
});

// The balance gate: held play is guarded by balance.test (caveVsDig); here the upper end, a PERFECT rhythm bot.
describe('M1 balance: even a perfect rhythm stays inside the cave ore band', () => {
  it(`perfect-rhythm cave ore and ore-gem drops per focused hour within +-${CAVE_ORE_BAND * 100}% of the old dig mine, no stalls`, () => {
    const r = withSteadyGems(() => caveRhythmVsDig());
    expect(r.ore, `ore ratio ${r.ore.toFixed(3)}`).toBeLessThanOrEqual(1 + CAVE_ORE_BAND);
    expect(r.ore).toBeGreaterThanOrEqual(1 - CAVE_ORE_BAND);
    expect(r.gemDrops, `gem drop ratio ${r.gemDrops.toFixed(3)}`).toBeLessThanOrEqual(1 + CAVE_ORE_BAND);
    expect(r.cave.stalls).toBe(0);
  }, 180_000);
});
