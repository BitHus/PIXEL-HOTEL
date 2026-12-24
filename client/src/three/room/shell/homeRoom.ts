// YOUR OWN ROOM (24 Dec, 'Modellen opnieuw' round 24 dec, item 2: "a big bare floor, plain walls"): the shell of the player's hotel room.
// Painted panelling between oak stiles under a thick rail, deep windows with a flower sill, a calm oak parquet with a border and a frame let
// into it, a woven mat before a real door. Look only: no cell, no light, no save. The wall style and floor style a player picks still show:
// the style fills the wall over the rail, and the inlay stays off every painted cell. The Grand Hotel's shared rooms keep their own look.
import * as THREE from 'three';
import { BUILD_CELL, doorX, doorY, floorStyleAt, isPublicRoomId, rectInsideFloor, type Room } from '@pixel-hotel/shared';
import { box } from '../../kit.ts';
import { BEAM, BOARD, BOARD_LIT, RAIL, tone } from './tones.ts';

/** Milk paint, a dusty blue-green: cool beside the wood, quiet behind furniture. */
const PAINT = tone('#4f6f78');
const PAINT_LIT = tone('#66878d');
const LEAF = tone('#4f7d3d');
const CLAY = tone('#b5694a');
const BLOOM = tone('#d9697f');
const MAT_BLUE = tone('#46699c');
const MAT_CREAM = tone('#ebe8e0');
const INLAY_DARK = tone('#6a452d');
const INLAY_PALE = tone('#c39a62');

/** world.ts WALL_H. */
const WALL_H = 2.3;

export const isHomeRoom = (room: Room): boolean => room.kind === 'hotel' && !isPublicRoomId(room.id);

/** One wall piece; local +z points into the room. Never deeper than the old piece (0.3 at the sill). */
export function homeWallPiece(g: THREE.Group, i: number, hasWindow: boolean, glass: THREE.Material, upper: THREE.Material, doorway: boolean): void {
  const flat = (w: number, h: number, d: number, c: THREE.Material, x: number, y: number, z: number): void => void (box(g, w, h, d, c, x, y, z, 0).castShadow = false);
  box(g, 1.02, 0.75, 0.18, PAINT, 0, 0, -0.1, 0);
  box(g, 1.02, WALL_H - 0.75, 0.18, upper, 0, 0.75, -0.1, 0);
  box(g, 1.04, 0.18, 0.29, BEAM, 0, WALL_H - 0.16, -0.08, 0);
  if (doorway) return;
  flat(1.02, 0.13, 0.23, BOARD, 0, 0, -0.09);
  flat(0.74, 0.42, 0.03, PAINT_LIT, 0, 0.22, 0);
  // The stile stands on the joint of two pieces; every third one is a post up to the plate.
  if (i % 3 === 0) {
    box(g, 0.2, WALL_H, 0.26, BEAM, -0.5, 0, -0.08, 0);
    flat(0.27, 0.2, 0.3, BOARD, -0.5, 0, -0.07);
    flat(0.27, 0.12, 0.31, BOARD_LIT, -0.5, WALL_H - 0.32, -0.07);
  } else flat(0.11, 0.62, 0.05, BOARD, -0.5, 0.13, 0);
  flat(1.04, 0.1, 0.27, RAIL, 0, 0.74, -0.08);
  if (!hasWindow) return;
  // The window: a deep oak frame with a crown board, four panes and a sill; every second sill holds a flower trough.
  box(g, 0.76, 0.76, 0.26, BOARD, 0, 1.06, -0.08, 0);
  box(g, 0.58, 0.6, 0.29, glass, 0, 1.14, -0.08, 0);
  flat(0.06, 0.62, 0.32, BOARD, 0, 1.13, -0.08);
  flat(0.6, 0.05, 0.315, BOARD, 0, 1.43, -0.08);
  box(g, 0.92, 0.1, 0.32, BOARD_LIT, 0, 1.8, -0.07, 0);
  box(g, 0.94, 0.08, 0.4, BOARD_LIT, 0, 1, -0.03, 0);
  if (Math.floor(i / 4) % 2) return;
  box(g, 0.5, 0.12, 0.13, CLAY, 0, 1.08, 0.08, 0);
  for (const [x, h] of [[-0.18, 0.1], [-0.06, 0.15], [0.07, 0.11], [0.18, 0.14]] as const) {
    flat(0.12, h, 0.1, LEAF, x, 1.2, 0.08);
    flat(0.07, 0.06, 0.07, BLOOM, x + 0.02, 1.2 + h - 0.01, 0.09);
  }
}

type Band = readonly [from: number, to: number, wood: THREE.Material];
const BORDER: readonly Band[] = [[0.34, 0.4, INLAY_PALE], [0.4, 0.62, INLAY_DARK], [0.62, 0.68, INLAY_PALE]];
const FRAME: readonly Band[] = [[0.1, 0.16, INLAY_DARK], [0.16, 0.22, INLAY_PALE], [0.22, 0.28, INLAY_DARK]];

/** The flush marquetry (one flat layer under rugs and mats) and the mat before the door. */
export function buildHomeFloor(room: Room, stat: THREE.Group): void {
  const [cols, rows] = [Math.ceil(room.w / BUILD_CELL), Math.ceil(room.h / BUILD_CELL)];
  const onFloor = (c: number, r: number): boolean => rectInsideFloor(room, { x: c * BUILD_CELL, y: r * BUILD_CELL, w: BUILD_CELL, h: BUILD_CELL });
  const bare = (c: number, r: number): boolean => room.floorCells?.[`${c},${r}`] === undefined && floorStyleAt(room, c, r) === 'bare';
  const tris = new Map<THREE.Material, number[]>();
  /** Bands along the inside of the edge of `on`, mitred where it turns. */
  const edge = (on: (c: number, r: number) => boolean, bands: readonly Band[]): void => {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (!on(c, r) || !bare(c, r)) continue;
      for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
        if (on(c + dx, r + dz)) continue;
        // u runs along the edge with the floor to its right, v goes in.
        const [ux, uz] = [-dz, dx];
        const [ox, oz] = [c + 0.5 + (dx - ux) / 2, r + 0.5 + (dz - uz) / 2];
        const start = !on(c - ux, r - uz);
        const end = !on(c + ux, r + uz);
        for (const [a, b, wood] of bands) {
          const at = (u: number, v: number): [number, number, number] => [ox + ux * u - dx * v, 0.006, oz + uz * u - dz * v];
          const [p, q, s, t] = [at(start ? a : 0, a), at(end ? 1 - a : 1, a), at(end ? 1 - b : 1, b), at(start ? b : 0, b)];
          const list = tris.get(wood) ?? [];
          tris.set(wood, list);
          list.push(...p, ...s, ...q, ...p, ...t, ...s);
        }
      }
    }
  };
  edge(onFloor, BORDER);
  // A frame round the middle breaks a big floor in two; a small room does without.
  if (cols >= 10 && rows >= 8) edge((c, r) => onFloor(c, r) && c >= 3 && c < cols - 3 && r >= 3 && r < rows - 3, FRAME);
  for (const [wood, list] of tris) {
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((list.length / 3) * 2), 2));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, wood);
    m.receiveShadow = true;
    stat.add(m);
  }
  // The mat: woven blue with a cream line and a fringe at both ends.
  const [x, z] = [doorX(room) / BUILD_CELL, doorY(room) / BUILD_CELL - 0.55];
  const lay = (w: number, d: number, y: number, c: THREE.Material, px = x): void => void (box(stat, w, y, d, c, px, 0, z, 0).castShadow = false);
  lay(1.7, 0.86, 0.02, MAT_BLUE);
  lay(1.5, 0.68, 0.024, MAT_CREAM);
  lay(1.4, 0.58, 0.028, MAT_BLUE);
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) box(stat, 0.09, 0.012, 0.06, MAT_CREAM, x + s * 0.89, 0, z - 0.35 + k * 0.14, 0).castShadow = false;
}
