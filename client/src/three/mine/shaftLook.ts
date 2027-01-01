// TWO SHAFTS (shared/src/dungeon/mineShafts.ts), the look, pure (no three.js, tested): each shaft has its own light and its own things standing
// about, on top of the depth band's stone, so you see at once which way you came. Palette names only. No rule here.
import { DUNGEON_BLOCK, type DungeonRun, type MineShaft, type PaletteName } from '@pixel-hotel/shared';
import { cellHash } from './mineLayout.ts';
import type { DressKind, DressPiece } from './caveDress.ts';

export interface ShaftLook {
  /** What stands about, and how many pieces. Null (1 Jan): nothing, for what would stand there looks like ore or crystal you can dig; the real
   *  ones of this floor are the sight. */
  piece: DressKind | null;
  count: number;
  /** The colour of the shaft (its card, its pieces' own light and the sign). */
  light: PaletteName;
  /** The colour your lantern and the sky light turn to, and how far (0..1). */
  lamp: PaletteName;
  pull: number;
  /** Specks that float off the pieces (steam, spores, glitter). */
  speck: PaletteName | null;
  /** How much of the cave's own light is left (missing = all of it). */
  dim?: number;
}

/** The least steps between two scaffolds, and from the spot where you come down to the first one. */
export const SCAFFOLD_APART = 9;
export const SCAFFOLD_FROM_START = 4;

const ORE_LIGHT: Record<string, PaletteName> = { copper: 'orange', iron: 'skin', mithril: 'cyan' };

export function shaftLook(s: MineShaft): ShaftLook {
  switch (s.id) {
    case 'spring': return { piece: 'spring', count: 7, light: 'cyan', lamp: 'cyan', pull: 0.5, speck: 'white' };
    case 'grove': return { piece: 'bigcap', count: 16, light: 'lime', lamp: 'lime', pull: 0.45, speck: 'lime' };
    case 'rift': return { piece: null, count: 0, light: 'orchid', lamp: 'orchid', pull: 0.5, speck: 'rose' };
    case 'works': return { piece: 'scaffold', count: 12, light: 'butter', lamp: 'butter', pull: 0.5, speck: null };
    // A pale lamp, so the ore keeps its own colour against the rock.
    case 'lode': return { piece: null, count: 0, light: ORE_LIGHT[s.ore ?? 'iron']!, lamp: 'silver', pull: 0.6, speck: ORE_LIGHT[s.ore ?? 'iron']! };
  }
}

/** Where a shaft's pieces stand: `ok` = free floor a piece may take, `push` = the way to the rock beside a cell (null = none). A few near the
 *  spot where you come down, the rest all over; pools lie in the open, the rest hugs the rock. Hashed: a floor always looks the same. */
export function shaftPieces(run: DungeonRun, look: ShaftLook, ok: (cell: number) => boolean, push: (c: number, r: number) => { dx: number; dz: number } | null, standing: readonly number[] = []): DressPiece[] {
  const { piece } = look;
  if (!piece) return [];
  const { cols } = run.map;
  const sc = Math.floor(run.map.spawn.x / DUNGEON_BLOCK);
  const sr = Math.floor(run.map.spawn.y / DUNGEON_BLOCK);
  const pool = look.piece === 'spring' || look.piece === 'puddle';
  const spots: { cell: number; d: number; h: number; p: { dx: number; dz: number } | null }[] = [];
  run.map.blocks.forEach((_, cell) => {
    if (!ok(cell)) return;
    const c = cell % cols;
    const r = Math.floor(cell / cols);
    const p = push(c, r);
    if (look.piece === 'spring' ? ![1, -1, cols, -cols].every((o) => ok(cell + o)) : !pool && !p) return;
    spots.push({ cell, d: Math.abs(c - sc) + Math.abs(r - sr), h: cellHash(cell, 61), p });
  });
  // Pools keep three cells between them, so they never run into each other. 1 JAN: scaffolds stood in a row in front of the doll like market stalls:
  // now one in sight of the start and the rest far apart (`standing` = the cells of those already there).
  const apart = pool ? 4 : look.piece === 'scaffold' ? SCAFFOLD_APART : 0;
  const far = (a: number, b: number): boolean => Math.abs((a % cols) - (b % cols)) + Math.abs(Math.floor(a / cols) - Math.floor(b / cols)) >= apart;
  const taken: number[] = [];
  const fits = (cell: number): boolean => apart === 0 || (taken.every((t) => far(t, cell)) && standing.every((t) => far(t, cell)));
  const take = (list: typeof spots, until: number): void => {
    for (const x of list) if (taken.length < until && !taken.includes(x.cell) && fits(x.cell)) taken.push(x.cell);
  };
  take([...spots].filter((x) => x.d >= (look.piece === 'scaffold' ? SCAFFOLD_FROM_START : 2)).sort((a, b) => a.d - b.d || a.cell - b.cell), apart ? 1 : 4);
  take(spots.filter((x) => look.piece !== 'scaffold' || x.d >= SCAFFOLD_FROM_START).sort((a, b) => a.h - b.h), look.count);
  const byCell = new Map(spots.map((x) => [x.cell, x]));
  return taken.map((cell) => {
    const p = byCell.get(cell)!.p;
    const k = pool ? 0 : 0.24;
    // A scaffold faces the room; the rest turns any way.
    const yaw = p && piece === 'scaffold' ? Math.atan2(-p.dx, -p.dz) : cellHash(cell, 62) * Math.PI * 2;
    return { kind: piece, cell, x: (cell % cols) + 0.5 + (p?.dx ?? 0) * k, z: Math.floor(cell / cols) + 0.5 + (p?.dz ?? 0) * k, yaw, scale: (look.piece === 'puddle' ? 1.7 : 0.85) + cellHash(cell, 63) * 0.4 };
  });
}
