import { weekIndexOf, weekStartMs } from './cravings.ts';
import { clothingCount } from './wardrobe.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { canReceive } from './trade.ts';
import { rngInt, seededRng } from './rng.ts';
import { addSeen } from './seen.ts';
import { southBeachAction } from './southBeach.ts';
import type { MaterialId, SeenMap, ThingId } from './types.ts';

export const BEACH_TIDE_MS = 20 * 60_000;
export const BEACH_FINDS: readonly ThingId[] = ['old_boot', 'cork_float', 'driftwood', 'shell'];

/** Separate offers at the pier. The ordinary Workshop recipes keep their own costs. */
export const BEACH_OFFERS: readonly { kind: 'clothing' | 'furniture'; result: string; cost: Partial<Record<MaterialId, number>> }[] = [
  { kind: 'furniture', result: 'boot_planter', cost: { old_boot: 1, cork_float: 1 } },
  { kind: 'clothing', result: 'sailor_cap', cost: { driftwood: 2, cork_float: 2 } },
  { kind: 'furniture', result: 'shell_chime', cost: { driftwood: 1, shell: 1 } },
  { kind: 'furniture', result: 'shell_lamp', cost: { shell: 2, cork_float: 3 } },
  { kind: 'furniture', result: 'fishing_net', cost: { driftwood: 2, cork_float: 2, shell: 1 } },
  { kind: 'furniture', result: 'beacon_bottle', cost: { shell: 1, driftwood: 1 } },
];

/** One tide supplies the two materials for a small pier. The bag receives two ordinary block stacks. */
export const BEACH_PIER_KIT = {
  kind: 'blocks',
  result: 'pier_kit',
  cost: { driftwood: 1, cork_float: 1 },
  blocks: { dock_planks: 3, rope_post: 2 },
} as const;

const lines = (counts: Partial<Record<MaterialId, number>>) =>
  (Object.entries(counts) as [MaterialId, number][]).map(([id, qty]) => ({ kind: 'material' as const, id, qty }));

// Unlike individual tide spots this marker never expires, even if the keepsake leaves the bag.
const STORM = 'beach:storm';
const STOPS = ['shore', 'lighthouse', 'nella', 'done'] as const;
export function stormBottleProgress(seen: SeenMap): typeof STOPS[number] {
  return STOPS[seen[STORM]?.count ?? 0] ?? 'done';
}

/** The lighthouse lamp burns from the moment you lit it (the storm bottle's second step), for good. */
export const beachLampLit = (seen: SeenMap): boolean => stormBottleProgress(seen) === 'nella' || stormBottleProgress(seen) === 'done';

export const BEACH_WEEKLY_OFFERS: readonly { result: string; cost: Partial<Record<MaterialId, number>> }[] = [
  { result: 'rope_stool', cost: { driftwood: 2, cork_float: 2 } },
  { result: 'buoy_lamp', cost: { shell: 1, cork_float: 1 } },
];

const WEEKLY = 'beach:weekly';

/** Nella's request opens after the lighthouse story. The single marker also blocks clock rollback. */
export function weeklyBeachOffer(seen: SeenMap, now: number) {
  if (!Number.isFinite(now) || now < 0 || stormBottleProgress(seen) !== 'done') return null;
  const week = weekIndexOf(now);
  const { result, cost } = BEACH_WEEKLY_OFFERS[Math.abs(week % BEACH_WEEKLY_OFFERS.length)]!;
  const last = seen[WEEKLY];
  return {
    week, result, cost, action: `beach:swap:weekly:${week}:${result}`,
    resetAt: weekStartMs(week + 1), claimed: !!last && weekIndexOf(last.firstSeenAt) >= week,
  };
}

function advanceStorm(state: GameState, now: number): GameState {
  return { ...state, player: { ...state.player, seen: addSeen(state.player.seen, STORM, 1, now) } };
}

/** One replaceable discovery marker per spot. Each records only its most recent wash. */
const marker = (slot: number) => `beach:spot:${slot}`;

/** One of each find per tide, in a stable order across re-entry and reload. Items are indexed by spot, even after pickup. */
export function beachTide(seen: SeenMap, now: number) {
  const id = Math.floor(now / BEACH_TIDE_MS);
  const nextAt = (id + 1) * BEACH_TIDE_MS;
  const items = [...BEACH_FINDS];
  const rng = seededRng(id);
  for (let i = items.length - 1; i > 0; i--) {
    const j = rngInt(rng, 0, i);
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
  const slots = items.map((_, slot) => slot).filter(slot => (seen[marker(slot)]?.firstSeenAt ?? -1) < id * BEACH_TIDE_MS);
  return { id, active: slots.length > 0, endsAt: nextAt, nextAt, slots, items };
}

/** The scene checks reach. Derive the reward and costs here from the current save and clock, never from a preview. */
export function beachAction(state: GameState, action: string, now: number): GameState | null {
  if (!Number.isFinite(now) || now < 0 || state.run !== null) return null;
  if (action === 'beach:storm:shore' || action === 'beach:storm:lighthouse') {
    return action === `beach:storm:${stormBottleProgress(state.player.seen)}` ? advanceStorm(state, now) : null;
  }
  if (action.startsWith('beach:take:')) {
    const tide = beachTide(state.player.seen, now);
    const slot = tide.slots.find(i => action === `beach:take:${tide.id}:${i}`);
    if (slot === undefined) return null;
    const item = tide.items[slot]!;
    const next = applyChange(state, { reason: 'pickup', materials: { [item]: 1 }, note: action }, now);
    if (!next) return null;
    const seen = { ...next.player.seen, [marker(slot)]: { count: 1, firstSeenAt: now } };
    return { ...next, player: { ...next.player, seen } };
  }
  if (action.startsWith('beach:swap:weekly:')) {
    const request = weeklyBeachOffer(state.player.seen, now);
    if (!request || request.claimed || action !== request.action) return null;
    const materials = Object.fromEntries(Object.entries(request.cost).map(([id, n]) => [id, -n]));
    const next = applyChange(state, { reason: 'craft', materials, addFurniture: [request.result], note: action }, now);
    if (!next) return null;
    const seen = { ...next.player.seen, [WEEKLY]: { count: 1, firstSeenAt: now } };
    return { ...next, player: { ...next.player, seen } };
  }
  if (action === 'beach:swap:' + BEACH_PIER_KIT.result) {
    const { blocks, cost } = BEACH_PIER_KIT;
    const outgoing = lines(cost);
    if (!canReceive(state, lines(blocks), outgoing)) return null;
    const materials = { ...Object.fromEntries(outgoing.map(l => [l.id, -l.qty])), ...blocks };
    return applyChange(state, { reason: 'craft', materials, note: action }, now);
  }
  const offer = BEACH_OFFERS.find(o => action === `beach:swap:${o.result}`);
  if (!offer) return southBeachAction(state, action, now, beachLampLit(state.player.seen));
  const storm = offer.result === 'beacon_bottle';
  if (storm && stormBottleProgress(state.player.seen) !== 'nella') return null;
  // A worn cap is still in the wardrobe. A repeated tap must never pay for a spare.
  if (offer.kind === 'clothing' && clothingCount(state.player, offer.result) > 0) return null;
  const materials = Object.fromEntries(Object.entries(offer.cost).map(([id, n]) => [id, -n]));
  const reward = offer.kind === 'clothing' ? { addClothing: [offer.result] } : { addFurniture: [offer.result] };
  const next = applyChange(state, { reason: 'craft', materials, ...reward, note: action }, now);
  return next && storm ? advanceStorm(next, now) : next;
}
