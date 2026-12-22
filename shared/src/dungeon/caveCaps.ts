// M4 CAPS (22 Dec, vault 'Mijn opnieuw', package M4): mushrooms you pick by hand in the mine. A cap is a RockFind ('cap') on a plain DIRT node,
// so no new block id reaches a save: a client that does not know it sees a clod of dirt. One tap picks it: one cap (the kitchen uses them),
// and with CAP_SPORE_CHANCE a spore that grows in the cellar. Brown caps in the lantern galleries (and in every Mushroom Grotto above the
// quartz), glowcaps in the quartz band. Own rng (salt 10700 + depth): it only marks dirt that stands there already. Pure.

import { CAP_CHANCE, CAP_GLOW_CHANCE, CAP_GROTTO_CHANCE, CAP_SPORE_CHANCE, CAPS_ENABLED, FINDS_SPAWN_CLEAR } from '../config.ts';
import type { MaterialId, Rng } from '../types.ts';
import { blockAt } from './grid.ts';
import { floorRng } from './layoutCommon.ts';
import type { Loot } from './loot.ts';
import { deepBandAt } from './mineBands.ts';
import type { DigState, DungeonMap, RockFind } from './run.ts';

export type CapKind = 'brown_cap' | 'glowcap';
const SPORES: Record<CapKind, MaterialId> = { brown_cap: 'brown_cap_seed', glowcap: 'glowcap_spore' };

/** What grows at a depth and the chance of each of its cap rolls: open caves first, then the floor's grotto. */
export function capRolls(depth: number, grotto: boolean): { cap: CapKind; chances: number[] } | null {
  const band = deepBandAt(depth)?.block ?? null;
  if (band === 'quartz') return { cap: 'glowcap', chances: [CAP_GLOW_CHANCE] };
  if (band === 'obsidian') return null;
  const chances = [...(band === null ? [CAP_CHANCE] : []), ...(grotto ? [CAP_GROTTO_CHANCE] : [])];
  return chances.length > 0 ? { cap: 'brown_cap', chances } : null;
}

/** A cave floor with its caps marked (the same plan back when nothing grows). */
export function withCaps<P extends { map: DungeonMap; dig: DigState }>(plan: P, seed: number, depth: number, on: boolean = CAPS_ENABLED): P {
  const { map, dig } = plan;
  if (!on || !dig.cave) return plan;
  const grotto = (map.caveTypes ?? []).indexOf('mushroom_grotto');
  const rolls = capRolls(depth, grotto >= 0);
  if (!rolls) return plan;
  const rng = floorRng(seed, 10700 + depth);
  const s = blockAt(map.spawn);
  const room = grotto >= 0 ? map.rooms[grotto] : undefined;
  const inGrotto = (i: number): boolean => {
    const c = i % map.cols;
    const r = Math.floor(i / map.cols);
    return !!room && c >= room.x && r >= room.y && c < room.x + room.w && r < room.y + room.h;
  };
  const dirt = dig.kinds.flatMap((k, i) => (k === 'dirt' && i !== dig.ladder && !dig.finds?.[i] && Math.abs((i % map.cols) - s.c) + Math.abs(Math.floor(i / map.cols) - s.r) >= FINDS_SPAWN_CLEAR ? [i] : []));
  const finds: Record<number, RockFind> = { ...dig.finds };
  let grown = 0;
  rolls.chances.forEach((chance, k) => {
    const lucky = rng() < chance;
    const at = rng();
    // The grotto's own roll prefers the grotto's dirt.
    const free = dirt.filter((i) => !finds[i]);
    const home = grotto >= 0 && k === rolls.chances.length - 1 ? free.filter(inGrotto) : [];
    const pool = home.length > 0 ? home : free;
    if (!lucky || pool.length === 0) return;
    finds[pool[Math.floor(at * pool.length)]!] = { kind: 'cap', cap: rolls.cap };
    grown++;
  });
  return grown > 0 ? { ...plan, dig: { ...dig, finds } } : plan;
}

/** What picking a cap gives: the cap, now and then its spore. */
export function capLoot(cap: CapKind, rng: Rng): Loot[] {
  const out: Loot[] = [{ item: cap, qty: 1 }];
  if (rng() < CAP_SPORE_CHANCE) out.push({ item: SPORES[cap], qty: 1 });
  return out;
}
