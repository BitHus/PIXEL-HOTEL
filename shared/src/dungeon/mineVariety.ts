// EVERY RUN ANOTHER MINE (26 Dec, owner): what makes one mine visit different from the last, all from the run's seed.
//   MOOD of the whole run: flooded, mushrooms, crystal glow, old workings, or very dark with lanterns (light and things standing about; it
//     also leans the shapes and the caves its way).
//   DAY of a floor: how its ore lies. The same budget every day: 'even' as always, 'vein' one great vein and bigger ore, 'scatter' many
//     small loose ores, 'one' mostly one ore.
//   SPECIAL FLOOR, now and then (as Stardew's dark and mushroom floors), said in one short line as you arrive: an abandoned camp with a packed
//     crate, a glittering nook in the rock, a mushroom floor, a pitch-dark floor. What it holds comes OUT OF the floor's own ore.
// Only in a run started with `varied` (missing = the floors as before, so a saved run goes on unchanged). No new block or item. Pure.
import { CRATE_NODES, FINDS_SPAWN_CLEAR, MINE_DAY_WEIGHTS, MINE_SPECIAL_CAPS, MINE_SPECIAL_CAPS_ORE_LESS, MINE_SPECIAL_CHANCE, MINE_SPECIAL_FROM_DEPTH, MINE_SPECIAL_NOOK_ORE, MINE_SPECIAL_WEIGHTS, WALL_LOOSE_KEEP } from '../config.ts';
import type { Rng } from '../types.ts';
import { blockAt } from './grid.ts';
import { floorRng } from './layoutCommon.ts';
import { getMineBlock, type MineBlockId } from './mineBlocks.ts';
import { deepBandAt } from './mineBands.ts';
import { pickWeighted } from './mineGen.ts';
import type { DigState, DungeonMap, DungeonRun, RockFind } from './run.ts';

export type MineMoodId = 'flooded' | 'mushroom' | 'crystal' | 'works' | 'dark';
export type MineDay = 'even' | 'vein' | 'scatter' | 'one';
export type MineSpecialId = 'camp' | 'nook' | 'caps' | 'dark';

export interface MineSpecial {
  id: MineSpecialId;
  /** Where it is (the camp's fire, the nook's mouth); missing = the whole floor. */
  cell?: number;
}

export const MINE_MOODS: readonly MineMoodId[] = ['flooded', 'mushroom', 'crystal', 'works', 'dark'];

/** The mood of a whole mine run. */
export const mineMoodOf = (seed: number): MineMoodId => MINE_MOODS[Math.floor(floorRng(seed, 16000)() * MINE_MOODS.length)]!;
/** The mood a run is drawn with, or null (the crypt, a run saved before this). */
export const runMood = (r: Pick<DungeonRun, 'seed' | 'varied'>): MineMoodId | null => (r.varied ? mineMoodOf(r.seed) : null);

const weighted = <T extends string>(table: Readonly<Record<T, number>>): { id: T; weight: number }[] => (Object.keys(table) as T[]).map((id) => ({ id, weight: table[id] }));

/** The bold shaft leads to another floor than the calm one: its own rolls. */
const way = (bold: boolean): number => (bold ? 50 : 0);

/** How the ore of a depth lies. */
export const mineDayOf = (seed: number, depth: number, bold = false): MineDay => pickWeighted(floorRng(seed, 16100 + way(bold) + depth), weighted(MINE_DAY_WEIGHTS)).id;

/** The special of a depth, or null (most floors). */
export function mineSpecialOf(seed: number, depth: number, bold = false): MineSpecialId | null {
  if (depth < MINE_SPECIAL_FROM_DEPTH) return null;
  const rng = floorRng(seed, 16300 + way(bold) + depth);
  return rng() < MINE_SPECIAL_CHANCE ? pickWeighted(rng, weighted(MINE_SPECIAL_WEIGHTS)).id : null;
}

/** The one line as you come down. */
export const MINE_SPECIAL_LINES: Readonly<Record<MineSpecialId, string>> = {
  camp: 'Someone camped down here. The fire still burns.',
  nook: 'Something glitters behind the rock.',
  caps: 'It smells of mushrooms, everywhere.',
  dark: 'Pitch dark. Only the old lanterns burn.',
};

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

function shuffled<T>(rng: Rng, list: readonly T[]): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** A finished cave floor with its special laid in (the same plan back when there is none, or no room for it). */
export function withSpecial<P extends { map: DungeonMap; dig: DigState }>(plan: P, seed: number, depth: number, id: MineSpecialId | null = mineSpecialOf(seed, depth)): P {
  if (!id || !plan.dig.cave) return plan;
  const { map, dig } = plan;
  const { cols, rows } = map;
  const rng = floorRng(seed, 16400 + depth);
  const s = blockAt(map.spawn);
  const steps = (i: number): number => Math.abs((i % cols) - s.c) + Math.abs(Math.floor(i / cols) - s.r);
  const kinds = dig.kinds.slice();
  const blocks = map.blocks.slice();
  const finds: Record<number, RockFind> = { ...dig.finds };
  // Never touched: veins (today's too, and those in the walls), the ladder's rock, finds, cave-in tiles.
  const kept = new Set<number>([...(dig.seam ?? []), ...(dig.lodes ?? []).flat(), ...(dig.walls ?? []).flatMap((v) => [...v.trunk, ...v.fork.flatMap((f) => f.cells)]), ...(dig.ladder != null ? [dig.ladder] : [])]);
  const plainOre = (k: MineBlockId | ''): boolean => k !== '' && !getMineBlock(k).filler && !getMineBlock(k).rare && !getMineBlock(k).unbreakable && !getMineBlock(k).hard && !!getMineBlock(k).drop;
  const loose = shuffled(rng, kinds.flatMap((k, i) => (plainOre(k) && !kept.has(i) && !finds[i] ? [i] : [])));
  const spare = Math.max(0, loose.length - WALL_LOOSE_KEEP);
  const rock = (i: number): boolean => (kinds[i] === 'stone' || kinds[i] === 'dirt') && !kept.has(i) && !finds[i] && steps(i) >= FINDS_SPAWN_CLEAR;
  const done = (special: MineSpecial): P => ({ ...plan, map: { ...map, blocks }, dig: { ...dig, kinds, special, ...(Object.keys(finds).length > 0 ? { finds } : {}) } });

  if (id === 'dark') return done({ id });
  if (id === 'caps') {
    for (const i of loose.slice(0, Math.min(spare, MINE_SPECIAL_CAPS_ORE_LESS))) kinds[i] = 'stone';
    const band = deepBandAt(depth)?.block;
    const cap = band === 'quartz' || band === 'obsidian' ? 'glowcap' : 'brown_cap';
    for (const i of shuffled(rng, kinds.flatMap((_, i) => (rock(i) ? [i] : []))).slice(0, MINE_SPECIAL_CAPS)) {
      kinds[i] = 'dirt';
      finds[i] = { kind: 'cap', cap };
    }
    return done({ id });
  }
  if (id === 'camp') {
    // A fire on open floor against the rock, well away from where you come down, and a crate packed with the floor's own ore near it.
    const hazard = new Set(dig.hazards.map((h) => h.r * cols + h.c));
    const exit = map.exit.r * cols + map.exit.c;
    const spots = shuffled(rng, kinds.flatMap((k, i) => {
      if (k !== '' || hazard.has(i) || steps(i) < 9) return [];
      const near = N4.map(([dc, dr]) => i + dr * cols + dc);
      return near.some((n) => kinds[n] === 'bedrock' && !(dig.water ?? []).includes(n)) && near.filter((n) => kinds[n] === '').length >= 2 && !near.includes(exit) ? [i] : [];
    }));
    const packed = loose.slice(0, Math.min(spare, CRATE_NODES));
    const far = (a: number, b: number): number => Math.abs((a % cols) - (b % cols)) + Math.abs(Math.floor(a / cols) - Math.floor(b / cols));
    for (const cell of spots.slice(0, 30)) {
      const beds = kinds.flatMap((_, i) => (rock(i) && far(i, cell) <= 4 ? [i] : [])).sort((a, b) => far(a, cell) - far(b, cell));
      if (beds.length === 0 || packed.length === 0) continue;
      const holds = packed.map((c) => kinds[c] as MineBlockId);
      for (const c of packed) kinds[c] = 'stone';
      kinds[beds[0]!] = 'dirt';
      finds[beds[0]!] = { kind: 'crate', holds };
      return done({ id, cell });
    }
    return plan;
  }
  // The nook: a mouth in the rock and a little room of 3 x 2 behind it, its far side and corners full of the floor's own ore.
  const water = new Set(dig.water ?? []);
  const shut = new Set<number>([...kept, ...Object.values(finds).flatMap((f) => f.cells ?? [])]);
  const solid = (c: number, r: number): boolean => c >= 1 && r >= 1 && c < cols - 1 && r < rows - 1 && kinds[r * cols + c] === 'bedrock' && !water.has(r * cols + c) && !shut.has(r * cols + c);
  const room = shuffled(rng, kinds.map((_, i) => i).filter((i) => kinds[i] === 'bedrock' && steps(i) >= 6));
  for (const mouth of room) {
    const c = mouth % cols;
    const r = Math.floor(mouth / cols);
    for (const [dc, dr] of N4) {
      if (kinds[(r - dr) * cols + c - dc] !== '') continue;
      const at = (into: number, side: number): [number, number] => [c + dc * into - dr * side, r + dr * into + dc * side];
      let ok = solid(c, r) && solid(...at(0, 1)) && solid(...at(0, -1));
      for (let into = 1; into <= 3 && ok; into++) for (let side = -2; side <= 2 && ok; side++) ok = solid(...at(into, side));
      if (!ok) continue;
      const cell = (into: number, side: number): number => {
        const [cc, rr] = at(into, side);
        return rr * cols + cc;
      };
      const gems = dig.rare.filter((i) => kinds[i] !== '' && !finds[i]).slice(0, 1);
      const moved = loose.slice(0, Math.min(spare, MINE_SPECIAL_NOOK_ORE));
      if (moved.length < 2) return plan;
      for (const i of [mouth, cell(1, 0), cell(1, 1), cell(1, -1), cell(2, 0), cell(2, 1), cell(2, -1)]) {
        kinds[i] = '';
        blocks[i] = 'floor';
      }
      const spots = [cell(2, 0), cell(2, 1), cell(2, -1), cell(1, 1), cell(1, -1)];
      const rare = dig.rare.slice();
      [...gems, ...moved].slice(0, spots.length).forEach((from, k) => {
        kinds[spots[k]!] = kinds[from]!;
        blocks[spots[k]!] = 'wall';
        kinds[from] = 'stone';
        if (gems.includes(from)) rare[rare.indexOf(from)] = spots[k]!;
      });
      const out = done({ id, cell: mouth });
      return { ...out, dig: { ...out.dig, rare } };
    }
  }
  return plan;
}
