// WG1 TREE RULES: wild trees from the seed (gen 1), chop with the woodcut numbers, regrow, saplings plant and grow, the cap, guards, no gems.
import { describe, expect, it } from 'vitest';
import { AXE_COOLDOWN_MS, TREE_HITS, TREE_WOOD_MAX, TREE_WOOD_MIN } from '../config/lakeside.ts';
import { REALM_MAX, REALM_START_SIZE } from '../config/realm.ts';
import { REALM_TREE_CAP, REALM_TREE_DOOR_CLEAR, REALM_TREE_REGROW_MS, REALM_TREE_SPACING, REALM_WILD_TREE_MAX } from '../config/realmTrees.ts';
import { plantSeed } from '../farm.ts';
import { applyChange } from '../ledger.ts';
import { readSave, toSaveText } from '../save.ts';
import { repairState } from '../saveRepair.ts';
import { seedGrowMs, isSpliceable } from '../seeds.ts';
import { getTreeKind } from '../treeData.ts';
import type { GameState } from '../gameState.ts';
import type { Rng } from '../types.ts';
import { getCell, R_AIR, R_GRASS } from './grid.ts';
import { placeRealmBlock, writeRealmCell } from './place.ts';
import { plantRealmSeed } from './plants.ts';
import { seededPlot, tavernPlot } from './plots.ts';
import { hitRealmBlock } from './punch.ts';
import { realmKey } from './state.ts';
import { groundAt } from './terrain.ts';
import { always, realmKit } from './testKit.ts';
import { giveBasicTools } from '../toolNeed.ts';
import { chopRealmTree, plantRealmTree, plantedTreeCount, realmRegrowMs, realmTreeAt, realmTrees, realmTreeTrunkAt, realmTreeTrunkCells, wildTreesOf } from './trees.ts';

const swing = (s: GameState, g: Parameters<typeof chopRealmTree>[1], host: { x: number; y: number; z: number }, at: number, rng: Rng = always(0.5)) =>
  chopRealmTree(giveBasicTools(s, 'axe'), g, host, at, at - AXE_COOLDOWN_MS, rng, null, false); // TOOLS 21 DEC: chopping needs an axe

/** Fells the tree on `host` with the fist (TREE_HITS swings). */
function fell(s: GameState, g: Parameters<typeof chopRealmTree>[1], host: { x: number; y: number; z: number }, at: number, rng: Rng = always(0.5)) {
  let st = s;
  for (let i = 0; i < TREE_HITS - 1; i++) {
    const r = swing(st, g, host, at + i * AXE_COOLDOWN_MS, rng);
    if (!r.ok || r.kind !== 'hit') throw new Error('expected a hit');
    st = r.state;
  }
  const r = swing(st, g, host, at + TREE_HITS * AXE_COOLDOWN_MS, rng);
  if (!r.ok || r.kind !== 'felled') throw new Error(`expected a fell, got ${JSON.stringify(r)}`);
  return r;
}

describe('wild trees (computed from the seed)', () => {
  it('are pure, capped, spaced, on the grass top, never on/next to a plot, near the doorstep or outside the land', () => {
    const { s } = realmKit();
    for (const seed of [s.realm.seed, 1, 2, 77, 123456]) {
      for (const size of [REALM_START_SIZE, 40, REALM_MAX]) {
        const land = { gen: 1, seed, size };
        const a = wildTreesOf(land);
        expect(wildTreesOf({ ...land })).toEqual(a);
        expect(a.length).toBeLessThanOrEqual(REALM_WILD_TREE_MAX);
        const door = tavernPlot(land).door;
        const lo = Math.floor((REALM_MAX - size) / 2);
        for (const t of a) {
          expect(t.y).toBe(groundAt(1, seed, t.x, t.z));
          expect(t.x >= lo && t.z >= lo && t.x < lo + size && t.z < lo + size).toBe(true);
          expect(Math.max(Math.abs(t.x - door.x), Math.abs(t.z - door.z))).toBeGreaterThan(REALM_TREE_DOOR_CLEAR);
          for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) expect(seededPlot(land, t.x + dx, t.z + dz)).toBeNull();
          for (const o of a) if (o !== t) expect(Math.max(Math.abs(o.x - t.x), Math.abs(o.z - t.z))).toBeGreaterThanOrEqual(REALM_TREE_SPACING);
          expect(getTreeKind(t.kind).nearWater).not.toBe(true);
        }
      }
    }
  });

  it('a fresh realm shows every wild tree grown; an unknown generator has none', () => {
    const { s, g } = realmKit();
    const trees = realmTrees(s.realm, g, 0);
    expect(trees.length).toBe(wildTreesOf(s.realm).length);
    expect(trees.every((t) => t.wild && t.stage === 'grown' && t.hits === 0 && t.blocksUp === 2)).toBe(true);
    expect(s.realm.trees).toBeUndefined();
    expect(wildTreesOf({ gen: 3, seed: 1, size: 24 })).toEqual([]); // gen 2 brings its own spots (gen2Land.test.ts)
  });

  it('no tree on a changed column (a block in the trunk cells, or the grass host gone)', () => {
    const { s, g } = realmKit();
    const t = wildTreesOf(s.realm)[0]!;
    expect(realmTreeAt(s.realm, g, t, 0)).not.toBeNull();
    const realm = writeRealmCell(s.realm, g, { x: t.x, y: t.y + 2, z: t.z }, 'stone');
    expect(realmTreeAt(realm, g, t, 0)).toBeNull();
    expect(realmTrees(realm, g, 0).some((v) => v.key === `${t.x},${t.y},${t.z}`)).toBe(false);
  });
});

describe('chop (the lakeside woodcut numbers, no gems)', () => {
  it('fist: TREE_HITS swings, the cooldown between, 2-3 wood, xp, a stump that regrows after REALM_TREE_REGROW_MS', () => {
    const { s, g } = realmKit();
    const t = wildTreesOf(s.realm)[0]!;
    const r1 = swing(s, g, t, 1000);
    expect(r1.ok && r1.kind === 'hit' && r1.hits === 1).toBe(true);
    if (!r1.ok) return;
    expect(chopRealmTree(r1.state, g, t, 1100, 1000, always(0.5), null)).toEqual({ ok: false, problem: 'cooldown' });
    const f = fell(s, g, t, 1000);
    const wood = f.state.player.materials.wood! - (s.player.materials.wood ?? 0);
    expect(wood).toBeGreaterThanOrEqual(TREE_WOOD_MIN);
    expect(wood).toBeLessThanOrEqual(TREE_WOOD_MAX);
    expect(f.state.player.wallet.gems).toBe(s.player.wallet.gems);
    expect(f.state.player.xp).toBe(s.player.xp + 2);
    expect(f.state.ledger.at(-1)?.reason === 'chop' || f.state.ledger.some((e) => e.reason === 'chop')).toBe(true);
    const at = 1000 + TREE_HITS * AXE_COOLDOWN_MS;
    const stump = realmTreeAt(f.state.realm, g, t, at + 1)!;
    expect(stump.stage).toBe('stump');
    expect(stump.blocksUp).toBe(1);
    const again = swing(f.state, g, t, at + 1000);
    expect(again.ok).toBe(false);
    if (!again.ok) {
      expect(again.problem).toBe('regrowing');
      expect(again.leftMs).toBe(REALM_TREE_REGROW_MS - 1000);
    }
    expect(realmTreeAt(f.state.realm, g, t, at + REALM_TREE_REGROW_MS)!.stage).toBe('grown');
    // The next chop prunes the stale stump record: the save only keeps what still says something.
    const later = swing(f.state, g, wildTreesOf(s.realm)[1]!, at + REALM_TREE_REGROW_MS);
    expect(later.ok).toBe(true);
    if (later.ok) expect(later.state.realm.trees?.[`${t.x},${t.y},${t.z}`]).toBeUndefined();
  });

  it('ground (default): the loot pops as realm drops at the trunk, not in the bag', () => {
    const { s, g } = realmKit();
    const t = wildTreesOf(s.realm)[0]!;
    let st = giveBasicTools(s, 'axe');
    let at = 1000;
    let last: ReturnType<typeof chopRealmTree> | null = null;
    for (let i = 0; i < TREE_HITS; i++, at += AXE_COOLDOWN_MS) {
      last = chopRealmTree(st, g, t, at, at - AXE_COOLDOWN_MS, always(0.5), null);
      if (last.ok) st = last.state;
    }
    expect(last?.ok && last.kind === 'felled').toBe(true);
    expect(st.player.materials.wood ?? 0).toBe(s.player.materials.wood ?? 0);
    expect(st.realm.drops.some((d) => d.item === 'wood' && d.lvl === t.y + 1)).toBe(true);
  });

  it('a wild fell drops its sapling by chance; the steel axe needs fewer swings', () => {
    const { s, g } = realmKit();
    const t = wildTreesOf(s.realm)[0]!;
    const sap = `${t.kind}_sapling` as const;
    expect(fell(s, g, t, 1000, always(0)).loot[sap]).toBe(1);
    expect(fell(s, g, t, 1000, always(0.99)).loot[sap]).toBeUndefined();
    const steel = { ...s, player: { ...s.player, gear: [...s.player.gear, 'steel_axe' as never] } };
    const a = swing(steel, g, t, 1000);
    expect(a.ok && a.kind === 'hit' && a.hits === 2).toBe(true);
  });

  it('reach: a body far away is refused with reach; no tree = no_tree', () => {
    const { s, g, body } = realmKit();
    const t = wildTreesOf(s.realm)[0]!;
    const far = { x: t.x + 20.5, y: body.y, z: t.z + 0.5 };
    expect(chopRealmTree(s, g, t, 1000, 0, always(0.5), far)).toEqual({ ok: false, problem: 'reach' });
    expect(chopRealmTree(s, g, { x: t.x, y: t.y - 1, z: t.z }, 1000, 0, always(0.5), null)).toEqual({ ok: false, problem: 'no_tree' });
  });

  it('trees never pay gems (many fells, any rng)', () => {
    const { s, g } = realmKit();
    let seedN = 1;
    const rng: Rng = () => {
      seedN = (seedN * 16807) % 2147483647;
      return seedN / 2147483647;
    };
    let st = s;
    let at = 1000;
    for (const t of wildTreesOf(s.realm)) {
      for (let i = 0; i < TREE_HITS; i++, at += AXE_COOLDOWN_MS) {
        const r = chopRealmTree(st, g, t, at, at - AXE_COOLDOWN_MS, rng, null, false);
        if (r.ok) st = r.state;
      }
    }
    expect(st.player.wallet.gems).toBe(s.player.wallet.gems);
  });
});

describe('saplings (seed items that grow tree entities)', () => {
  const kit = () => {
    const k = realmKit({ oak_sapling: 40, birch_sapling: 2, dirt_seed: 2 });
    // A free grass host 2 columns east of the spawn (the doorstep keeps its trees away).
    return { ...k, host: { x: k.sp.x + 2, y: k.sp.y - 1, z: k.sp.z } };
  };

  it('are seed items: not spliceable (until WG11), grow in the kind time, never in a room', () => {
    expect(isSpliceable('oak_sapling')).toBe(false);
    expect(seedGrowMs('rowan_sapling')).toBe(getTreeKind('rowan').growMs);
    const { s } = kit();
    const farm = s.rooms.find((r) => r.kind === 'farm')!;
    const res = plantSeed(s, farm.id, 0, 0, 'oak_sapling', 0, { avatar: null } as never);
    expect(res.ok).toBe(false);
  });

  it('738 reserves the future trunk above a sprout for building only', () => {
    const { s, g, host } = kit();
    const p = plantRealmSeed(applyChange(s, { reason: 'debug', materials: { dirt: 1 } }, 0)!, g, host, 'oak_sapling', 0, null);
    if (!p.ok) throw new Error(p.problem);
    const cell = { ...host, y: host.y + 2 };
    expect(realmTreeTrunkAt(p.state.realm, g, cell, 1)).toBeNull();
    const side = { ...cell, x: host.x + 1 };
    const realm = writeRealmCell(p.state.realm, g, side, 'dirt');
    expect(placeRealmBlock({ ...p.state, realm }, g, { ...side, n: [-1, 0, 0] }, 'dirt', 1, null)).toEqual({ ok: false, problem: 'tree' });
  });

  it('plant -> sprout -> young -> grown; chop only when grown; a felled planted tree is gone and gives 1+ saplings back', () => {
    const { s, g, host } = kit();
    expect(getCell(g, host.x, host.y, host.z)).toBe(R_GRASS);
    const p = plantRealmSeed(s, g, host, 'oak_sapling', 0, null); // realmPlant routes saplings here
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.state.player.materials.oak_sapling).toBe(39);
    expect(p.state.realm.plants[`${host.x},${host.y},${host.z}`]).toBeUndefined();
    const grow = getTreeKind('oak').growMs;
    expect(realmTreeAt(p.state.realm, g, host, 1)!.stage).toBe('sprout');
    expect(realmTreeAt(p.state.realm, g, host, grow / 2)!.stage).toBe('young');
    const early = swing(p.state, g, host, grow / 2);
    expect(!early.ok && early.problem).toBe('growing');
    const f = fell(p.state, g, host, grow);
    expect(f.loot.oak_sapling).toBeGreaterThanOrEqual(1);
    expect(realmTreeAt(f.state.realm, g, host, grow + 10_000)).toBeNull();
    expect(plantedTreeCount(f.state.realm)).toBe(0);
  });

  it('refusals: soil host only, 2 free cells above, spacing, not on a tree, the cap', () => {
    const { s, g, host } = kit();
    const wild = wildTreesOf(s.realm)[0]!;
    expect(plantRealmTree(s, g, wild, 'oak_sapling', 0, null)).toEqual({ ok: false, problem: 'taken' });
    expect(plantRealmTree(s, g, { x: wild.x + 1, y: wild.y, z: wild.z }, 'oak_sapling', 0, null)).toEqual({ ok: false, problem: 'tree_space' });
    const stoneRealm = writeRealmCell(s.realm, g, host, 'stone');
    expect(getCell(g, host.x, host.y, host.z)).not.toBe(R_GRASS);
    expect(plantRealmTree({ ...s, realm: stoneRealm }, g, host, 'oak_sapling', 0, null)).toEqual({ ok: false, problem: 'needs_soil' });
    writeRealmCell(stoneRealm, g, host, 'grass');
    expect(plantRealmTree(s, g, host, 'dirt_seed', 0, null)).toEqual({ ok: false, problem: 'unknown' });
    // Fill the cap with records (the rule counts them), then one more is refused.
    const trees: Record<string, { kind: string; plantedAt: number; readyAt: number; hits: number }> = {};
    for (let i = 0; i < REALM_TREE_CAP; i++) trees[`${i},1,0`] = { kind: 'oak', plantedAt: 0, readyAt: 1, hits: 0 };
    expect(plantRealmTree({ ...s, realm: { ...s.realm, trees } }, g, host, 'oak_sapling', 0, null)).toEqual({ ok: false, problem: 'too_many_trees' });
  });

  it('guards: no block into a trunk, the host does not break, no crop on a tree host', () => {
    const { s, g } = realmKit({ dirt: 5, turnip_seed: 2 });
    const t = wildTreesOf(s.realm)[0]!;
    expect(realmTreeTrunkAt(s.realm, g, { x: t.x, y: t.y + 2, z: t.z }, 0)).not.toBeNull();
    expect(realmTreeTrunkAt(s.realm, g, { x: t.x, y: t.y + 3, z: t.z }, 0)).toBeNull();
    expect(getCell(g, t.x, t.y + 1, t.z)).toBe(R_AIR);
    expect(placeRealmBlock(s, g, { x: t.x + 1, y: t.y + 1, z: t.z, n: [-1, 0, 0] }, 'dirt', 0, null)).toEqual({ ok: false, problem: 'tree' });
    expect(hitRealmBlock(s, g, t, 1000, 0, always(0.5), null)).toEqual({ ok: false, problem: 'tree' });
    expect(plantRealmSeed(s, g, t, 'turnip_seed', 0, null)).toEqual({ ok: false, problem: 'tree' });
  });
});

describe('AUDIT 27 DEC', () => {
  it('a stump on a land with many trees blocks one cell until it really regrows, not after the plain stump time', () => {
    const { s: s0, g } = realmKit({ dirt: 5 }, 2);
    const t = wildTreesOf(s0.realm)[0]!;
    const s: GameState = { ...s0, realm: { ...s0.realm, trees: { [realmKey(t)]: { kind: t.kind, hits: 0, felledAt: 0 } } } };
    const regrow = realmRegrowMs(s);
    const at = REALM_TREE_REGROW_MS + 1;
    expect(regrow).toBeGreaterThan(at);
    expect(realmTreeAt(s.realm, g, t, at, regrow)!.stage).toBe('stump');
    const over = { x: t.x, y: t.y + 2, z: t.z };
    expect(realmTreeTrunkAt(s.realm, g, over, at, regrow)).toBeNull();
    expect(realmTreeTrunkCells(s.realm, g, at, regrow).has(realmKey(over))).toBe(false);
    const realm = writeRealmCell(s.realm, g, { x: t.x + 1, y: t.y + 2, z: t.z }, 'stone');
    expect(placeRealmBlock({ ...s, realm }, g, { x: t.x + 1, y: t.y + 2, z: t.z, n: [-1, 0, 0] }, 'dirt', at, null).ok).toBe(true);
  });

  it('a wild tree never comes back through a plant on its spot; it does once the plant is gone', () => {
    const { s, g } = realmKit({});
    const t = wildTreesOf(s.realm)[0]!;
    const plants = { [realmKey(t)]: { seed: 'dirt_seed' as const, plantedAt: 0, readyAt: 9 } };
    const realm = { ...s.realm, plants };
    expect(realmTreeAt(realm, g, t, 0)).toBeNull();
    expect(realmTrees(realm, g, 0).some((v) => v.key === realmKey(t))).toBe(false);
    expect(realmTreeAt({ ...realm, plants: {} }, g, t, 0)).not.toBeNull();
  });
});

describe('the save (optional realm.trees, no SAVE bump)', () => {
  it('round-trips touched trees; a realm without trees loads; repair drops a broken record', () => {
    const { s, g } = realmKit();
    const t = wildTreesOf(s.realm)[0]!;
    const r = swing(s, g, t, 1000);
    if (!r.ok) throw new Error('hit');
    const back = readSave(toSaveText(r.state, 5));
    if (!back.ok) throw new Error(back.problem);
    expect(back.state.realm.trees).toEqual(r.state.realm.trees);
    const bad = applyChange(r.state, { reason: 'debug', materials: {} }, 0)!;
    const broken = { ...bad, realm: { ...bad.realm, trees: { ...bad.realm.trees, '1,1,1': { kind: 'palm', hits: 0, felledAt: null } } } } as unknown as GameState;
    const fixed = repairState(JSON.parse(JSON.stringify(broken)), true);
    expect((fixed.state as GameState).realm.trees?.['1,1,1']).toBeUndefined();
    expect(fixed.dropped).toBeGreaterThanOrEqual(1);
  });
});
