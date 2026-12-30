// ORE SIZES (26 Dec, owner: 'different sizes of ore'). An ore node of a cave floor is small (fewer hits, 1 ore), normal, or big (more hits,
// two nodes' worth of ore). One tool still hits ONE node: only its hits and its ore differ. The shares keep an hour's ore, value and gems the
// same: ORE_SIZE_SMALL.share = 3 x ORE_SIZE_BIG.share, a small node pays 2/3 of a normal one (1 of 1.5 ore on average) and a big one 2 x.
// The heart of a big vein (veinHeart.ts) is the biggest rock: it takes a big node's hits and pays its own extra ore.
// No new block or item, no saved shape: `dig.sizes` is a loose field of the run (missing = every node normal, as in a run saved before).
// Laid after the hearts with its own rng (salt 14000 + depth): nothing else on the floor moves. Pure.

import { GREAT_STONE_HITS, MINE_DAY_SIZES, ORE_SIZE_BIG, ORE_SIZE_SMALL } from '../config.ts';
import { floorRng } from './layoutCommon.ts';
import { getMineBlock } from './mineBlocks.ts';
import { isVeinKind } from './mineTally.ts';
import { findHits, geodeHits, geodeHitsDone } from './rockFinds.ts';
import type { DigState, DungeonMap, DungeonRun } from './run.ts';

export type OreSize = 'small' | 'normal' | 'big';

type Sized = Pick<DigState, 'kinds' | 'sizes'>;

/** The size of the node on a cell now (rock, rare blocks, hearts and ore in a wall are always normal). */
export const oreSizeAt = (d: Sized | undefined | null, cell: number): OreSize => (isVeinKind(d?.kinds[cell] ?? '', true) ? d!.sizes?.[cell] ?? 'normal' : 'normal');

/** The hits a node takes: its kind's own, by its size (never below 1); a crate or a cracked wall as before (findHits); a geode its own
 *  number. `fit` = the pick fittings (run.player.pickFit): without them the bar and the cracks would promise too many hits. */
export function nodeHits(d: Sized & Pick<DigState, 'finds' | 'hearts' | 'great'>, cell: number, fit?: DungeonRun['player']['pickFit']): number {
  const kind = d.kinds[cell];
  if (!kind) return 0;
  if (d.great?.cell === cell) return GREAT_STONE_HITS; // THE CALM MINE: the great stone on the ladder
  if (d.finds?.[cell]?.kind === 'geode') return geodeHits(fit?.geodeTapsLess); // one size, whatever the pickaxe
  const base = findHits(d, cell, getMineBlock(kind).hits, fit?.findHitsLess);
  const size = oreSizeAt(d, cell);
  const big = size === 'big' || (d.sizes !== undefined && d.hearts?.some((h) => h.cell === cell && h.kind === kind));
  return big ? Math.round(base * ORE_SIZE_BIG.hits) : size === 'small' ? Math.max(1, Math.round(base * ORE_SIZE_SMALL.hits)) : base;
}

/** Every node that took hits, with how many: a geode's timed taps from a visit saved before 30 Dec count too, so its cracks show at once. */
export function hitNodes(d: Pick<DigState, 'hits' | 'finds'>): Record<number, number> {
  const old = Object.keys(d.finds ?? {}).map(Number).filter((c) => d.finds![c]!.taps);
  return old.length === 0 ? d.hits : { ...d.hits, ...Object.fromEntries(old.map((c) => [c, geodeHitsDone(d, c)])) };
}

/** A cave floor with its ore sizes laid in (`on` false = the same plan back). */
export function withOreSizes<P extends { map: Pick<DungeonMap, 'cols'>; dig: DigState }>(plan: P, seed: number, depth: number, on: boolean): P {
  if (!on || !plan.dig.cave) return plan;
  const { dig } = plan;
  const rng = floorRng(seed, 14000 + depth);
  const keep = new Set([...(dig.hearts ?? []).map((h) => h.cell), ...(dig.walls ?? []).flatMap((v) => [...v.trunk, ...v.fork.flatMap((f) => f.cells)])]);
  const share = MINE_DAY_SIZES[dig.day ?? 'even'] ?? { small: ORE_SIZE_SMALL.share, big: ORE_SIZE_BIG.share };
  const sizes: Record<number, 'small' | 'big'> = {};
  dig.kinds.forEach((k, cell) => {
    if (!isVeinKind(k, true) || keep.has(cell) || dig.finds?.[cell]) return;
    const roll = rng();
    if (roll < share.big) sizes[cell] = 'big';
    else if (roll < share.big + share.small) sizes[cell] = 'small';
  });
  return { ...plan, dig: { ...dig, sizes } };
}
