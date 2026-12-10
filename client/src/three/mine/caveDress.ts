// MINE 10 Dec: the CAVE DRESSING plan (pure, tested; look only, nothing blocks or changes the run). Each cave of a cave floor gets a few
// small pieces by its type (mineLooks.json "dress": stalagmites in the echo halls, glowing mushrooms in the grottos, timber props in the
// collapsed galleries and the entrance, crystal shards in the vaults, puddles in the flooded pockets) and a LANTERN POST at the cave's
// lit middle (caves with a light). The miner's CAMP (a crate, a pick and a small fire, look only) sits in the entrance cave near the
// start. Pieces stand on open floor that touches the bedrock rim (pushed toward it, so they hug the wall and never stand in the way);
// never on the spawn cell or next to it, the ladder, the exit, a cave-in tile or a node. Hashed per cell, so a floor always looks the same.
import { DUNGEON_BLOCK, type DungeonRun } from '@pixel-hotel/shared';
import { cellHash } from './mineLayout.ts';

export type DressKind = 'stalagmite' | 'mushroom' | 'timber' | 'shard' | 'puddle' | 'lantern' | 'crate' | 'campfire';

export interface DressPiece {
  kind: DressKind;
  cell: number;
  /** World units (cell middle pushed toward the rim). */
  x: number;
  z: number;
  /** Yaw (rad) and size factor. */
  yaw: number;
  scale: number;
}

/** Per cave type: which pieces and how many per 10 edge cells (mineLooks.json "dress"). */
export type DressTable = Record<string, { kinds: DressKind[]; per10: number; lantern?: boolean }>;

/** The most pieces on one floor (the instanced meshes' caps). */
export const DRESS_MAX = 90;

/** True when the open cell (c, r) touches bedrock among its 4 neighbours; returns the push toward it (units) or null. */
function rimPush(run: DungeonRun, c: number, r: number): { dx: number; dz: number } | null {
  const { cols, rows } = run.map;
  const kinds = run.dig?.kinds ?? [];
  let dx = 0;
  let dz = 0;
  const dirs: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [ox, oz] of dirs) {
    const cc = c + ox;
    const rr = r + oz;
    if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
    if (kinds[rr * cols + cc] === 'bedrock') {
      dx += ox;
      dz += oz;
    }
  }
  if (dx === 0 && dz === 0) return null;
  const len = Math.hypot(dx, dz);
  return { dx: dx / len, dz: dz / len };
}

/** The dressing of a cave floor (empty for an old dig run). */
export function dressPlan(run: DungeonRun, table: DressTable): DressPiece[] {
  const d = run.dig;
  if (!d?.cave) return [];
  const { cols } = run.map;
  const kinds = d.kinds;
  const spawn = { c: Math.floor(run.map.spawn.x / DUNGEON_BLOCK), r: Math.floor(run.map.spawn.y / DUNGEON_BLOCK) };
  const banned = new Set<number>();
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) banned.add((spawn.r + dr) * cols + spawn.c + dc);
  banned.add(run.map.exit.r * cols + run.map.exit.c);
  if (d.ladder != null) banned.add(d.ladder);
  for (const h of d.hazards) banned.add(h.r * cols + h.c);
  const free = (cell: number): boolean => !banned.has(cell) && !kinds[cell] && run.map.blocks[cell] === 'floor';
  const out: DressPiece[] = [];
  const used = new Set<number>();
  const put = (kind: DressKind, cell: number, push: { dx: number; dz: number } | null, k = 0.28): void => {
    if (out.length >= DRESS_MAX || used.has(cell)) return;
    used.add(cell);
    const c = cell % cols;
    const r = Math.floor(cell / cols);
    // Timber props and crates face away from the wall they lean on; the rest turn by hash.
    const faced = push && (kind === 'timber' || kind === 'crate');
    const yaw = faced ? Math.atan2(push.dx, push.dz) : cellHash(cell, 41) * Math.PI * 2;
    out.push({ kind, cell, x: c + 0.5 + (push?.dx ?? 0) * k, z: r + 0.5 + (push?.dz ?? 0) * k, yaw, scale: 0.8 + cellHash(cell, 42) * 0.4 });
  };
  (run.map.caveTypes ?? []).forEach((type, i) => {
    const room = run.map.rooms[i];
    const look = table[type];
    if (!room || !look) return;
    // The lantern post: the free cell nearest the cave's middle (where the cave light hangs).
    if (look.lantern) {
      const mx = room.x + room.w / 2;
      const mz = room.y + room.h / 2;
      let best = -1;
      let bestD = Infinity;
      for (let r = room.y; r < room.y + room.h; r++) {
        for (let c = room.x; c < room.x + room.w; c++) {
          const cell = r * cols + c;
          if (!free(cell)) continue;
          const dd = Math.hypot(c + 0.5 - mx, r + 0.5 - mz);
          if (dd < bestD) {
            bestD = dd;
            best = cell;
          }
        }
      }
      if (best >= 0) put('lantern', best, null);
    }
    // Edge pieces: about per10 per 10 open cells along the rim, picked by hash.
    if (look.kinds.length === 0 || look.per10 <= 0) return;
    for (let r = room.y; r < room.y + room.h; r++) {
      for (let c = room.x; c < room.x + room.w; c++) {
        const cell = r * cols + c;
        if (!free(cell)) continue;
        const push = rimPush(run, c, r);
        const kind = look.kinds[Math.floor(cellHash(cell, 44) * look.kinds.length)]!;
        if (kind === 'puddle') {
          if (cellHash(cell, 43) < look.per10 / 20) put(kind, cell, null);
          continue;
        }
        if (!push || cellHash(cell, 43) >= look.per10 / 10) continue;
        put(kind, cell, push);
      }
    }
  });
  // The miner's camp: a small fire against the rim of the entrance cave, the nearest such cell to the start (never next to it),
  // and a crate on a rim cell beside it. Both hug the wall, so the walk never goes through them.
  const entry = (run.map.caveTypes ?? []).indexOf('entry');
  const room = entry >= 0 ? run.map.rooms[entry] : undefined;
  if (room) {
    let best = -1;
    let bestD = Infinity;
    for (let r = room.y; r < room.y + room.h; r++) {
      for (let c = room.x; c < room.x + room.w; c++) {
        const cell = r * cols + c;
        if (!free(cell) || !rimPush(run, c, r)) continue;
        const dd = Math.hypot(c - spawn.c, r - spawn.r);
        if (dd < bestD) {
          bestD = dd;
          best = cell;
        }
      }
    }
    if (best >= 0) {
      const c = best % cols;
      const r = Math.floor(best / cols);
      used.delete(best);
      const at = out.findIndex((p) => p.cell === best);
      if (at >= 0) out.splice(at, 1);
      put('campfire', best, rimPush(run, c, r), 0.15);
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]) {
        const cell = (r + dr) * cols + c + dc;
        if (!free(cell) || !rimPush(run, c + dc, r + dr)) continue;
        const was = out.findIndex((p) => p.cell === cell);
        if (was >= 0) {
          out.splice(was, 1);
          used.delete(cell);
        }
        put('crate', cell, rimPush(run, c + dc, r + dr), 0.22);
        break;
      }
    }
  }
  return out;
}
