// SET PAIRS (26 Dec; what each pair asks: config/duos.ts). Pure, no rng (hashes of seed, floor and id, cryptLife.ts lifeHash), called as the
// LAST pass over a crypt floor's enemies: packFight gathered them before the bowmen, wardens, rams and keepers were made, so until now
// who stood beside whom was chance. Enemies change place and pack, never kind, id, hp, number or loot.
// - The floor's pairs come first, each in a pack room of its own: the front one a few steps from the door, the other behind it.
// - The rest of the packed enemies stand two by two in the rooms left over, never two shooters together while there is a choice. One may
//   join a pair when the room then still holds at most two kinds (floor 1: always two foes at most).
// - Nobody stands loose in a pack's room.
// - THE BELL PAIR: see fight2Packs.ts (PackState.bell).

import { DUNGEON_BLOCK, DUO_BACK_BLOCKS, DUO_FRONT_BLOCKS, FOE_DUOS, PACK_MAX, PACK_MAX_FLOOR1, type DuoId, type EnemyKind } from '../config.ts';
import { lifeHash } from './cryptLife.ts';
import { fixedEnemy, packGround, type FloorCell, type PackPlan } from './cryptFight.ts';
import { blockAt, blockCenter } from './grid.ts';
import { blockDistances, type FloorPlan } from './layoutCommon.ts';
import { isRangedKind } from './ranged.ts';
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
  const fixedCells = new Set(enemies.filter(fixedEnemy).map((e) => ground.key(blockAt(e))));
  const rooms = [...packs.map((p) => p.room), ...ground.bigRooms.filter((i) => !packs.some((p) => p.room === i)).sort((a, b) => h(a, 1) - h(b, 1) || a - b)]
    .filter((i) => ground.spotsIn(i, fixedCells).length >= max);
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

  // 1. The set pairs.
  const defs = FOE_DUOS.filter((d) => floor >= d.from);
  const bell = defs.findIndex((d) => d.id === 'bell');
  const ram = defs.findIndex((d) => d.id === 'ram');
  if (bell >= 0 && ram >= 0 && h(3, 3) % 2 === 1) [defs[bell], defs[ram]] = [defs[ram]!, defs[bell]!];
  for (const d of defs) {
    if (left < 2 || groups.length >= rooms.length) break;
    const back = pick(d.back);
    const front = back && pick(d.front, back);
    if (back && front) add([front, back], d.id);
  }
  // A bell over one sleeper is a small threat: a second one if the floor has it to spare (a walker before a shooter).
  const bellRoom = groups.find((g) => g.duo === 'bell');
  const sleeper = bellRoom && max > 2 && left > 0 ? (pool.find((e) => !isRangedKind(e.kind) && e.kind !== 'bell_keeper') ?? pool.find((e) => e.kind !== 'bell_keeper')) : undefined;
  if (bellRoom && sleeper) {
    bellRoom.members.push(...pool.splice(pool.indexOf(sleeper), 1));
    left -= 1;
  }
  // 2. The others two by two.
  while (left >= 2 && pool.length >= 2 && groups.length < rooms.length) {
    const a = pool[0]!;
    const b = pool.find((x) => x !== a && !(isRangedKind(a.kind) && isRangedKind(x.kind)));
    if (b) add([a, b]);
    else if (floor <= 1) break;
    else add([a, pool[1]!]);
  }
  // 3. One more in a room that still holds two kinds with it (the smallest pack first).
  for (const e of [...pool]) {
    if (left <= 0) break;
    const g = [...groups].sort((a, b) => a.members.length - b.members.length)
      .find((x) => x.members.length < max && (x.members.some((m) => m.kind === e.kind && m.kind !== 'bell_keeper') || new Set(x.members.map((m) => m.kind)).size < 2));
    if (!g) continue;
    g.members.push(e);
    pool.splice(pool.indexOf(e), 1);
    left -= 1;
  }

  // Places. The loose ones first: whoever stood loose outside a pack's room stays; the others take a place a packed one left, or a free one.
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
  const vacated = plan.enemies.filter((e) => !fixedEnemy(e) && !pool.some((x) => x.id === e.id)).map((e) => blockAt(e)).filter((p) => !packRooms.has(ground.roomOf(p)));
  const roomy = (i: number): boolean => i >= 0 && Math.min(map.rooms[i]!.w, map.rooms[i]!.h) >= ROOMY;
  const crowd = (i: number): number => pool.filter((e) => !homeless.includes(e) && ground.roomOf(blockAt(e)) === i).length;
  while (homeless.length > 0) {
    const e = homeless[0]!;
    const spot = vacated.find((p) => !taken.has(ground.key(p)) && (!needsRoom(e) || roomy(ground.roomOf(p))))
      ?? [...freeRooms].sort((a, b) => crowd(a) - crowd(b)).filter((i) => !needsRoom(e) || roomy(i)).map((i) => ground.spotsIn(i, taken)[0]).find((p) => p)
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
