// FV13 THE CROP BOX (docs/PLAN-FARM-REVIVAL-4DEC.md FV13, Stardew / Travellers Rest pattern: a weekly farm order). From renown rank
// COMMISSION_FROM_RANK the seller of The Seed Barrow asks for ONE crop box a week: FARM_ORDER.crops different plain crops (the ones whose
// seeds the stall sells, so any save can grow them), FARM_ORDER.qty each, the same box for everyone (a pure hash of the week, no rng).
// Handing it in takes the crops from the BAG and pays FARM_ORDER.seedsPaid seeds of the dearest crop asked, FARM_ORDER.renown renown and,
// for the first boxes, the next farm decor piece of FARM_ORDER_GIFTS (ledger 'renown', note 'crop box'). NEVER gems or gold (FV20 gate
// balanceFarm.test.ts farmOrderValue). Weeks start Monday 00:00 UTC (cravings.ts). State: Player.seen 'farmbox:<week>' (count 1 = done):
// no SAVE bump; a clock moved back never opens an earlier week again (the latest week handed in counts). Pure.

import { COMMISSION_FROM_RANK, FARM_ORDER, FARM_ORDER_ENABLED, FARM_ORDER_GIFTS } from './config.ts';
import { weekIndexOf } from './cravings.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { CROP_TYPES, getMaterialType, type CropType } from './materials.ts';
import { addRenown, renownRankOf } from './renown.ts';
import { addSeen } from './seen.ts';
import type { MaterialId, SeenMap } from './types.ts';

/** What a box may ask: the plain crops whose seeds The Seed Barrow sells, in data order. */
export const FARM_BOX_POOL: readonly CropType[] = CROP_TYPES.filter((c) => !c.spliceOnly && c.seedPrice !== null && !c.stage);

export interface FarmBox {
  week: number;
  /** Crop id -> how many. */
  ask: Record<string, number>;
  /** The seed paid (the dearest crop asked) and how many. */
  seed: string;
  seeds: number;
  renown: number;
}

const PREFIX = 'farmbox:';
export const farmBoxKey = (week: number): string => `${PREFIX}${week}`;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** The box of a week: FARM_ORDER.crops different crops of the pool picked by a hash of the week. */
export function farmBoxOf(week: number): FarmBox {
  const left = [...FARM_BOX_POOL];
  const picked: CropType[] = [];
  for (let i = 0; i < FARM_ORDER.crops && left.length > 0; i++) picked.push(left.splice(hash(`${PREFIX}${week}:${i}`) % left.length, 1)[0]!);
  const ask: Record<string, number> = {};
  for (const c of FARM_BOX_POOL) if (picked.includes(c)) ask[c.id] = FARM_ORDER.qty; // data order: the list reads the same every time
  const dearest = picked.reduce((a, c) => (c.seedValue > a.seedValue ? c : a), picked[0]!);
  return { week, ask, seed: dearest.seed, seeds: FARM_ORDER.seedsPaid, renown: FARM_ORDER.renown };
}

/** Crop boxes handed in, ever. */
export function farmBoxesDone(seen: SeenMap): number {
  return Object.keys(seen).filter((k) => k.startsWith(PREFIX) && (seen[k]?.count ?? 0) > 0).length;
}

/** A handed-in week at most this many weeks ahead closes this week too (a clock moved back never opens it again); further ahead = a wrong clock. */
const WEEKS_AHEAD = 2;

/** The latest believable week a box was handed in (-1 = never). */
function lastWeek(seen: SeenMap, now: number): number {
  let w = -1;
  for (const k of Object.keys(seen)) {
    const week = k.startsWith(PREFIX) ? Number(k.slice(PREFIX.length)) || -1 : -1;
    if (week <= now + WEEKS_AHEAD) w = Math.max(w, week);
  }
  return w;
}

/** True when the crop box is offered: the switch is on and the tavern has the board's renown rank. */
export function farmBoxOpen(state: GameState): boolean {
  return FARM_ORDER_ENABLED && renownRankOf(state.tavern.renown ?? 0) >= COMMISSION_FROM_RANK;
}

/** The gift the next box gives (null when every gift was given). */
export function nextFarmBoxGift(seen: SeenMap): string | null {
  return FARM_ORDER_GIFTS[farmBoxesDone(seen)] ?? null;
}

export type FarmBoxRefusal = 'closed' | 'done' | 'short';

function refusal(state: GameState, at: number): FarmBoxRefusal | null {
  if (!farmBoxOpen(state)) return 'closed';
  if (lastWeek(state.player.seen, weekIndexOf(at)) >= weekIndexOf(at)) return 'done';
  const box = farmBoxOf(weekIndexOf(at));
  for (const [id, n] of Object.entries(box.ask)) if ((state.player.materials[id as MaterialId] ?? 0) < n) return 'short';
  return null;
}

/** Hands this week's box in. */
export function handInFarmBox(
  state: GameState,
  at: number,
): { state: GameState; seed: string; seeds: number; renown: number; gift: string | null } | { refused: FarmBoxRefusal } {
  const why = refusal(state, at);
  if (why) return { refused: why };
  const week = weekIndexOf(at);
  const box = farmBoxOf(week);
  const gift = nextFarmBoxGift(state.player.seen);
  const materials: Partial<Record<MaterialId, number>> = {};
  for (const [id, n] of Object.entries(box.ask)) materials[id as MaterialId] = -n;
  materials[box.seed as MaterialId] = (materials[box.seed as MaterialId] ?? 0) + box.seeds;
  const paid = applyChange(state, { reason: 'renown', materials, ...(gift ? { addFurniture: [gift] } : {}), note: 'crop box' }, at);
  if (!paid) return { refused: 'short' };
  const seen = addSeen(paid.player.seen, farmBoxKey(week), 1, at);
  return {
    state: { ...paid, player: { ...paid.player, seen }, tavern: addRenown(paid.tavern, box.renown) },
    seed: box.seed,
    seeds: box.seeds,
    renown: box.renown,
    gift,
  };
}

/** What The Seed Barrow's crop box section shows. */
export interface FarmBoxView {
  week: number;
  ask: { id: string; name: string; qty: number; have: number }[];
  seedId: string;
  seedName: string;
  seeds: number;
  renown: number;
  giftId: string | null;
  giftName: string | null;
  /** This week's box is handed in. */
  done: boolean;
  canHandIn: boolean;
  /** Next week's crops by name (shown ahead: nothing is a surprise). */
  next: string[];
}

/** Null while the box is not offered (switch off, renown under the board's rank). */
export function farmBoxView(state: GameState, at: number): FarmBoxView | null {
  if (!farmBoxOpen(state)) return null;
  const week = weekIndexOf(at);
  const box = farmBoxOf(week);
  const gift = nextFarmBoxGift(state.player.seen);
  const why = refusal(state, at);
  return {
    week,
    ask: Object.entries(box.ask).map(([id, qty]) => ({
      id,
      name: getMaterialType(id as MaterialId).name,
      qty,
      have: state.player.materials[id as MaterialId] ?? 0,
    })),
    seedId: box.seed,
    seedName: getMaterialType(box.seed as MaterialId).name,
    seeds: box.seeds,
    renown: box.renown,
    giftId: gift,
    giftName: gift ? getFurnitureType(gift).name : null,
    done: why === 'done',
    canHandIn: why === null,
    next: Object.keys(farmBoxOf(week + 1).ask).map((id) => getMaterialType(id as MaterialId).name),
  };
}
