// THE SHAPE OF A CRYPT FLOOR (26 Dec, owner: every run must feel different, the maps too). Pure; the rng is passed in.
// Set pieces are drawn by hand (shared/data/dungeonPieces.json), then shuffled: mirrored, turned, put somewhere on the floor and joined to the
// hand-made rooms of rooms.ts by the same straight corridors as always. layout.ts does everything after that (nooks, chests, foes, props,
// pacing), so every rule of a floor holds for every shape. A zone of a piece counts as one room.

import { FLOOR_SHAPES, type FloorShape } from '../config.ts';
import pieceData from '../../data/dungeonPieces.json';
import type { Rng } from '../types.ts';
import { floorRng } from './layoutCommon.ts';
import type { BlockRect } from './run.ts';

export interface SetPiece {
  id: string;
  shape: FloorShape;
  themes: string[];
  rows: string[];
}
export const SET_PIECES: readonly SetPiece[] = pieceData.pieces as SetPiece[];

const SHAPE_SALT = 0x5a17e;

/** The shapes of this run in order, one per floor: a shuffle by the seed, so floors 1, 2 and 3 always differ. */
export function floorShapeOf(seed: number, floor: number): FloorShape {
  const rng = floorRng((seed ^ SHAPE_SALT) >>> 0, 0);
  const list = [...FLOOR_SHAPES];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list[(Math.max(1, Math.floor(floor)) - 1) % list.length]!;
}

/** The same picture turned and mirrored: turn 0 to 7 (bit 0 = mirror, bit 1 = upside down, bit 2 = on its side). */
export function turnRows(rows: readonly string[], turn: number): string[] {
  let g = rows.map((r) => [...r]);
  if (turn & 1) g = g.map((r) => [...r].reverse());
  if (turn & 2) g = [...g].reverse();
  if (turn & 4) g = g[0]!.map((_, c) => g.map((r) => r[c]!));
  return g.map((r) => r.join(''));
}

export interface PieceZone {
  rect: BlockRect;
  mask: boolean[];
}
export interface PieceParts {
  w: number;
  h: number;
  zones: PieceZone[];
  /** The gap, and the bridges over it with the zones each one joins (and where it touches them). */
  pits: { c: number; r: number }[];
  bridges: { a: number; b: number; cells: { c: number; r: number }[]; doors: { zone: number; c: number; r: number }[] }[];
  /** Zones that lie open to each other. */
  seams: { a: number; b: number }[];
}

/** Reads a picture: zones in letter order, gaps, bridges, and which zones touch. */
export function readPiece(rows: readonly string[]): PieceParts {
  const h = rows.length;
  const w = rows[0]!.length;
  const at = (c: number, r: number): string => rows[r]?.[c] ?? '#';
  const letters = [...new Set(rows.join('').replace(/[^A-Z]/g, ''))].sort();
  const zones = letters.map((l): PieceZone => {
    let x = w, y = h, x2 = 0, y2 = 0;
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (at(c, r) === l) (x = Math.min(x, c)), (y = Math.min(y, r)), (x2 = Math.max(x2, c)), (y2 = Math.max(y2, r));
    const rect = { x, y, w: x2 - x + 1, h: y2 - y + 1 };
    const mask: boolean[] = [];
    for (let r = y; r <= y2; r++) for (let c = x; c <= x2; c++) mask.push(at(c, r) === l);
    return { rect, mask };
  });
  const pits: PieceParts['pits'] = [];
  const bridges: PieceParts['bridges'] = [];
  const seams: PieceParts['seams'] = [];
  const done = new Set<string>();
  const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const ch = at(c, r);
      if (ch === '~') pits.push({ c, r });
      const a = letters.indexOf(ch);
      if (a >= 0) {
        for (const [dc, dr] of SIDES) {
          const b = letters.indexOf(at(c + dc, r + dr));
          if (b > a && !seams.some((s) => s.a === a && s.b === b)) seams.push({ a, b });
        }
      }
      if (ch !== '=' || done.has(`${c},${r}`)) continue;
      const cells = [{ c, r }];
      const doors: { zone: number; c: number; r: number }[] = [];
      done.add(`${c},${r}`);
      for (let k = 0; k < cells.length; k++) {
        for (const [dc, dr] of SIDES) {
          const p = { c: cells[k]!.c + dc, r: cells[k]!.r + dr };
          const zone = letters.indexOf(at(p.c, p.r));
          if (zone >= 0) doors.push({ zone, ...p });
          else if (at(p.c, p.r) === '=' && !done.has(`${p.c},${p.r}`)) {
            done.add(`${p.c},${p.r}`);
            cells.push(p);
          }
        }
      }
      const ends = [...new Set(doors.map((d) => d.zone))].sort((x, y) => x - y);
      bridges.push({ a: ends[0]!, b: ends[1]!, cells, doors });
    }
  }
  return { w, h, zones, pits, bridges, seams };
}

/** One set piece of this shape, turned at random (null = the shape has none: small chambers). */
export function pickPiece(rng: Rng, shape: FloorShape): { piece: SetPiece; parts: PieceParts } | null {
  const fit = SET_PIECES.filter((p) => p.shape === shape);
  if (fit.length === 0) return null;
  const piece = fit[Math.floor(rng() * fit.length)]!;
  return { piece, parts: readPiece(turnRows(piece.rows, Math.floor(rng() * 8))) };
}
