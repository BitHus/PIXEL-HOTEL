// The dig mine's part of step() (MG-3, docs/PLAN-MINIGAMES.md 1.4): digging a block (one swing per tap, pickaxe cooldown), what a
// broken block drops, cave-in tiles (a crack for DIG_CAVEIN_TELL_MS, then damage if the player still stands there), and the
// glints the skills show. Called from step.ts (which keeps the loot bag and gem helpers); pure, rng and time passed in.

import { guardianBlocksLadder } from './caveGuardian.ts';
import {
  DIG_CAVEIN_DAMAGE,
  DIG_CAVEIN_TELL_MS,
  DIG_COLS,
  DIG_FILLER_DROP_CHANCE,
  BUGS_FOR_LADDER,
  DIG_QUEUE_MS,
  DIG_REACH_PX,
  DIG_ROWS,
  DUNGEON_BLOCK,
  DUNGEON_TICK_MS,
  GAS_DAMAGE,
  GAS_RADIUS_PX,
  LADDER_HINT_NODES,
  LADDER_HINT_NODES_FIRST,
  LADDER_PITY_MS,
  ORE_SIZE_BIG,
  ORE_SIZE_SMALL,
  PORTAL_HINT_BLOCKS,
  PORTAL_PITY_MS,
  ROPE_UP_MS,
  WALL_LOOSE_TELL_MS,
} from '../config.ts';
import { findPath, type NavGrid } from '../nav.ts';
import { rngInt } from '../rng.ts';
import { XP_TABLE, xpFor } from '../xp.ts';
import { blastNow, caveTellMsOf, glintBlocksOf, hazardDamageOf, oreQtyOf, pickCooldownOf, rockGemChanceOf, chestGlintBlocksOf } from '../skillRules.ts';
import type { Rank, Rng } from '../types.ts';
import { blockAt, blockCenter, isFloorBlock } from './grid.ts';
import type { Loot } from './loot.ts';
import { getMineBlock, type MineBlockId } from './mineBlocks.ts';
import { rhythmMash, rhythmMult, rhythmTimed } from './pickRhythm.ts';
import { geodeHitsDone, openFind } from './rockFinds.ts';
import { cobaltOnBreak, copperPace, copperSwing } from './oreNature.ts';
import { nodeHits, oreSizeAt } from './oreSize.ts';
import { caveSaltAt, deepBlockDrop } from './mineBands.ts';
import { hollowChest, hollowTap } from './mineHollow.ts';
import { pouchOnBreak } from './minePouch.ts';
import { seamBonus } from './mineSeam.ts';
import { tallyBonus } from './mineTally.ts';
import { veinHeartOnBreak } from './veinHeart.ts';
import { wallVeinOnBreak } from './wallVein.ts';
import { wornHazardDamage } from '../mineGear.ts';
import { isHarmless } from './moreMobs.ts';
import { greatStoneAt, greatStoneStep } from './mineBugs.ts';
import type { DungeonBlock, DungeonRun } from './run.ts';

/** What step.ts gives the dig code: the run's loot bag (with its popups and left-behind events) and the gem piles. */
export interface DigHooks {
  /** OB-8: `at` = where the block broke; the loot lands there as ground drops (the magnet picks them up). */
  addLoot(loot: readonly (Loot & { rank?: Rank })[], at?: { x: number; y: number }): void;
  /** Loot for a filler block: goes in only if it fits, never "left behind". */
  addFiller(loot: Loot, at?: { x: number; y: number }): void;
  dropGems(rank: Rank, at: { x: number; y: number }): void;
  /** SK-2: run xp (ore dug, a rare block broken). */
  gainXp(xp: number): void;
  /** THE CALM MINE: the great stone on `cell` broke: what the warden paid. */
  greatDown?(cell: number, at: { x: number; y: number }): void;
}

const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The middle of a cell (row * cols + col), world px. `cols` = the run's map.cols (default: the old dig mine's DIG_COLS). */
export const digCellCenter = (cell: number, cols: number = DIG_COLS): { x: number; y: number } => blockCenter(cell % cols, Math.floor(cell / cols));

/** J4: true when a dig request at `now` would swing now or be queued (within DIG_QUEUE_MS of the pickaxe being ready). The hold
 *  control asks this before it sends, so a held dig never wastes a request in the cooldown and never misses a beat. */
export const digHoldReady = (now: number, pickReadyAt: number): boolean => now >= pickReadyAt - DIG_QUEUE_MS;

/** J4: how far a block is dug: `frac` 0..1 and the crack stage 0..3 (0 = whole; the art has dig_crack_1..3). */
export function digHitProgress(hits: number, total: number): { frac: number; stage: 0 | 1 | 2 | 3 } {
  if (total <= 0 || hits <= 0) return { frac: 0, stage: 0 };
  const frac = Math.min(1, hits / total);
  return { frac, stage: Math.min(3, Math.ceil(frac * 3)) as 1 | 2 | 3 };
}

/** A tap on a block of the dig mine: aim at it, and dig now if close enough and the pickaxe is ready (else the swing waits for the walk). */
export function digInput(r: DungeonRun, c: number, row: number, now: number, rng: Rng, hooks: DigHooks, tap = false): void {
  const d = r.dig;
  const p = r.player;
  if (!d || c < 0 || row < 0 || c >= r.map.cols || row >= r.map.rows) return;
  const cell = row * r.map.cols + c;
  const kind = d.kinds[cell];
  if (!kind || getMineBlock(kind).unbreakable) return;
  p.targetDig = cell;
  if (p.targetBug != null) p.targetBug = null;
  p.targetEnemyId = null;
  p.pendingHit = false;
  p.targetRockId = null;
  p.pendingSwing = false;
  p.path = [];
  // D4 M1: only a FRESH tap can be timed; a fresh tap before the queue window breaks the rhythm (mashing never pays).
  const inReach = dist(p, digCellCenter(cell, r.map.cols)) <= DIG_REACH_PX;
  const timed = tap && inReach && rhythmTimed(now, p.pickReadyAt, undefined, p.pickFit?.rhythmLateMs); // M-C Beat grip: a longer late beat
  if (tap && rhythmMash(now, p.pickReadyAt)) p.rhythmBroken = true;
  if (now < p.pickReadyAt) {
    // J4: a tap just before the pickaxe is ready is queued (digAfterWalk lands it on the first ready tick: an even hold beat, also
    // when the hold slides to the next block); an earlier tap is ignored (it only keeps walking there).
    p.pendingDig = digHoldReady(now, p.pickReadyAt);
    if (p.pendingDig) p.pendingTimed = timed;
    return;
  }
  if (inReach) swing(r, cell, now, rng, hooks, timed);
  else {
    p.pendingDig = true;
    p.pendingTimed = false; // a swing that waits for a walk is never on the beat
  }
}

/** Before the player walks: when the target block is out of reach, find the way to its nearest open neighbour. */
export function digWalkTarget(r: DungeonRun, grid: NavGrid): void {
  const d = r.dig;
  const p = r.player;
  if (!d || p.targetDig == null) return;
  const cell = p.targetDig;
  if (!d.kinds[cell]) {
    p.targetDig = null;
    p.pendingDig = false;
    return;
  }
  const at = digCellCenter(cell, r.map.cols);
  if (dist(p, at) <= DIG_REACH_PX || p.path.length > 0) return;
  const c = cell % r.map.cols;
  const row = Math.floor(cell / r.map.cols);
  const options = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
    .filter(([dc, dr]) => isFloorBlock(r.map, c + dc, row + dr))
    .map(([dc, dr]) => blockCenter(c + dc, row + dr))
    .sort((a, b) => dist(p, a) - dist(p, b));
  for (const goal of options) {
    const path = findPath(grid, p, goal);
    if (path) {
      p.path = path.slice(1);
      return;
    }
  }
  p.targetDig = null; // no way there
  p.pendingDig = false;
}

/** After the player walked: in reach and a swing waiting = swing. */
export function digAfterWalk(r: DungeonRun, now: number, rng: Rng, hooks: DigHooks): void {
  const d = r.dig;
  const p = r.player;
  if (!d || p.targetDig == null || !d.kinds[p.targetDig]) return;
  if (dist(p, digCellCenter(p.targetDig, r.map.cols)) > DIG_REACH_PX) return;
  p.path = [];
  if (p.pendingDig && now >= p.pickReadyAt) swing(r, p.targetDig, now, rng, hooks, p.pendingTimed === true);
}

/** Blaster: the stone and dirt blocks around a cell turn to floor at once (nothing drops). MINE CAVES: the ladder rock breaks too, but
 *  never silently (ladder_found fires as for a swing). */
function blast(r: DungeonRun, cell: number): void {
  const d = r.dig!;
  const cols = r.map.cols;
  const c0 = cell % cols;
  const r0 = Math.floor(cell / cols);
  const blocks: DungeonBlock[] = r.map.blocks.slice();
  const kinds = d.kinds.slice();
  let any = false;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const c = c0 + dc;
      const rr = r0 + dr;
      if ((dc === 0 && dr === 0) || c < 0 || c >= cols || rr < 0 || rr >= r.map.rows) continue;
      const i = rr * cols + c;
      const k = kinds[i];
      if (k !== 'stone' && k !== 'dirt') continue;
      if (d.finds?.[i]) continue; // D4 M2: a find (gas, fossil, crate) is opened only by a swing
      if (d.cave && i === d.ladder && (guardianBlocksLadder(r) || d.great)) continue; // GP3-8: shut while the guardian lives; the great stone only gives way to swings
      kinds[i] = '';
      blocks[i] = 'floor';
      delete d.hits[i];
      any = true;
      r.events.push({ t: 'dig_broken', cell: i, kind: k });
      if (d.cave && i === d.ladder) r.events.push({ t: 'ladder_found', cell: i });
    }
  }
  if (!any) return;
  d.kinds = kinds;
  r.map = { ...r.map, blocks };
  d.rev += 1;
}

function swing(r: DungeonRun, cell: number, now: number, rng: Rng, hooks: DigHooks, timedTap = false): void {
  const d = r.dig!;
  const p = r.player;
  const kind = d.kinds[cell] as MineBlockId;
  const b = getMineBlock(kind);
  const streak = copperSwing(r, kind, now); // ORE NATURES: copper keeps up with you
  const beat = streak > 0 ? { streak } : {};
  p.pickReadyAt = now + Math.round(pickCooldownOf(p.skill) * copperPace(streak));
  p.pendingDig = false;
  // D4 M1: a timed fresh tap counts PICK_RHYTHM_MULT times unless a too-early tap broke the rhythm; both marks end with this swing.
  // Owner 14 Dec: the bonus is for plain rock and geodes only, so it never adds ore per hit.
  const mult = b.filler || d.finds?.[cell]?.kind === 'geode' ? rhythmMult(timedTap, p.rhythmBroken === true) : 1;
  const timed = mult > 1;
  delete p.pendingTimed;
  delete p.rhythmBroken;
  // BIG-MINE-1 THE LANTERN HOLLOW (mineHollow.ts): a lantern flips with its two ring neighbours (nothing breaks); the chest stays shut
  // until every lantern burns.
  if (d.hollow && (kind === 'lantern_dark' || kind === 'lantern_lit')) {
    p.targetDig = null;
    const t = hollowTap(d, cell);
    if (!t) return;
    d.kinds = t.kinds;
    d.hollow = t.hollow;
    d.rev += 1;
    r.events.push({ t: 'hollow_lantern', cell, lit: t.lit, total: t.total, ...(t.hollow.pocket ? { pocket: true as const } : {}) });
    if (t.opened) r.events.push({ t: 'hollow_open' });
    return;
  }
  if (kind === 'hollow_chest' && r.bagShut) {
    p.targetDig = null;
    return;
  }
  if (kind === 'hollow_chest' && !d.hollow?.open) {
    r.events.push({ t: 'hollow_locked', cell });
    p.targetDig = null;
    return;
  }
  if (d.cave && cell === d.ladder && guardianBlocksLadder(r)) {
    // GP3-8: the cave guardian keeps the ladder rock shut until it falls.
    r.events.push({ t: 'guardian_blocks', cell });
    p.targetDig = null;
    return;
  }
  if (b.hard && !p.minesMithril) {
    r.events.push({ t: 'dig_too_hard', cell });
    p.targetDig = null;
    return;
  }
  // Blaster: every Nth swing also breaks the loose stone and dirt in the 3 x 3 around (no ore from those).
  d.swings = (d.swings ?? 0) + 1;
  if (blastNow(d.swings, p.skill)) blast(r, cell);
  const find = d.finds?.[cell];
  if (find?.kind === 'geode') {
    // Every swing counts one, whatever the pickaxe; a timed tap more (owner 30 Dec: holding opens it too).
    const total = geodeHitsDone(d, cell) + mult;
    d.rev += 1;
    if (total < nodeHits(d, cell, p.pickFit)) {
      d.hits[cell] = total;
      r.events.push({ t: 'dig', cell, hits: total, ...(timed ? { timed: true as const } : {}) });
      return;
    }
  } else {
    const strong = (p.skill?.doubleStrikePct ?? 0) > 0 && rng() < (p.skill?.doubleStrikePct ?? 0) / 100; // Double strike
    const total = (d.hits[cell] ?? 0) + p.hitsPerSwing * (strong ? 2 : 1) * mult;
    d.rev += 1;
    const need = nodeHits(d, cell, p.pickFit);
    if (greatStoneAt(d, cell)) greatStoneStep(r, total / need);
    if (total < need) {
      d.hits[cell] = total;
      r.events.push({ t: 'dig', cell, hits: total, ...(timed ? { timed: true as const } : {}), ...beat });
      return;
    }
  }
  const size = oreSizeAt(d, cell); // ORE SIZES: asked while it still stands
  const salt = caveSaltAt(r, cell);
  // Broken: the block becomes floor (a new kinds array and a new map: the old ones stay as they were).
  delete d.hits[cell];
  d.kinds = d.kinds.map((k, i) => (i === cell ? '' : k));
  const blocks: DungeonBlock[] = r.map.blocks.slice();
  blocks[cell] = 'floor';
  r.map = { ...r.map, blocks };
  d.rare = d.rare.filter((i) => i !== cell);
  p.targetDig = null;
  r.events.push({ t: 'dig_broken', cell, kind, ...(timed ? { timed: true as const } : {}), ...(find ? { find: find.kind } : {}), ...beat });
  if (d.cave) {
    d.broken = (d.broken ?? 0) + 1; // the ladder hint counts the nodes broken on this depth
    if (cell === d.ladder) r.events.push({ t: 'ladder_found', cell });
    if (d.great?.cell === cell) hooks.greatDown?.(cell, digCellCenter(cell, r.map.cols));
    if (b.filler) {
      // MINE CAVES slice 3: every XP_TABLE.rocks.every plain rock nodes broken give rocks.xp (the rest carries over).
      const n = (d.rocksXp ?? 0) + 1;
      const xp = xpFor({ t: 'rocks', count: n });
      d.rocksXp = xp > 0 ? n % XP_TABLE.rocks.every : n;
      hooks.gainXp(xp);
    }
  }
  const at = digCellCenter(cell, r.map.cols);
  const heart = wallVeinOnBreak(r, cell); // M3: the vein in the wall goes on
  if (heart) hooks.addLoot([heart], at);
  const inSeam = d.seam?.includes(cell) === true; // asked before the heart: taken first, it ends the seam
  const veinHeart = veinHeartOnBreak(r, cell, kind); // the heart of a big vein: extra ore, and what still stands of the vein crumbles
  if (veinHeart) hooks.addLoot([veinHeart], at);
  cobaltOnBreak(r, cell, kind, now); // ORE NATURES: cobalt hisses
  pouchOnBreak(r, cell, kind, at); // SURPRISE LADDER V3 (its own rng: the drops below roll as before)
  // BIG-MINE-1: the hollow's chest (or an RT5 puzzle pocket's) holds sure contents (items only); SAVE 95: it goes closed into the bag.
  if (kind === 'hollow_chest') {
    const pocket = d.hollow?.pocket === true;
    r.events.push({ t: 'hollow_chest', ...(pocket ? { pocket: true as const } : {}) });
    r.events.push({ t: 'chest_found', chest: pocket ? 'mine_pocket' : 'mine_hollow', loot: hollowChest(pocket), x: at.x, y: at.y });
    return;
  }
  // BIG-MINE-1 SEAM BONUS: the last node of today's seam pays a sure bar at once (items only, never gems).
  const seamPay = d.seam?.includes(cell) ? seamBonus(d, r.seam?.kind) : null;
  if (seamPay) {
    d.seamPaid = true;
    hooks.addLoot([seamPay], at);
    r.events.push({ t: 'seam_cleared', item: seamPay.item, qty: seamPay.qty });
  }
  // BIG-MINE-1: the floor's last vein node: say what waits at the ladder (the tally bonus itself is paid there, step.ts payTally).
  if (d.tally && d.tally.veins.some((v) => v.includes(cell))) {
    const waits = tallyBonus(d);
    if (waits) r.events.push({ t: 'tally_full', item: waits.item, qty: waits.qty });
  }
  // D4 M2: a gas pocket, fossil or crate pays its own way (and replaces the filler drop); a geode drops its rare item below.
  if (find && openFind(r, cell, find, now, rng, hooks, at)) return;
  if (!b.drop) return;
  if (b.filler) {
    // D12 M3: in a deep band a plain stone may be the band's building block instead (a seeded roll per cell, no rng drawn, no gem).
    const deep = d.cave ? deepBlockDrop(kind, r.map.seed, d.depth, cell) : null;
    if (deep) {
      hooks.addLoot([{ item: deep.block, qty: 1, rank: deep.rank }], at);
      r.events.push({ t: 'deep_block', cell, item: deep.block });
      return;
    }
    if (salt) hooks.addLoot([salt], at);
    if (rng() < DIG_FILLER_DROP_CHANCE) hooks.addFiller({ item: b.drop.item, qty: 1 }, at);
    return;
  }
  // ORE SIZES: a big node is two nodes' worth (ore and gem rolls), a small one the least its kind pays (1 ore) and fewer gem rolls.
  const rolls = size === 'big' ? ORE_SIZE_BIG.rolls : size === 'small' && rng() >= ORE_SIZE_SMALL.gems ? 0 : 1;
  const ore = b.drop;
  const base = size === 'small' ? ore.min : Array.from({ length: rolls }, () => rngInt(rng, ore.min, ore.max)).reduce((a, x) => a + x, 0);
  const qty = oreQtyOf(base, p.skill, rng);
  const loot: (Loot & { rank?: Rank })[] = [{ item: b.drop.item, qty, ...(b.rank !== 'common' ? { rank: b.rank } : {}) }];
  for (let i = 0; i < rolls; i++) if (rng() < rockGemChanceOf(p.skill)) loot.push({ item: 'gem', qty: 1 });
  hooks.addLoot(loot, at);
  hooks.gainXp(b.rank === 'common' ? xpFor({ t: 'ore', qty }) : xpFor({ t: 'rare_block' }));
  // RT3: a TODAY'S SEAM node pays ore only, never a gem pile (the seam must not raise the gem income).
  if (b.gemRank && !inSeam) for (let i = 0; i < rolls; i++) hooks.dropGems(b.gemRank, at);
}

/** One tick of the cave-in tiles. Returns true when the player was hurt (step.ts checks hp). */
export function digHazardTick(r: DungeonRun): void {
  const d = r.dig;
  const p = r.player;
  if (!d || d.hazards.length === 0) return;
  const here = blockAt(p);
  for (const h of d.hazards) {
    // D4 M2: a gas pocket reaches GAS_RADIUS_PX round its cell (it starts hissing when broken, never armed).
    const on = h.kind === 'gas' ? dist(p, blockCenter(h.c, h.r)) <= GAS_RADIUS_PX : here.c === h.c && here.r === h.r;
    if (h.kind === 'gas') {
      if (h.state !== 'cracking') continue;
      h.crackMs = Math.max(0, h.crackMs - DUNGEON_TICK_MS);
      if (h.crackMs > 0) continue;
      h.state = 'fallen';
      d.rev += 1;
      const raw = on ? hazardDamageOf(GAS_DAMAGE, p.skill) : 0;
      const damage = wornHazardDamage(raw, p.mineWear); // M-E Padded mine coat
      if (damage > 0) {
        p.hp -= damage;
        if (p.hp <= 0 && (p.skill?.lastStand ?? 0) > 0 && !p.lastStandUsed) {
          p.hp = 1;
          p.lastStandUsed = true;
        }
        r.lastHitBy = 'gas';
      }
      r.events.push({ t: 'gas_burst', cell: h.r * r.map.cols + h.c, damage, ...(raw > damage ? { saved: raw - damage } : {}) });
      continue;
    }
    if (h.state === 'armed' && on) {
      h.state = 'cracking';
      const held = p.mineWear?.tellMs ?? 0;
      h.crackMs = caveTellMsOf(p.skill) + held + (h.loose ? WALL_LOOSE_TELL_MS : 0); // Sure footing, M-E Surefoot boots, M3 loose roof
      d.rev += 1;
      r.events.push({ t: 'cave_crack', cell: h.r * r.map.cols + h.c, ...(held > 0 ? { held } : {}), ...(h.loose ? { roof: true as const } : {}) });
    } else if (h.state === 'cracking') {
      h.crackMs = Math.max(0, h.crackMs - DUNGEON_TICK_MS);
      if (h.crackMs > 0) continue;
      h.state = 'fallen';
      d.rev += 1;
      if (on) {
        const raw = hazardDamageOf(DIG_CAVEIN_DAMAGE, p.skill);
        const damage = wornHazardDamage(raw, p.mineWear); // M-E Padded mine coat
        p.hp -= damage;
        if (p.hp <= 0 && (p.skill?.lastStand ?? 0) > 0 && !p.lastStandUsed) {
          p.hp = 1;
          p.lastStandUsed = true;
        }
        r.lastHitBy = 'cave-in';
        r.events.push({ t: 'cave_in', cell: h.r * r.map.cols + h.c, damage, ...(raw > damage ? { saved: raw - damage } : {}) });
      }
    }
  }
}

/** The glint radius in blocks: the Keen eye skill plus the worn M-E Glowcap helm. */
export const runGlintBlocks = (p: Pick<DungeonRun['player'], 'skill' | 'mineWear'>): number => glintBlocksOf(p.skill) + (p.mineWear?.glintPlus ?? 0);

/** The rare blocks that glint now: unbroken rare cells within the glint radius (blocks) of the player. */
export function glintingCells(r: DungeonRun): number[] {
  const d = r.dig;
  if (!d) return [];
  const reach = runGlintBlocks(r.player) * DUNGEON_BLOCK;
  return d.rare.filter((cell) => dist(r.player, digCellCenter(cell, r.map.cols)) <= reach);
}

/** M-E: the glinting cells only the worn Glowcap helm reaches (farther than the bare Keen eye radius); empty without the helm. */
export function helmGlintCells(r: DungeonRun): number[] {
  if (!r.player.mineWear?.glintPlus) return [];
  const bare = glintBlocksOf(r.player.skill) * DUNGEON_BLOCK;
  return glintingCells(r).filter((cell) => dist(r.player, digCellCenter(cell, r.map.cols)) > bare);
}

/** J6: what the portal hint shows: `near` 0..1 (hum volume and arrow strength; 1 = on the portal), whether the HUD edge arrow
 *  shows, whether the pity timer has run out, and the unit direction from the player to the portal. */
export interface PortalHint {
  near: number;
  showArrow: boolean;
  pity: boolean;
  dx: number;
  dy: number;
}

/** J6 portal hint, pure: within `radiusBlocks` of the exit the hum and the arrow grow as the player gets closer (monotone); after
 *  PORTAL_PITY_MS on the depth the radius covers the whole cave and the arrow always shows. */
export function portalHint(player: { x: number; y: number }, exit: { c: number; r: number }, elapsedMs: number, radiusBlocks = PORTAL_HINT_BLOCKS): PortalHint {
  const at = blockCenter(exit.c, exit.r);
  const ex = at.x - player.x;
  const ey = at.y - player.y;
  const len = Math.hypot(ex, ey);
  const blocks = len / DUNGEON_BLOCK;
  const pity = elapsedMs >= PORTAL_PITY_MS;
  const radius = pity ? Math.max(radiusBlocks, Math.hypot(DIG_COLS, DIG_ROWS)) : radiusBlocks;
  const near = radius <= 0 ? 0 : Math.max(0, Math.min(1, 1 - blocks / radius));
  return { near, showArrow: pity || blocks <= radius, pity, dx: len > 0 ? ex / len : 0, dy: len > 0 ? ey / len : 0 };
}

/** The portal hint of a dig run right now (null outside the dig mine); the pity timer counts from the depth's start. */
export function runPortalHint(r: DungeonRun): PortalHint | null {
  if (!r.dig || r.map.exit.c < 0) return null;
  return portalHint(r.player, r.map.exit, r.timeMs - (r.dig.enteredMs ?? 0));
}

/** MINE CAVES: is the ladder hint on (the ladder rock glints, the HUD edge arrow shows)? After LADDER_HINT_NODES nodes broken on the
 *  depth (depth 1: LADDER_HINT_NODES_FIRST), after LADDER_PITY_MS on the depth, when every enemy of the floor is dead, or once the
 *  ladder is found. False outside a cave floor. */
export function ladderHintOn(r: DungeonRun): boolean {
  const d = r.dig;
  if (!d?.cave || d.ladder == null) return false;
  if (d.kinds[d.ladder] === '') return true;
  if (r.timeMs - (d.enteredMs ?? 0) >= LADDER_PITY_MS) return true;
  if ((d.broken ?? 0) >= (d.depth <= 1 ? LADDER_HINT_NODES_FIRST : LADDER_HINT_NODES)) return true;
  if (d.bugs) return (d.mobs ?? 0) >= BUGS_FOR_LADDER && d.bugs.length === 0; // THE CALM MINE: every insect of the floor caught
  return (d.mobs ?? 0) > 0 && r.enemies.every(isHarmless);
}

/** MINE CAVES: the hint of a mine run in the PortalHint shape. On a cave floor: showArrow = the hint is on (ladderHintOn), near 0..1
 *  over the whole floor while on (0 while off), pity = the pity time has run out; dx, dy point at the ladder. An OLD dig run (no
 *  dig.cave) gets runPortalHint; null outside the mine. */
export function runLadderHint(r: DungeonRun): PortalHint | null {
  const d = r.dig;
  if (!d) return null;
  if (!d.cave || d.ladder == null) return runPortalHint(r);
  const at = digCellCenter(d.ladder, r.map.cols);
  const ex = at.x - r.player.x;
  const ey = at.y - r.player.y;
  const len = Math.hypot(ex, ey);
  const on = ladderHintOn(r);
  const radius = Math.hypot(r.map.cols, r.map.rows);
  const near = on ? Math.max(0, Math.min(1, 1 - len / DUNGEON_BLOCK / radius)) : 0;
  const pity = r.timeMs - (d.enteredMs ?? 0) >= LADDER_PITY_MS;
  return { near, showArrow: on, pity, dx: len > 0 ? ex / len : 0, dy: len > 0 ? ey / len : 0 };
}

/** J6 Rope up: starts the channel (dig mine, active, not already roping): the player stops; ROPE_UP_MS later the visit is banked. */
export function ropeUpInput(r: DungeonRun, now: number): void {
  const p = r.player;
  if (!r.dig || r.status !== 'active' || p.ropeUpAt != null) return;
  p.ropeUpAt = now + ROPE_UP_MS;
  if (p.targetBug != null) p.targetBug = null;
  p.path = [];
  p.targetDig = null;
  p.pendingDig = false;
  p.targetEnemyId = null;
  p.pendingHit = false;
  r.events.push({ t: 'rope_start', endsAt: p.ropeUpAt });
}

/** J6: a walk, dig or hit while roping up breaks the rope (the input itself still goes on). */
export function ropeUpBreak(r: DungeonRun, why: 'hurt' | 'moved'): void {
  if (r.player.ropeUpAt == null) return;
  r.player.ropeUpAt = null;
  r.events.push({ t: 'rope_broken', why });
}

/** J6: one tick of the rope: damage this tick (hp below `hpBefore`) breaks it; else at its end time it is done (true = leave now). */
export function ropeUpTick(r: DungeonRun, hpBefore: number): boolean {
  const p = r.player;
  if (p.ropeUpAt == null) return false;
  if (p.hp < hpBefore) {
    ropeUpBreak(r, 'hurt');
    return false;
  }
  if (r.timeMs < p.ropeUpAt) return false;
  p.ropeUpAt = null;
  return true;
}

/** Treasure sense (crypt): closed chests within the chest glint radius shine through the dark (none without the skill). */
export function glintingChests(r: DungeonRun): number[] {
  const reach = chestGlintBlocksOf(r.player.skill) * DUNGEON_BLOCK;
  if (reach <= 0) return [];
  return r.chests.filter((c) => !c.opened && dist(r.player, c) <= reach).map((c) => c.id);
}
