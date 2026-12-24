// LocalGameAPI helpers: R22-PLACE THE WOODLAND (shared/src/woods.ts). While the player is there (h.inWoods) the saved room stays the one
// they left (a data place, like the castle square), so the client says where the avatar stands and the rule checks the reach. The river
// fishes like a pond on the land: the lake's rules and catch with the longer wait, no gems, no streak, no chest, no big catch meter.
import {
  applyChange, baitOk, baitPool, bonusesOf, enteredWoods, FISH_FAMILIES, fishDone, fishRecastReady, gainsSince, toolProblem, hitWoods, newWaterSession, woodsView, woodsWaterAt, WOODS_CAST_REACH_PX,
  type FishBait, type FishSession, type GainList, type MaterialId, type Point, type WoodsHitResult, type WoodsNodeView,
} from '@pixel-hotel/shared';
import { finitePoint } from './apiShared.ts';
import { takeLineIn } from './fishLine.ts';
import type { LocalGameAPI } from './localGameAPI.ts';

/** A cast outside the park (the river, the sea): the pond's wait and catch, from the bank the avatar stands on. Null = refused, the bait is kept. */
export async function castWild(h: LocalGameAPI, target: Point, from: Point, water: (p: Point) => boolean, reach: number, bait?: FishBait): Promise<FishSession | null> {
  if (!finitePoint(target) || !finitePoint(from)) return null;
  if (toolProblem(h.state.player, 'rod')) return null;
  if (h.fish && !fishDone(h.fish)) return structuredClone(h.fish);
  if (!water(target) || Math.hypot(target.x - from.x, target.y - from.y) > reach + 32) return null;
  if (!fishRecastReady(h.fishEarlyAt, h.now())) return null;
  if (bait) {
    if (!FISH_FAMILIES.includes(bait.family) || !baitOk(bait.dish, bait.family)) return null;
    const paid = applyChange(h.state, { reason: 'fish', materials: { [bait.dish]: -1 } as Partial<Record<MaterialId, number>>, note: `bait ${bait.dish}` }, h.now());
    if (!paid) return null;
    h.commit(paid);
  }
  const s = newWaterSession('pond', h.rng, h.state.player.gear, bonusesOf(h.state.player), bait ? baitPool(bait.family) : undefined);
  h.fish = bait ? { ...s, bait: bait.dish } : s;
  return structuredClone(h.fish);
}

export const woodsApi = {
  async woodsVisit(h: LocalGameAPI, inside: boolean): Promise<WoodsNodeView[]> {
    if (h.inWoods !== inside) takeLineIn(h);
    h.inWoods = inside;
    if (!inside) return [];
    const next = enteredWoods(h.state);
    if (next !== h.state) h.commit(next);
    return woodsView(h.state, h.now());
  },

  async getWoods(h: LocalGameAPI): Promise<WoodsNodeView[]> {
    return h.inWoods ? woodsView(h.state, h.now()) : [];
  },

  async hitWoods(h: LocalGameAPI, id: string, from: Point): Promise<{ result: WoodsHitResult; gains: GainList }> {
    if (!h.inWoods || !finitePoint(from)) return { result: { kind: 'refused', problem: 'reach' }, gains: [] };
    const r = hitWoods(h.state, id, from, h.now(), h.rng);
    const gains = gainsSince(h.state, r.state);
    if (r.state !== h.state) h.commit(r.state);
    return { result: r.result, gains };
  },

  async woodsFish(h: LocalGameAPI, target: Point, from: Point, bait?: FishBait): Promise<FishSession | null> {
    return h.inWoods ? castWild(h, target, from, woodsWaterAt, WOODS_CAST_REACH_PX, bait) : null;
  },
};
