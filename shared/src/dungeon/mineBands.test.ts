import { describe, expect, it } from 'vitest';
import { DIG_COLS, FINDS_SPAWN_CLEAR, MINE_DEEP_BANDS, PICKAXE_COOLDOWN_MS, VAULT_BLOCKS_MAX, VAULT_BLOCKS_MIN, VAULT_FROM_DEPTH, VAULT_WALL_HITS } from '../config.ts';
import { getBlockType } from '../blockTypes.ts';
import { seededRng } from '../rng.ts';
import { generateCaveFloor } from './caveGen.ts';
import { blockCenter } from './grid.ts';
import { bandRoll, deepBandAt, deepBlockDrop, planVault, vaultLoot, vaultWallHits } from './mineBands.ts';
import type { MineBlockId } from './mineBlocks.ts';
import { findHits } from './rockFinds.ts';
import { newDigRun, type DungeonRun, type RockFind } from './run.ts';
import { step } from './step.ts';

// D12 MINE 2 (docs/PLAN-DEPTH-14DEC.md Mine M3 + M4): deep bands drop building blocks, a cracked wall hides a vault.

describe('M3 deep bands', () => {
  it('depths 1-3 have no band; 4-6 marble, 7-8 quartz, 9 and deeper obsidian; off = none', () => {
    for (const d of [1, 2, 3]) expect(deepBandAt(d)).toBeNull();
    for (const d of [4, 5, 6]) expect(deepBandAt(d)?.block).toBe('marble');
    for (const d of [7, 8]) expect(deepBandAt(d)?.block).toBe('quartz');
    for (const d of [9, 10, 14]) expect(deepBandAt(d)?.block).toBe('obsidian');
    expect(deepBandAt(5, false)).toBeNull();
  });

  it('every band block is an existing block id (data reused, no new block)', () => {
    for (const b of MINE_DEEP_BANDS) expect(getBlockType(b.block).id).toBe(b.block);
  });

  it('only plain stone in a band drops a block, at about the band chance, the same every time', () => {
    for (const k of ['dirt', 'clay', 'iron', 'crystal'] as const) for (let c = 0; c < 400; c++) expect(deepBlockDrop(k, 3, 9, c)).toBeNull();
    for (let c = 0; c < 400; c++) expect(deepBlockDrop('stone', 3, 2, c)).toBeNull();
    for (const band of MINE_DEEP_BANDS) {
      let n = 0;
      const N = 40_000;
      for (let c = 0; c < N; c++) {
        const d = deepBlockDrop('stone', 1 + (c % 97), band.from, c);
        if (d) {
          n++;
          expect(d.block).toBe(band.block);
          expect(d.rank).toBe(getBlockType(band.block).rank);
        }
      }
      expect(n / N).toBeGreaterThan(band.chance * 0.8);
      expect(n / N).toBeLessThan(band.chance * 1.2);
    }
    expect(bandRoll(11, 5, 123)).toBe(bandRoll(11, 5, 123));
    expect(deepBlockDrop('stone', 11, 5, 123, false)).toBeNull();
  });

  it('a vault holds VAULT_BLOCKS_MIN..MAX of the band block; outside a band nothing', () => {
    const rng = seededRng(4);
    for (let i = 0; i < 50; i++) {
      const [l] = vaultLoot(8, rng);
      expect(l!.item).toBe('quartz');
      expect(l!.qty).toBeGreaterThanOrEqual(VAULT_BLOCKS_MIN);
      expect(l!.qty).toBeLessThanOrEqual(VAULT_BLOCKS_MAX);
    }
    expect(vaultLoot(2, rng)).toEqual([]);
    expect(findHits({ finds: { 4: { kind: 'vault', cells: [] } } }, 4, 2)).toBe(vaultWallHits(2));
    expect(vaultWallHits(2)).toBe(VAULT_WALL_HITS);
  });
});

describe('M4 vaults on the real cave floors', () => {
  it('a vault sits in a sealed bedrock notch away from the spawn; none above VAULT_FROM_DEPTH; seeded', () => {
    let vaults = 0;
    let floors = 0;
    for (let depth = 2; depth <= 10; depth++) {
      for (let seed = 1; seed <= 8; seed++) {
        const plan = generateCaveFloor(seed * 53, depth);
        const entries = Object.entries(plan.dig.finds ?? {}).filter(([, f]) => f.kind === 'vault');
        if (depth < VAULT_FROM_DEPTH) {
          expect(entries).toEqual([]);
          continue;
        }
        floors++;
        expect(entries.length).toBeLessThanOrEqual(1);
        for (const [key, f] of entries) {
          vaults++;
          const wall = Number(key);
          const cols = plan.map.cols;
          const kinds = plan.dig.kinds;
          expect(kinds[wall]).toBe('stone');
          expect(plan.map.blocks[wall]).toBe('wall');
          expect(f.cells).toHaveLength(4);
          for (const c of f.cells!) {
            expect(kinds[c]).toBe('bedrock');
            // Sealed: no vault cell touches open floor or a node (only bedrock, the vault or the wall).
            for (const n of [c - 1, c + 1, c - cols, c + cols]) expect(n === wall || f.cells!.includes(n) || kinds[n] === 'bedrock', `depth ${depth} seed ${seed}`).toBe(true);
          }
          const open = [wall - 1, wall + 1, wall - cols, wall + cols].filter((n) => kinds[n] === '');
          expect(open).toHaveLength(1);
          const sp = plan.map.spawn;
          const sc = Math.floor(sp.x / 32);
          const sr = Math.floor(sp.y / 32);
          expect(Math.abs((wall % cols) - sc) + Math.abs(Math.floor(wall / cols) - sr)).toBeGreaterThanOrEqual(FINDS_SPAWN_CLEAR);
        }
      }
    }
    expect(vaults).toBeGreaterThan(0);
    expect(vaults).toBeLessThan(floors);
    expect(generateCaveFloor(5 * 53, 7).dig.finds).toEqual(generateCaveFloor(5 * 53, 7).dig.finds);
  }, 60_000);

  it('planVault: off or shallow = none', () => {
    const plan = generateCaveFloor(77, 6);
    expect(planVault(77, 6, plan.dig.kinds, plan.map.cols, plan.map.rows, 0, 0, false)).toBeNull();
    expect(planVault(77, 2, plan.dig.kinds, plan.map.cols, plan.map.rows, 0, 0)).toBeNull();
  });
});

// On the real step(): a cave-flagged dig run on a clean stone floor, the player at (10,10), corridor (7..12, 10).
const idx = (c: number, r: number): number => r * DIG_COLS + c;
function run(depth: number, seed = 7): DungeonRun {
  const r0 = newDigRun({ seed: 7, xp: 0, gear: [], potions: 0 });
  const at = blockCenter(10, 10);
  const dig = { ...r0.dig!, depth, cave: true, hazards: [], rare: [], kinds: r0.dig!.kinds.map((k) => (k === '' ? 'stone' : k)) as (MineBlockId | '')[] };
  for (const c of [7, 8, 9, 10, 11, 12]) dig.kinds[idx(c, 10)] = '';
  const blocks = dig.kinds.map((k) => (k === '' ? 'floor' : 'wall')) as ('floor' | 'wall')[];
  return { ...r0, enemies: [], dig, map: { ...r0.map, seed, blocks, exit: { c: 40, r: 60 }, spawn: at }, player: { ...r0.player, x: at.x, y: at.y } };
}
function put(r: DungeonRun, cell: number, kind: MineBlockId | '', find?: RockFind): DungeonRun {
  const kinds = r.dig!.kinds.slice();
  kinds[cell] = kind;
  const blocks = r.map.blocks.slice();
  blocks[cell] = kind === '' ? 'floor' : 'wall';
  const finds = { ...(r.dig!.finds ?? {}) };
  if (find) finds[cell] = find;
  return { ...r, dig: { ...r.dig!, kinds, finds }, map: { ...r.map, blocks } };
}
const mat = (r: DungeonRun, id: string): number =>
  r.bag.slots.reduce((a, s) => a + (s.kind === 'material' && s.id === id ? s.qty : 0), 0) + (r.drops ?? []).reduce((a, d) => a + (d.item === id ? d.qty : 0), 0);
const gems = (r: DungeonRun): number => r.bag.gems + r.pickups.length;

/** Swings at (11,10) until it breaks (at most 20 swings), collecting every event. */
function breakIt(r0: DungeonRun): { r: DungeonRun; events: DungeonRun['events'] } {
  let r = r0;
  const s = seededRng(3);
  const events: DungeonRun['events'] = [];
  for (let i = 0; i < 20 && r.dig!.kinds[idx(11, 10)]; i++) {
    r = step(r, [{ t: 'click_dig', c: 11, r: 10 }], 0, s);
    events.push(...r.events);
    r = step(r, [], PICKAXE_COOLDOWN_MS, s);
    events.push(...r.events);
  }
  r = step(r, [], 1500, s);
  events.push(...r.events);
  return { r, events };
}

describe('D12 on the real step()', () => {
  it('a deep-band stone whose roll hits drops the band block into the run (no stone, no gem)', () => {
    let seed = 1;
    while (!deepBlockDrop('stone', seed, 9, idx(11, 10))) seed++;
    const { r, events } = breakIt(put(run(9, seed), idx(11, 10), 'stone'));
    expect(events).toContainEqual({ t: 'deep_block', cell: idx(11, 10), item: 'obsidian' });
    expect(mat(r, 'obsidian')).toBe(1);
    expect(mat(r, 'stone')).toBe(0);
    expect(gems(r)).toBe(0);
  });

  it('a shallow stone never drops a band block', () => {
    let seed = 1;
    while (bandRoll(seed, 2, idx(11, 10)) >= 0.05) seed++;
    const { r, events } = breakIt(put(run(2, seed), idx(11, 10), 'stone'));
    expect(events.some((e) => e.t === 'deep_block')).toBe(false);
    expect(mat(r, 'marble') + mat(r, 'quartz') + mat(r, 'obsidian')).toBe(0);
  });

  it('the cracked wall takes VAULT_WALL_HITS, then the vault opens to floor and its blocks lie inside (no gem)', () => {
    const cells = [idx(11, 9), idx(11, 8), idx(12, 9), idx(12, 8)];
    let r = run(5, 4);
    for (const c of cells) r = put(r, c, 'bedrock');
    // A seed whose wall roll misses, so the wall is the vault and not a deep block.
    r = put(r, idx(11, 10), 'stone', { kind: 'vault', cells });
    const { r: after, events } = breakIt(r);
    // Plain stone breaks in 2 hits; the cracked wall shows hits up to VAULT_WALL_HITS - 1 first.
    expect(events).toContainEqual({ t: 'dig', cell: idx(11, 10), hits: VAULT_WALL_HITS - 1 });
    expect(events).toContainEqual({ t: 'vault_open', cell: idx(11, 10), cells });
    for (const c of cells) {
      expect(after.dig!.kinds[c]).toBe('');
      expect(after.map.blocks[c]).toBe('floor');
    }
    expect(after.dig!.finds?.[idx(11, 10)]).toBeUndefined();
    const n = mat(after, 'marble');
    expect(n).toBeGreaterThanOrEqual(VAULT_BLOCKS_MIN);
    expect(n).toBeLessThanOrEqual(VAULT_BLOCKS_MAX);
    expect(gems(after)).toBe(0);
  });
});

// The gem gate (LR1): band blocks pay no gem in the mine, but placed in a room and broken they roll the room break table. Over the
// band depths the blocks of ONE floor (every stone broken + its vault) may pay at most this many gems that way (all generations):
// a few deep floors an hour stay a small share of the mixed-hour gem income (about 419+ gems).
const ROOM_GEMS_PER_DEEP_FLOOR_MAX = 1.5;
describe('D12 gem gate', () => {
  it(`band blocks of one deep floor are worth at most ${ROOM_GEMS_PER_DEEP_FLOOR_MAX} room-break gems on average`, async () => {
    const { blockLineage } = await import('../balance.ts');
    for (let depth = 4; depth <= 10; depth++) {
      const band = deepBandAt(depth)!;
      const N = 12;
      let stone = 0;
      let vaults = 0;
      for (let s = 1; s <= N; s++) {
        const p = generateCaveFloor(s * 97, depth);
        stone += p.dig.kinds.filter((k) => k === 'stone').length;
        vaults += Object.values(p.dig.finds ?? {}).filter((f) => f.kind === 'vault').length;
      }
      const blocks = (stone / N) * band.chance + (vaults / N) * ((VAULT_BLOCKS_MIN + VAULT_BLOCKS_MAX) / 2);
      const gemsPerFloor = blocks * blockLineage(getBlockType(band.block).rank).gems;
      expect(gemsPerFloor, `depth ${depth}`).toBeLessThanOrEqual(ROOM_GEMS_PER_DEEP_FLOOR_MAX);
    }
  }, 60_000);
});
