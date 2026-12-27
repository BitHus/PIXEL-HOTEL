import { describe, expect, it } from 'vitest';
import { CAVE_ORE_BAND, ORE_SIZE_BIG, ORE_SIZE_SMALL } from '../config.ts';
import { seededRng } from '../rng.ts';
import { simulateMine } from './caveSim.ts';
import { withSteadyGems } from './steadyGems.ts';
import { blockCenter } from './grid.ts';
import { getMineBlock, MINE_BLOCKS, type MineBlockId } from './mineBlocks.ts';
import { nodeHits, oreSizeAt, withOreSizes } from './oreSize.ts';
import { caveFloor, newCaveRun, type DungeonRun } from './run.ts';
import { step } from './step.ts';
import { withVeinHearts } from './veinHeart.ts';

const ORES = MINE_BLOCKS.filter((b) => b.drop && !b.filler && !b.rare).map((b) => b.id);

/** A real floor with one node of this kind and size beside the player; digs it and returns what came out. */
function digOne(kind: MineBlockId, size: 'small' | 'normal' | 'big', seed: number): { swings: number; ore: number; piles: number } {
  const r0 = newCaveRun({ seed: 4, xp: 0, gear: ['steel_pickaxe'], potions: 0, depth: 3, hollow: false });
  const { cols } = r0.map;
  const at = r0.dig!.kinds.findIndex((k, i) => k === '' && r0.dig!.kinds[i + 1] !== '' && r0.dig!.kinds[i + 1] !== 'bedrock' && i + 1 !== r0.dig!.ladder);
  const cell = at + 1;
  const p = blockCenter(at % cols, Math.floor(at / cols));
  let r: DungeonRun = {
    ...r0, enemies: [], player: { ...r0.player, x: p.x, y: p.y, hitsPerSwing: 1 },
    dig: { ...r0.dig!, kinds: r0.dig!.kinds.map((k, i) => (i === cell ? kind : k)), hazards: [], hearts: [], finds: {}, walls: [], sizes: size === 'normal' ? {} : { [cell]: size } },
  };
  const rng = seededRng(seed);
  const out = { swings: 1, ore: 0, piles: 0 };
  for (let i = 0; i < 600; i++) {
    r = step(r, [{ t: 'click_dig', c: cell % cols, r: Math.floor(cell / cols) }], 50, rng);
    for (const e of r.events) {
      if (e.t === 'dig') out.swings += 1;
      if (e.t === 'gem_drop') out.piles += 1;
    }
    if (r.dig!.kinds[cell] === '') break;
  }
  out.ore = (r.drops ?? []).reduce((a, d) => a + (d.item === getMineBlock(kind).drop!.item ? d.qty : 0), 0);
  return out;
}

describe('ore sizes', () => {
  it('a floor has small, normal and big nodes of its ores only; same seed = same sizes; nothing else moves', () => {
    const n = { small: 0, normal: 0, big: 0 };
    for (let seed = 1; seed <= 40; seed++) {
      for (const depth of [1, 4, 8]) {
        const plain = withVeinHearts(caveFloor(seed, depth, null, true), seed, depth, true);
        const p = withOreSizes(plain, seed, depth, true);
        expect(withOreSizes(plain, seed, depth, true)).toEqual(p);
        expect({ ...p.dig, sizes: undefined }).toEqual({ ...plain.dig, sizes: undefined });
        expect(withOreSizes(plain, seed, depth, false)).toBe(plain);
        for (const h of p.dig.hearts!) expect(p.dig.sizes![h.cell]).toBeUndefined();
        for (const c of Object.keys(p.dig.sizes!)) expect(ORES).toContain(p.dig.kinds[Number(c)]);
        p.dig.kinds.forEach((k, c) => void (ORES.includes(k as MineBlockId) && (n[oreSizeAt(p.dig, c)] += 1)));
      }
    }
    const all = n.small + n.normal + n.big;
    expect(n.small / all).toBeGreaterThan(ORE_SIZE_SMALL.share * 0.8);
    expect(n.small / all).toBeLessThan(ORE_SIZE_SMALL.share * 1.1);
    expect(n.big / all).toBeGreaterThan(ORE_SIZE_BIG.share * 0.7);
    expect(n.big / all).toBeLessThan(ORE_SIZE_BIG.share * 1.2);
  });

  it('every ore: small takes fewer hits than normal, big more; one swing hits one node', () => {
    for (const kind of ORES) {
      const [s, m, b] = (['small', 'normal', 'big'] as const).map((size) => digOne(kind, size, 3).swings);
      expect(s, kind).toBeLessThan(m!);
      expect(m, kind).toBe(getMineBlock(kind).hits);
      expect(b, kind).toBeGreaterThan(m!);
    }
  });

  it('small pays 1 ore, big 2 to 4; on average the shares pay what all-normal pays', () => {
    const avg = (size: 'small' | 'normal' | 'big'): number => {
      const got = Array.from({ length: 120 }, (_, i) => digOne('copper', size, 50 + i).ore);
      if (size === 'small') expect(got.every((x) => x === 1)).toBe(true);
      if (size === 'big') expect(got.every((x) => x >= 2 && x <= 4)).toBe(true);
      return got.reduce((a, x) => a + x, 0) / got.length;
    };
    const [s, m, b] = [avg('small'), avg('normal'), avg('big')];
    expect(b).toBeGreaterThan(m * 1.7);
    const mix = ORE_SIZE_SMALL.share * s + ORE_SIZE_BIG.share * b + (1 - ORE_SIZE_SMALL.share - ORE_SIZE_BIG.share) * m;
    expect(mix / m).toBeGreaterThan(0.95);
    expect(mix / m).toBeLessThan(1.05);
    expect(ORE_SIZE_SMALL.share).toBeCloseTo(3 * ORE_SIZE_BIG.share);
  });

  it('the heart takes a big rock\'s hits; crumbled ore and a run saved before sizes are normal; the choice goes down with you', () => {
    const r = Array.from({ length: 50 }, (_, i) => newCaveRun({ seed: i + 1, xp: 0, gear: [], potions: 0, depth: 3 })).find((x) => x.dig!.hearts!.length > 0 && Object.keys(x.dig!.sizes!).length > 0)!;
    const h = r.dig!.hearts![0]!;
    const base = getMineBlock(h.kind).hits;
    expect(nodeHits(r.dig!, h.cell)).toBe(Math.round(base * ORE_SIZE_BIG.hits));
    expect(nodeHits({ ...r.dig!, sizes: undefined }, h.cell)).toBe(base);
    const c = Number(Object.keys(r.dig!.sizes!)[0]);
    const stone = { ...r.dig!, kinds: r.dig!.kinds.map((k, i) => (i === c ? ('stone' as const) : k)), finds: {} };
    expect(oreSizeAt(stone, c)).toBe('normal');
    expect(nodeHits(stone, c)).toBe(getMineBlock('stone').hits);
    const down = (x: DungeonRun): DungeonRun => step({ ...x, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 50, seededRng(1));
    expect(down(r).dig!.sizes).toBeDefined();
    expect(down(newCaveRun({ seed: 3, xp: 0, gear: [], potions: 0, sizes: false })).dig!.sizes).toBeUndefined();
  });

  it('an hour pays the same ore and value as with normal ore only', () => {
    const play = (sizes: boolean) => {
      const runs = [101, 1078, 2055, 3032].map((seed) => withSteadyGems(() => simulateMine({ mode: 'cave', seed, ms: 20 * 60_000, detourMax: 40, sizes })));
      return { ore: runs.reduce((a, x) => a + x.ore, 0), value: runs.reduce((a, x) => a + x.value, 0), gems: runs.reduce((a, x) => a + x.oreGems, 0), stalls: runs.reduce((a, x) => a + x.stalls, 0) };
    };
    const [off, on] = [play(false), play(true)];
    expect(on.stalls).toBe(0);
    for (const k of ['ore', 'value', 'gems'] as const) {
      expect(on[k] / off[k], k).toBeGreaterThan(1 - CAVE_ORE_BAND / 2);
      expect(on[k] / off[k], k).toBeLessThan(1 + CAVE_ORE_BAND / 2);
    }
  });
});
