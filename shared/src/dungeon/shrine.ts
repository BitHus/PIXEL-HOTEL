// D23 CRYPT SHRINE (ROADMAP D23, docs/PLAN-DEPTH-14DEC.md C2). Pure rules; step.ts and run.ts call them.
// - A crypt LIFE run (run.life) may get one shrine per floor (SHRINE_FLOOR_CHANCE; floor 1 always), placed in a quiet room (a calm theme
//   first, else the room with the fewest enemies; never the spawn room or the Bone King's arena) on the free block nearest its middle.
//   Never within reach of the landmark's gift (one choice card at a time). The shrine is NOT solid: nav, enemies and the layout's rolls stay exactly as they are (its own rng: floorRng(seed ^ SALT, ...)).
// - It offers SHRINE_OFFER boons the run does not hold yet; standing within SHRINE_PICK_BLOCKS the player takes ONE (input 'shrine').
//   At most SHRINE_MAX_BOONS a run. Boons are small and clear and never gold, gems, items or xp (data: shared/data/shrineBoons.json).
// - The boons live in the run state only (run.boons, run.shrine, run.ironSkinFloor, player.dodgeCooldownMs: optional fields, no SAVE
//   bump; a saved run without them plays as before).

import boonData from '../../data/shrineBoons.json';
import {
  DODGE_COOLDOWN_MS,
  DUNGEON_BLOCK,
  LANDMARK_PICK_BLOCKS,
  SHRINE_ENABLED,
  SHRINE_FIRST_STRIKE_PLUS,
  SHRINE_FLOOR_CHANCE,
  SHRINE_IRON_SKIN_MULT,
  SHRINE_MAX_BOONS,
  SHRINE_MEND_HEAL,
  SHRINE_OFFER,
  SHRINE_PICK_BLOCKS,
  SHRINE_ROLL_MULT,
  SHRINE_STAIR_HEAL_PLUS,
  SHRINE_TORCH_MULT,
  STAIRS_HEAL,
} from '../config.ts';
import type { Rng } from '../types.ts';
import { floorLandmark } from './landmarkWake.ts';
import { floorRng, type FloorPlan } from './layoutCommon.ts';
import { tierStairsMult } from './cryptTiers.ts';
import type { DungeonRun, Enemy, SmashState } from './run.ts';
import { getTheme } from './themes.ts';

const U = DUNGEON_BLOCK;
/** The shrine's own rng salt (never the layout's, the fight's or another life rule's rolls). */
const SALT = 0x5a71e3;

export const BOON_IDS = ['swift_roll', 'long_torch', 'stair_heal', 'iron_skin', 'first_strike', 'mend'] as const;
export type BoonId = (typeof BOON_IDS)[number];

export interface BoonInfo {
  id: BoonId;
  /** Card title (a few words). */
  name: string;
  /** The card picture key (the client maps it to an icon). */
  icon: string;
  /** One short line under the picture. */
  note: string;
}

export const SHRINE_BOONS: readonly BoonInfo[] = boonData.boons as BoonInfo[];

export function boonInfo(id: BoonId): BoonInfo {
  return SHRINE_BOONS.find((b) => b.id === id)!;
}

/** This floor's shrine: where it stands (world px, block middle), the boons it offers, and the one taken (missing = not yet). */
export interface ShrineState {
  floor: number;
  x: number;
  y: number;
  offer: BoonId[];
  taken?: BoonId;
}

/** The chance that floor n has a shrine. */
export function shrineChance(floor: number): number {
  return SHRINE_FLOOR_CHANCE[Math.min(SHRINE_FLOOR_CHANCE.length - 1, Math.max(0, floor - 1))] ?? 0;
}

function calmRoom(theme: string | undefined): boolean {
  if (!theme) return false;
  try {
    return getTheme(theme).enemies === 'none';
  } catch {
    return false;
  }
}

/**
 * The floor's shrine, or null (the chance missed, the run holds SHRINE_MAX_BOONS, fewer than SHRINE_OFFER boons are left, or no room
 * has a free block). Pure: the same plan, breakables, owned boons and rng give the same shrine.
 */
export function planShrine(plan: FloorPlan, smash: SmashState | undefined, owned: readonly BoonId[], floor: number, rng: Rng): ShrineState | null {
  if (!SHRINE_ENABLED || owned.length >= SHRINE_MAX_BOONS) return null;
  if (rng() >= shrineChance(floor)) return null;
  const pool = BOON_IDS.filter((b) => !owned.includes(b));
  if (pool.length < SHRINE_OFFER) return null;
  // The offer: a seeded shuffle of the boons not held yet (Fisher-Yates on the passed rng).
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  const offer = pool.slice(0, SHRINE_OFFER);
  const map = plan.map;
  const cols = map.cols;
  const isFloor = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < cols && r < map.rows && map.blocks[r * cols + c] === 'floor';
  const cellOf = (p: { x: number; y: number }): number => Math.floor(p.y / U) * cols + Math.floor(p.x / U);
  const taken = new Set<number>([cellOf(map.spawn)]);
  for (const d of map.decor ?? []) taken.add(d.r * cols + d.c);
  for (const b of map.chestBlocks ?? []) taken.add(b.r * cols + b.c);
  for (const ch of plan.chests) taken.add(cellOf(ch));
  for (const e of plan.enemies) taken.add(cellOf(e));
  for (const b of smash?.items ?? []) taken.add(cellOf(b));
  const inRoom = (p: { x: number; y: number }, i: number): boolean => {
    const rc = map.rooms[i]!;
    const c = Math.floor(p.x / U);
    const r = Math.floor(p.y / U);
    return c >= rc.x && c < rc.x + rc.w && r >= rc.y && r < rc.y + rc.h;
  };
  // Quiet rooms first: a calm theme counts as 0 enemies; the boss arena and the spawn room never. Ties broken by the rng.
  const rooms = map.rooms
    .map((_, i) => i)
    .filter((i) => i > 0 && !plan.enemies.some((e) => e.kind === 'bone_king' && inRoom(e, i)))
    .map((i) => ({ i, n: calmRoom(map.roomInfo?.[i]?.theme) ? 0 : plan.enemies.filter((e) => inRoom(e, i)).length, h: rng() }))
    .sort((a, b) => a.n - b.n || a.h - b.h);
  const lm = floorLandmark(map);
  for (const { i } of rooms) {
    const rc = map.rooms[i]!;
    const mc = rc.x + (rc.w - 1) / 2;
    const mr = rc.y + (rc.h - 1) / 2;
    let best: { c: number; r: number; d: number } | null = null;
    for (let r = rc.y; r < rc.y + rc.h; r++) {
      for (let c = rc.x; c < rc.x + rc.w; c++) {
        if (!isFloor(c, r) || taken.has(r * cols + c)) continue;
        if (Math.max(Math.abs(c - map.exit.c), Math.abs(r - map.exit.r)) <= 1) continue;
        // Never where the landmark's gift could open too (one choice card at a time).
        if (lm && Math.hypot(c - lm.c, r - lm.r) < LANDMARK_PICK_BLOCKS + SHRINE_PICK_BLOCKS + 0.5) continue;
        const d = Math.hypot(c - mc, r - mr);
        if (!best || d < best.d || (d === best.d && (r < best.r || (r === best.r && c < best.c)))) best = { c, r, d };
      }
    }
    if (best) return { floor, x: (best.c + 0.5) * U, y: (best.r + 0.5) * U, offer };
  }
  return null;
}

/** The shrine of floor `floor` of a life run (its own rng from the run seed and the floor; run.ts / step.ts call this). */
export function floorShrine(seed: number, floor: number, plan: FloorPlan, smash: SmashState | undefined, owned: readonly BoonId[]): ShrineState | null {
  return planShrine(plan, smash, owned, floor, floorRng((seed ^ SALT) >>> 0, 6000 + floor));
}

export function hasBoon(r: Pick<DungeonRun, 'boons'>, id: BoonId): boolean {
  return r.boons?.includes(id) ?? false;
}

/** True while the shrine's boon can be taken: active crypt run, this floor's shrine not taken, the player within SHRINE_PICK_BLOCKS. */
export function shrineChoiceOpen(r: Pick<DungeonRun, 'place' | 'status' | 'floor' | 'shrine' | 'player' | 'boons'>): boolean {
  const s = r.shrine;
  if (!s || s.taken || s.floor !== r.floor || r.place !== 'crypt' || r.status !== 'active') return false;
  if ((r.boons?.length ?? 0) >= SHRINE_MAX_BOONS) return false;
  return Math.hypot(r.player.x - s.x, r.player.y - s.y) <= SHRINE_PICK_BLOCKS * U;
}

/** The 'shrine' input: takes one offered boon (event 'shrine_pick'); anything else does nothing. */
export function shrineInput(r: DungeonRun, pick: BoonId): void {
  const s = r.shrine;
  if (!s || !shrineChoiceOpen(r) || !s.offer.includes(pick) || hasBoon(r, pick)) return;
  r.shrine = { ...s, taken: pick };
  r.boons = [...(r.boons ?? []), pick];
  const p = r.player;
  let healed = 0;
  if (pick === 'swift_roll') p.dodgeCooldownMs = Math.round(DODGE_COOLDOWN_MS * SHRINE_ROLL_MULT);
  if (pick === 'mend') {
    healed = Math.min(p.maxHp - p.hp, Math.round(p.maxHp * SHRINE_MEND_HEAL));
    p.hp += healed;
  }
  r.events.push({ t: 'shrine_pick', boon: pick, healed });
}

/** The share of max hp the stairs heal ('stair_heal' adds SHRINE_STAIR_HEAL_PLUS; crypt tier II and up halves the whole). */
export function stairsHealShare(r: Pick<DungeonRun, 'boons' | 'tier'>): number {
  return (STAIRS_HEAL + (hasBoon(r, 'stair_heal') ? SHRINE_STAIR_HEAL_PLUS : 0)) * tierStairsMult(r);
}

/** 'iron_skin': the first enemy hit on this floor is cut (rounded up, at least 1; event 'iron_skin'); later hits pass unchanged. */
export function ironSkinCut(r: DungeonRun, enemyId: number, damage: number): number {
  if (!hasBoon(r, 'iron_skin') || r.ironSkinFloor === r.floor || damage <= 0) return damage;
  r.ironSkinFloor = r.floor;
  const cut = Math.max(1, Math.ceil(damage * SHRINE_IRON_SKIN_MULT));
  r.events.push({ t: 'iron_skin', enemyId, saved: damage - cut });
  return cut;
}

/** 'first_strike': extra damage of a hit on an enemy still at full hp. */
export function firstStrikePlus(r: Pick<DungeonRun, 'boons'>, e: Pick<Enemy, 'hp' | 'maxHp'>): number {
  return hasBoon(r, 'first_strike') && e.hp >= e.maxHp ? SHRINE_FIRST_STRIKE_PLUS : 0;
}

/** 'long_torch' (look only): the torch reach multiplier for the client. */
export function torchMult(r: Pick<DungeonRun, 'boons'>): number {
  return hasBoon(r, 'long_torch') ? SHRINE_TORCH_MULT : 1;
}
