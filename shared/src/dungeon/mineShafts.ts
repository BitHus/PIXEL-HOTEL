// TWO SHAFTS (23 Dec, vault 'Mijn opnieuw' M6; owner: the mine needs more depth, a real choice). Below every cave floor two shafts go down
// and the player picks one: always one CALM shaft (a breather that pays less ore) and one BOLD shaft (more of something, with its own danger).
//   calm: spring = hp back, nobody home, less ore.          grove = mushrooms to pick, only slimes, less ore.
//   bold: lode = the floor's ore is mostly ONE ore, the floor is loose.  rift = crystals and bats.  works = buried crates and skeletons.
// Both are named before you go (the ladder's card), so hp, bag and what you are saving for decide. The calm and the bold ones each take
// turns, so two floors in a row are never the same.
// A shaft is a pure change of the floor as it is generated (own rng, salt 11000 + depth): the caves, the ladder, today's seam, the veins in
// the walls, the vault and the pocket stay where they were. No new block or item id. Pure: seed and rng passed in.

import {
  CAVE_GUARDIAN_EVERY, DIG_SPAWN_CLEAR, FINDS_SPAWN_CLEAR, SHAFT_GROVE_CAPS, SHAFT_GROVE_ORE_LESS, SHAFT_GROVE_SLIMES, SHAFT_LODE_CAVEINS, SHAFT_LODE_KINDS, SHAFT_LODE_MORE,
  SHAFT_LODE_SHARE, SHAFT_RIFT_BATS, SHAFT_RIFT_CRYSTALS, SHAFT_RIFT_ORE_LESS, SHAFT_SPRING_HEAL, SHAFT_SPRING_ORE_LESS, SHAFT_WORKS_CRATES,
  SHAFT_WORKS_HOLDS, SHAFT_WORKS_SKELETONS, WALL_LOOSE_KEEP, type EnemyKind,
} from '../config.ts';
import type { Rng } from '../types.ts';
import { blockAt, blockCenter } from './grid.ts';
import { floorRng, makeEnemy } from './layoutCommon.ts';
import { getMineBlock, type MineBlockId } from './mineBlocks.ts';
import { deepBandAt } from './mineBands.ts';
import { MINE_SHAPE_WORDS, mineShapeOf } from './cavePlans.ts';
import { runMood } from './mineVariety.ts';
import { isHollowDepth } from './mineHollow.ts';
import type { DigHazard, DigState, DungeonMap, DungeonRun, Enemy, RockFind } from './run.ts';

export type ShaftId = 'spring' | 'grove' | 'lode' | 'rift' | 'works';
export type LodeOre = 'copper' | 'iron' | 'mithril';

export interface MineShaft {
  id: ShaftId;
  /** The lode's ore. */
  ore?: LodeOre;
}

const CALM: readonly ShaftId[] = ['spring', 'grove'];
const BOLD: readonly ShaftId[] = ['lode', 'rift', 'works'];
export const isCalmShaft = (id: ShaftId): boolean => CALM.includes(id);

/** The two shafts from a floor to `depth`: [calm, bold]. Same seed and depth = the same two. */
export function shaftsTo(seed: number, depth: number, minesMithril: boolean): [MineShaft, MineShaft] {
  const turn = floorRng(seed, 11900);
  const calm = CALM[(Math.floor(turn() * CALM.length) + depth) % CALM.length]!;
  const bold = BOLD[(Math.floor(turn() * BOLD.length) + depth) % BOLD.length]!;
  if (bold !== 'lode') return [{ id: calm }, { id: bold }];
  const kinds = SHAFT_LODE_KINDS.filter((k) => depth >= k.from && (minesMithril || !getMineBlock(k.kind).hard));
  return [{ id: calm }, { id: 'lode', ore: kinds[Math.floor(floorRng(seed, 11950 + depth)() * kinds.length)]!.kind }];
}

/** The choice at the ladder now: the two shafts, or null (a visit without shafts, the last floors, the crypt). */
export function shaftOffers(r: Pick<DungeonRun, 'seed' | 'floor' | 'maxFloors' | 'dig' | 'shafts' | 'player'>): [MineShaft, MineShaft] | null {
  if (!r.shafts || !r.dig?.cave || r.floor >= r.maxFloors || isHollowDepth(r.floor + 1)) return null;
  return shaftsTo(r.seed, r.floor + 1, r.player.minesMithril);
}

/** The maps the two shafts lead to, in words (null = a visit whose floors all come from the old roll). */
export function shaftMaps(r: Pick<DungeonRun, 'seed' | 'floor' | 'varied'>): [string, string] | null {
  const mood = runMood(r);
  return mood && [MINE_SHAPE_WORDS[mineShapeOf(r.seed, r.floor + 1, mood)], MINE_SHAPE_WORDS[mineShapeOf(r.seed, r.floor + 1, mood, true)]];
}

type Kinds = (MineBlockId | '')[];
const isPlainOre = (k: MineBlockId | ''): boolean => {
  if (k === '') return false;
  const b = getMineBlock(k);
  return !b.filler && !b.rare && !b.unbreakable && !!b.drop;
};

function shuffled<T>(rng: Rng, list: readonly T[]): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** The cave floor of a shaft (the same plan back without one). */
export function withShaft<P extends { map: DungeonMap; dig: DigState; enemies: Enemy[] }>(plan: P, seed: number, depth: number, shaft: MineShaft | null): P {
  if (!shaft || !plan.dig.cave || (plan.dig.hollow && !plan.dig.hollow.pocket)) return plan;
  const { map, dig } = plan;
  const { cols } = map;
  const rng = floorRng(seed, 11000 + depth);
  const s = blockAt(map.spawn);
  const steps = (i: number): number => Math.abs((i % cols) - s.c) + Math.abs(Math.floor(i / cols) - s.r);
  const kinds: Kinds = dig.kinds.slice();
  const finds: Record<number, RockFind> = { ...dig.finds };
  let hazards: DigHazard[] = dig.hazards;
  let enemies = plan.enemies;
  const rare = dig.rare.slice();
  // Never touched: today's seam, the mouths of the veins in the walls, the ladder's rock, whatever hides a find.
  const kept = new Set<number>([...(dig.seam ?? []), ...(dig.walls ?? []).map((v) => v.trunk[0]!), ...(dig.ladder != null ? [dig.ladder] : [])]);
  const nodes = (ok: (k: MineBlockId) => boolean): number[] => shuffled(rng, kinds.flatMap((k, i) => (k !== '' && !kept.has(i) && !finds[i] && ok(k) ? [i] : [])));
  /** Turns a share of the floor's ore to plain stone (a floor always keeps a few). */
  const lessOre = (share: number): void => {
    const ore = nodes(isPlainOre);
    for (const i of ore.slice(0, Math.max(0, Math.min(Math.round(ore.length * share), ore.length - WALL_LOOSE_KEEP)))) kinds[i] = 'stone';
  };
  const busy = new Set<number>([...hazards.map((h) => h.r * cols + h.c), ...enemies.map((e) => blockAt(e).r * cols + blockAt(e).c)]);
  /** Free floor well away from where you come down, and not a side of the ladder's rock. */
  const open = (): number[] =>
    shuffled(rng, kinds.flatMap((k, i) => (k === '' && map.blocks[i] === 'floor' && !busy.has(i) && steps(i) >= DIG_SPAWN_CLEAR && Math.abs((i % cols) - map.exit.c) + Math.abs(Math.floor(i / cols) - map.exit.r) > 1 ? [i] : [])));
  const warden = (e: Enemy): boolean => e.id === dig.guardian?.id;
  const addMobs = (kind: EnemyKind, n: number): void => {
    let id = enemies.reduce((a, e) => Math.max(a, e.id), 0);
    const more = open().slice(0, n).map((i) => {
      busy.add(i);
      const at = blockCenter(i % cols, Math.floor(i / cols));
      return makeEnemy(++id, kind, depth, at.x, at.y);
    });
    enemies = [...enemies, ...more];
  };

  if (shaft.id === 'spring') {
    lessOre(SHAFT_SPRING_ORE_LESS);
    enemies = enemies.filter(warden);
    hazards = [];
  } else if (shaft.id === 'grove') {
    lessOre(SHAFT_GROVE_ORE_LESS);
    enemies = enemies.map((e) => (warden(e) || e.kind === 'slime' ? e : makeEnemy(e.id, 'slime', depth, e.x, e.y)));
    addMobs('slime', SHAFT_GROVE_SLIMES);
    const cap = deepBandAt(depth)?.block === 'quartz' || deepBandAt(depth)?.block === 'obsidian' ? 'glowcap' : 'brown_cap';
    // Dirt first; a floor without enough of it gives up a stone.
    const beds = [...nodes((k) => k === 'dirt'), ...nodes((k) => k === 'stone')].filter((i) => steps(i) >= FINDS_SPAWN_CLEAR);
    for (const i of beds.slice(0, SHAFT_GROVE_CAPS)) {
      kinds[i] = 'dirt';
      finds[i] = { kind: 'cap', cap };
    }
  } else if (shaft.id === 'lode') {
    const ore = shaft.ore ?? 'iron';
    for (const i of nodes((k) => k === 'stone').slice(0, SHAFT_LODE_MORE)) kinds[i] = ore;
    const other = nodes((k) => isPlainOre(k) && k !== ore);
    const all = kinds.filter(isPlainOre).length;
    const most = getMineBlock(ore).hard ? 0 : Math.floor(all / 2) + 1 - kinds.filter((k) => k === ore).length;
    for (const i of other.slice(0, Math.max(most, Math.round(other.length * SHAFT_LODE_SHARE[ore])))) kinds[i] = ore;
    hazards = [...hazards, ...open().slice(0, SHAFT_LODE_CAVEINS).map((i): DigHazard => ({ c: i % cols, r: Math.floor(i / cols), kind: 'cavein', state: 'armed', crackMs: 0 }))];
  } else if (shaft.id === 'rift') {
    lessOre(SHAFT_RIFT_ORE_LESS);
    for (const i of nodes((k) => k === 'stone').filter((i) => steps(i) >= DIG_SPAWN_CLEAR).slice(0, SHAFT_RIFT_CRYSTALS)) {
      kinds[i] = 'crystal';
      rare.push(i);
    }
    addMobs('bat', SHAFT_RIFT_BATS);
  } else {
    const beds = [...nodes((k) => k === 'dirt'), ...nodes((k) => k === 'stone')].filter((i) => steps(i) >= FINDS_SPAWN_CLEAR);
    const ore = nodes((k) => isPlainOre(k) && !getMineBlock(k).hard);
    const each = Math.max(1, Math.min(SHAFT_WORKS_HOLDS, Math.floor(ore.length / SHAFT_WORKS_CRATES))); // little ore: shared out, never an empty crate
    for (const i of beds.slice(0, SHAFT_WORKS_CRATES)) {
      const packed = ore.splice(0, each);
      if (packed.length === 0) break;
      const holds = packed.map((c) => kinds[c] as MineBlockId);
      for (const c of packed) kinds[c] = 'stone';
      kinds[i] = 'dirt';
      finds[i] = { kind: 'crate', holds };
    }
    addMobs('skeleton', SHAFT_WORKS_SKELETONS);
  }
  const { finds: _old, ...rest } = dig;
  return {
    ...plan,
    enemies,
    dig: {
      ...rest,
      kinds,
      hazards,
      rare,
      mobs: enemies.length,
      shaft,
      // A vein the change broke up is no vein to follow any more.
      ...(dig.lodes ? { lodes: dig.lodes.filter((l) => l.every((i) => kinds[i] === kinds[l[0]!])) } : {}),
      ...(Object.keys(finds).length > 0 ? { finds } : {}),
    },
  };
}

/** The hp a shaft gives back on arrival. */
export const shaftHeal = (shaft: MineShaft | null, maxHp: number): number => (shaft?.id === 'spring' ? Math.round(maxHp * SHAFT_SPRING_HEAL) : 0);

const ORE_WORD: Record<LodeOre, string> = { copper: 'Copper', iron: 'Iron', mithril: 'Mithril' };
export const shaftName = (s: MineShaft): string =>
  s.id === 'spring' ? 'Warm Spring' : s.id === 'grove' ? 'Mushroom Drift' : s.id === 'rift' ? 'Crystal Rift' : s.id === 'works' ? 'Old Works' : `${ORE_WORD[s.ore ?? 'iron']} Lode`;

/** What a shaft's card says: what it gives and what it asks. True for the floor at `depth`. */
export function shaftWords(s: MineShaft, depth: number): { name: string; gives: string; asks: string } {
  const name = shaftName(s);
  const great = depth % CAVE_GUARDIAN_EVERY === 0; // THE CALM MINE: no monsters to name; a great stone lies on that ladder
  switch (s.id) {
    case 'spring':
      return { name, gives: 'Heals you', asks: great ? 'Less ore, a great stone' : 'Less ore, few insects' };
    case 'grove':
      return { name, gives: 'Mushrooms to pick', asks: 'Less ore, more insects' };
    case 'rift':
      return { name, gives: `${SHAFT_RIFT_CRYSTALS} more crystals`, asks: 'Less ore, more insects' };
    case 'works':
      return { name, gives: `${SHAFT_WORKS_CRATES} buried ore crates`, asks: 'More insects' };
    case 'lode':
      return { name, gives: s.ore === 'mithril' ? 'Veins of mithril' : `Mostly ${s.ore ?? 'iron'} ore`, asks: 'The floor is loose' };
  }
}
