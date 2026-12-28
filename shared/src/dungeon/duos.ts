// SET PAIRS (26 Dec; what each pair asks: config/duos.ts). Pure, no rng (hashes of seed, floor and id, cryptLife.ts lifeHash), called as the
// LAST pass over a crypt floor's enemies: packFight gathered them before the bowmen, wardens, rams and keepers were made, so until now
// who stood beside whom was chance. Enemies change place and pack, never kind, id, hp, number or loot.
// - LOOSER (owner 26 Dec): a floor has none, one or two set pairs, each in a pack room of its own: the front one a few steps from the
//   door, the other behind it. Now and then three others stand together (never on floor 1); the rest stand alone, in the emptiest rooms.
// - Nobody stands loose in a pack's room.
// - THE BELL PAIR: see fight2Packs.ts (PackState.bell).

import { DUO_BACK_BLOCKS, DUO_COUNT_PERCENT, DUO_FRONT_BLOCKS, FOE_DUOS, PACK_MAX, PACK_MAX_FLOOR1, TRIO_FROM_FLOOR, TRIO_PERCENT, type DuoId, type EnemyKind } from '../config.ts';
import { lifeHash } from './cryptLife.ts';
import { fixedEnemy, packGround, type FloorCell, type PackPlan } from './cryptFight.ts';
import { guardRoomOf } from './floorFinds.ts';
import { blockAt, blockCenter } from './grid.ts';
import { blockDistances, type FloorPlan } from './layoutCommon.ts';
import { shootsFromAfar } from './ranged.ts';
import type { Enemy } from './run.ts';

/** lifeHash salt of the pairs. */
const SALT = 7213;
/** A sentinel or a ram needs a real room (blocks on its short side), as in dodgeSpawn.ts and newMobs.ts. */
const ROOMY = 4;
const cheb = (a: FloorCell, b: FloorCell): number => Math.max(Math.abs(a.c - b.c), Math.abs(a.r - b.r));
const needsRoom = (e: Enemy): boolean => e.kind === 'laser_sentinel' || e.kind === 'tomb_ram';

interface Group {
  room: number;
  /** In the order they are placed; a pair: front first, then the one behind. */
  members: Enemy[];
  duo?: DuoId;
}

export function pairUp(plan: FloorPlan, packs: readonly PackPlan[], seed: number, floor: number): { plan: FloorPlan; packs: PackPlan[] } {
  if (packs.length === 0) return { plan, packs: [...packs] };
  const map = plan.map;
  const max = floor <= 1 ? PACK_MAX_FLOOR1 : PACK_MAX;
  const h = (a: number, b: number): number => lifeHash(seed, floor + SALT, a, b);
  const ground = packGround(plan, h);
  const enemies = plan.enemies.map((e) => ({ ...e }));
  const packedBefore = new Set(packs.flatMap((p) => p.ids));
  const guarded = guardRoomOf(map);
  const fixedCells = new Set(enemies.filter(fixedEnemy).map((e) => ground.key(blockAt(e))));
  const rooms = [...packs.map((p) => p.room), ...ground.bigRooms.filter((i) => !packs.some((p) => p.room === i)).sort((a, b) => h(a, 1) - h(b, 1) || a - b)]
    .filter((i) => ground.spotsIn(i, fixedCells).length >= max)
    .sort((a, b) => Number(b === guarded) - Number(a === guarded)); // the hoard and the locked chest get a group before any other room
  const pool = enemies.filter((e) => !fixedEnemy(e)).sort((a, b) => h(a.id, 2) - h(b.id, 2) || a.id - b.id);
  let left = packedBefore.size; // as many foes in packs as before, no more
  const groups: Group[] = [];
  const pick = (kinds: readonly EnemyKind[], not?: Enemy): Enemy | undefined => {
    for (const k of kinds) {
      const e = pool.find((x) => x.kind === k && x !== not);
      if (e) return e;
    }
    return undefined;
  };
  const add = (members: Enemy[], duo?: DuoId): void => {
    for (const e of members) pool.splice(pool.indexOf(e), 1);
    left -= members.length;
    groups.push({ room: rooms[groups.length]!, members, ...(duo ? { duo } : {}) });
  };

  // 1. None, one or two set pairs, in an order of this floor's own.
  const roll = h(3, 5) % 100;
  let want = 0;
  for (let sum = DUO_COUNT_PERCENT[0]!; roll >= sum && want < DUO_COUNT_PERCENT.length - 1; sum += DUO_COUNT_PERCENT[want]!) want += 1;
  const defs = FOE_DUOS.map((d, i) => ({ d, i })).filter(({ d }) => floor >= d.from).sort((a, b) => h(a.i, 3) - h(b.i, 3) || a.i - b.i);
  for (const { d } of defs) {
    if (left < 2 || groups.length >= Math.min(want, rooms.length)) break;
    const back = pick(d.back);
    const front = back && pick(d.front, back);
    if (back && front) add([front, back], d.id);
  }
  // A bell over one sleeper is a small threat: a second one if the floor has it to spare (a walker before a shooter; never two shooters).
  const bellRoom = groups.find((g) => g.duo === 'bell');
  const sleeper = bellRoom && max > 2 && left > 0 ? (pool.find((e) => !shootsFromAfar(e.kind) && e.kind !== 'bell_keeper') ?? (shootsFromAfar(bellRoom.members[0]!.kind) ? undefined : pool.find((e) => e.kind !== 'bell_keeper'))) : undefined;
  if (bellRoom && sleeper) {
    bellRoom.members.push(...pool.splice(pool.indexOf(sleeper), 1));
    left -= 1;
  }
  // 2. Now and then a group of three, with one shooter at most. Everyone else stands alone.
  if (floor >= TRIO_FROM_FLOOR && left >= 3 && groups.length < rooms.length && (groups.length === 0 || h(5, 7) % 100 < TRIO_PERCENT)) {
    const trio: Enemy[] = [];
    for (const e of pool) if (trio.length < 3 && !(shootsFromAfar(e.kind) && trio.some((x) => shootsFromAfar(x.kind)))) trio.push(e);
    if (trio.length === 3) add(trio);
  }

  // Places. The loose ones first: whoever stood loose outside a pack's room stays; the others go to the emptiest rooms.
  const packRooms = new Set(groups.map((g) => g.room));
  const taken = new Set(fixedCells);
  const put = (e: Enemy, p: FloorCell): void => {
    const at = blockCenter(p.c, p.r);
    e.x = at.x;
    e.y = at.y;
    taken.add(ground.key(p));
  };
  const homeless: Enemy[] = [];
  for (const e of pool) {
    if (packedBefore.has(e.id) || packRooms.has(ground.roomOf(blockAt(e)))) homeless.push(e);
    else taken.add(ground.key(blockAt(e)));
  }
  const freeRooms = ground.fightRooms.filter((i) => !packRooms.has(i)).sort((a, b) => h(a, 4) - h(b, 4) || a - b);
  const roomy = (i: number): boolean => i >= 0 && Math.min(map.rooms[i]!.w, map.rooms[i]!.h) >= ROOMY;
  const crowd = (i: number): number => pool.filter((e) => !homeless.includes(e) && ground.roomOf(blockAt(e)) === i).length;
  // A find room without a group gets a loose one: whoever has no place yet, else one from the fullest room.
  const bare = freeRooms.includes(guarded) && crowd(guarded) === 0;
  if (bare && homeless.length === 0) {
    const from = [...pool].filter((e) => !needsRoom(e) || roomy(guarded)).sort((a, b) => crowd(ground.roomOf(blockAt(b))) - crowd(ground.roomOf(blockAt(a))))[0];
    if (from) homeless.push(from);
  }
  const rank = (i: number): number => (bare && i === guarded && crowd(i) === 0 ? -1 : crowd(i));
  while (homeless.length > 0) {
    const e = homeless[0]!;
    const spot = [...freeRooms].sort((a, b) => rank(a) - rank(b)).filter((i) => !needsRoom(e) || roomy(i)).map((i) => ground.spotsIn(i, taken)[0]).find((p) => p)
      ?? groups.map((g) => ground.spotsIn(g.room, taken)[0]).find((p) => p);
    if (spot) put(e, spot);
    homeless.shift();
  }

  // The packs: a pair stands in line from the door (the room's block the fewest steps from the arrival stairs), the rest near the middle.
  const s = blockAt(map.spawn);
  const steps = blockDistances(map, s.c, s.r);
  for (const g of groups) {
    const rc = map.rooms[g.room]!;
    const mine: FloorCell[] = [];
    const near = (want: FloorCell): FloorCell | undefined => {
      const spots = ground.spotsIn(g.room, taken).sort((a, b) => Math.hypot(a.c - want.c, a.r - want.r) - Math.hypot(b.c - want.c, b.r - want.r));
      return spots.find((p) => mine.every((m) => cheb(m, p) >= 2)) ?? spots[0];
    };
    const mid = { c: rc.x + (rc.w - 1) / 2, r: rc.y + (rc.h - 1) / 2 };
    const door = doorOf(rc, steps, map.cols) ?? mid;
    const len = Math.hypot(mid.c - door.c, mid.r - door.r) || 1;
    const at = (blocks: number): FloorCell => ({ c: door.c + ((mid.c - door.c) / len) * blocks, r: door.r + ((mid.r - door.r) / len) * blocks });
    const [front, back, ...more] = g.members;
    // The one behind first: it needs the far side; then the front one, at least a step before it.
    for (const [e, want] of [[back!, g.duo ? at(DUO_BACK_BLOCKS) : mid], [front!, g.duo ? at(DUO_FRONT_BLOCKS) : mid], ...more.map((x) => [x, mid] as const)] as const) {
      const p = near(want);
      if (!p) continue;
      mine.push(p);
      put(e, p);
    }
  }
  return {
    plan: { ...plan, enemies },
    packs: groups.map((g) => ({ room: g.room, ids: g.members.map((e) => e.id), ...(g.duo ? { duo: g.duo } : {}), ...(g.duo === 'bell' ? { bell: g.members[1]!.id } : {}) })),
  };
}

/** The block of a room the player reaches first. */
function doorOf(rc: { x: number; y: number; w: number; h: number }, steps: readonly number[], cols: number): FloorCell | null {
  let best: FloorCell | null = null;
  let bestD = Infinity;
  for (let r = rc.y; r < rc.y + rc.h; r++) {
    for (let c = rc.x; c < rc.x + rc.w; c++) {
      const d = steps[r * cols + c] ?? -1;
      if (d >= 0 && d < bestD) {
        bestD = d;
        best = { c, r };
      }
    }
  }
  return best;
}
