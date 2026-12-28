// LIBRARY FOES (28 Dec; numbers and what each one asks: config/libraryFoes.ts): who becomes a Biting Book or an Ink Spirit, and how the two
// move between their blows (foeMoves.ts has the blows). Pure. The spawn draws from its own rng (floorRng), so every other roll of a floor stays.
// They like the library: a foe that already stands in one is changed first.

import { BITE_BOOKS_PER_FLOOR, BOOK_RING_PX, INK_KEEP_MAX_PX, INK_KEEP_MIN_PX, INK_SPIRITS_PER_FLOOR, type EnemyKind } from '../config.ts';
import { lineOfSight, type NavGrid } from '../nav.ts';
import { slide } from './combat.ts';
import { blockAt } from './grid.ts';
import { floorRng, makeEnemy, type FloorPlan } from './layoutCommon.ts';
import type { DungeonRun, Enemy } from './run.ts';

const perFloor = (list: readonly number[], n: number): number => list[Math.min(list.length, Math.max(1, n)) - 1] ?? 0;

/** The crypt floor with its Biting Books and Ink Spirits: converted, never added. The plan given is not changed. */
export function applyLibraryFoes(plan: FloorPlan, seed: number, n: number): FloorPlan {
  const rng = floorRng(seed ^ 0xb00c5, n + 4000);
  const { rooms, roomInfo } = plan.map;
  const inLibrary = (e: Enemy): boolean => {
    const b = blockAt(e);
    return rooms.some((r, i) => roomInfo?.[i]?.theme === 'library' && b.c >= r.x && b.c < r.x + r.w && b.r >= r.y && b.r < r.y + r.h);
  };
  const pool = plan.enemies.filter((e) => !e.mimic && !e.elder);
  const changed = new Map<number, EnemyKind>();
  const change = (from: readonly EnemyKind[], to: EnemyKind, count: number): void => {
    for (let i = 0; i < count; i++) {
      const free = pool.filter((e) => from.includes(e.kind) && !changed.has(e.id));
      const shelf = free.filter(inLibrary);
      const list = shelf.length > 0 ? shelf : free;
      if (list.length === 0) return;
      changed.set(list[Math.floor(rng() * list.length)]!.id, to);
    }
  };
  // The book for a light walker or a bat, the spirit for a shooter: each pays like the one it replaces (Enemy.paysAs; step.ts kill).
  change(['slime', 'bat', 'twin_ooze'], 'bite_book', perFloor(BITE_BOOKS_PER_FLOOR, n));
  change(['ash_bowman', 'laser_sentinel'], 'ink_spirit', perFloor(INK_SPIRITS_PER_FLOOR, n));
  if (changed.size === 0) return plan;
  return { ...plan, enemies: plan.enemies.map((e) => (changed.has(e.id) ? { ...makeEnemy(e.id, changed.get(e.id)!, n, e.x, e.y), paysAs: e.kind } : e)) };
}

const AWAY = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2];

/** One tick of their own walk, `move` px long: true = done, false = the usual chase (another kind, or still too far off). */
export function libraryWalk(r: DungeonRun, e: Enemy, grid: NavGrid, move: number): boolean {
  if (e.kind !== 'bite_book' && e.kind !== 'ink_spirit') return false;
  const p = r.player;
  const d = Math.hypot(e.x - p.x, e.y - p.y);
  const near = e.kind === 'bite_book' ? BOOK_RING_PX + move : INK_KEEP_MAX_PX;
  if (d > near || !lineOfSight(grid, e, p)) return false;
  e.path = [];
  const ox = d > 1e-6 ? (e.x - p.x) / d : 0;
  const oy = d > 1e-6 ? (e.y - p.y) / d : 1;
  const go = (dx: number, dy: number): boolean => {
    // Tried on a copy: a way that is mostly wall is not walked at all, so two tries never add up to one long step.
    const to = { x: e.x, y: e.y };
    slide(to, dx, dy, move, grid);
    if (Math.hypot(to.x - e.x, to.y - e.y) <= move * 0.5) return false;
    e.x = to.x;
    e.y = to.y;
    return true;
  };
  if (e.kind === 'bite_book') {
    // Round you, easing back to its ring; a wall turns it round.
    const turn = e.turn ?? (e.id % 2 ? 1 : -1);
    const out = Math.max(-1, Math.min(1, (BOOK_RING_PX - d) / 12));
    const x = -oy * turn + ox * out;
    const y = ox * turn + oy * out;
    const len = Math.hypot(x, y);
    e.turn = go(x / len, y / len) ? turn : turn === 1 ? -1 : 1;
  } else if (d < INK_KEEP_MIN_PX) {
    // Straight away from you, else along the wall; cornered = it stands.
    const a = Math.atan2(oy, ox);
    for (const t of AWAY) if (go(Math.cos(a + t), Math.sin(a + t))) break;
  }
  return true;
}
