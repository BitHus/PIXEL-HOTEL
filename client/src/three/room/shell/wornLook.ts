// THE RUN-DOWN TAVERN (SAVE 92, owner 30 Dec: his drawings groter-taverne-2 and groter-keuken-2): how each worn spot looks until it is mended
// (shared restore.ts). All of it goes into the walls' and the floor's own batches: no draw call, about 700 triangles in all, gone when mended.
import * as THREE from 'three';
import { BUILD_CELL, type RestoreId, type Room, wornJobs, wornSpot } from '@pixel-hotel/shared';
import { cyl } from '../../kit.ts';
import { web } from './cellarShell.ts';
import { slab, wallFrame } from './shellKit.ts';
import { BOARD, BOARD_LIT, IRON, STONE, STONE_DARK, STONE_LIT, tone } from './tones.ts';

const LINEN = tone('#b9ad98');
const LINEN_DARK = tone('#a2967f');
const HOLLOW = tone('#3a2c26');
const EARTH = tone('#54463d');
const CRACK = tone('#5d5049');

export interface WornParts {
  back: THREE.Group;
  left: THREE.Group;
  stat: THREE.Group;
}

export function buildWornSpots(room: Room, p: WornParts): void {
  for (const job of wornJobs(room)) {
    const at = wornSpot(room, job.id);
    if (!at) continue;
    const [x, z] = [at.x / BUILD_CELL, at.y / BUILD_CELL];
    const f = at.side === 'back' ? wallFrame(p.back, 0, -1, x, z) : at.side === 'left' ? wallFrame(p.left, -1, 0, x, z) : new THREE.Group();
    if (!at.side) {
      f.position.set(x, 0, z);
      p.stat.add(f);
    }
    LOOKS[job.id](f);
  }
}

/** A plank with a turn in its own plane. */
function plank(f: THREE.Object3D, w: number, h: number, d: number, c: THREE.Material, x: number, y: number, z: number, turn: number, axis: 'y' | 'z'): THREE.Mesh {
  const m = slab(f, w, h, d, c, x, y, z);
  m.rotation[axis] = turn;
  return m;
}

/** Plaster gone from a wall: a ragged hole, five courses of its fieldstone in it, cracks that run on into the plaster. */
function bareWall(f: THREE.Group, y0: number): void {
  const rows: readonly (readonly [number, number])[] = [[-0.3, 0.34], [-0.52, 0.42], [-0.6, 0.62], [-0.44, 0.66], [-0.2, 0.36]];
  const H = 0.17;
  rows.forEach(([a, b], r) => {
    slab(f, b - a + 0.07, H + 0.02, 0.012, CRACK, (a + b) / 2, y0 + r * H, 0.004).castShadow = false;
    const n = Math.max(2, Math.round((b - a) / 0.3));
    for (let i = 0; i < n; i++) {
      const w = (b - a) / n;
      const mat = [STONE, STONE_LIT, STONE_DARK][(i * 2 + r) % 3]!;
      slab(f, w - 0.03, H - 0.03, 0.03 + ((i + r) % 2) * 0.012, mat, a + w * (i + 0.5), y0 + r * H + 0.015, 0.012).castShadow = false;
    }
  });
  // Cracks: thin dark steps up and down from the hole's corners.
  for (const [x, y, len, turn] of [[-0.62, y0 + 0.62, 0.3, 2.5], [-0.82, y0 + 0.78, 0.22, 1.9], [0.7, y0 + 0.7, 0.3, 0.7], [0.86, y0 + 0.88, 0.2, 1.3], [0.42, y0 - 0.06, 0.26, -0.9]] as const)
    plank(f, len, 0.022, 0.012, CRACK, x, y, 0.006, turn, 'z').castShadow = false;
  // Crumbs of plaster on the floor under it.
  for (const [x, z, s] of [[-0.3, 0.26, 0.12], [0.12, 0.34, 0.09], [0.4, 0.24, 0.13]] as const) plank(f, s, s * 0.5, s * 0.8, LINEN, x, 0, z, x * 5, 'y').castShadow = false;
}

/** The old cloth over broken crates: one draped sheet, high in the middle, its hem in folds on the floor. */
function cloth(f: THREE.Group): void {
  const SEG = 24;
  // [half size, height, how round (0 = square), fold depth]
  const rings = [[0.2, 1.06, 0.2, 0], [0.46, 1.0, 0.15, 0.01], [0.58, 0.86, 0.2, 0.025], [0.66, 0.45, 0.3, 0.05], [0.76, 0.1, 0.4, 0.08], [0.88, 0.012, 0.5, 0.1]] as const;
  const pos: number[] = [0.05, 1.07, 0];
  for (const [half, y, round, fold] of rings)
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const square = 1 / Math.max(Math.abs(c), Math.abs(s));
      const r = half * (square * (1 - round) + round * 1.12) + fold * Math.sin(i * 2.6 + half * 3);
      // A second, lower crate under the west half: the sheet sags there.
      const sag = y > 0.3 ? 0.2 * Math.max(0, -c) * (half > 0.3 ? 1 : 0.4) : 0;
      pos.push(c * r, Math.max(0.012, y - sag), s * r);
    }
  const idx: number[] = [];
  for (let i = 0; i < SEG; i++) {
    const j = (i + 1) % SEG;
    idx.push(0, 1 + j, 1 + i);
    for (let k = 0; k < rings.length - 1; k++) {
      const [a, b] = [1 + k * SEG, 1 + (k + 1) * SEG];
      idx.push(a + i, a + j, b + i, a + j, b + j, b + i);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, LINEN);
  m.castShadow = m.receiveShadow = true;
  f.add(m);
  // The corner of a crate and a broken leg stick out from under it.
  plank(f, 0.5, 0.09, 0.05, BOARD, -0.35, 0, 0.93, 0.25, 'y');
  const leg = cyl(f, 0.035, 0.045, 0.6, BOARD_LIT, 0.72, 0.02, 0.82, 6);
  leg.rotation.set(Math.PI / 2, 0, 0.5);
  leg.position.y = 0.05;
}

const LOOKS: Record<RestoreId, (f: THREE.Group) => void> = {
  cobweb: (f) => {
    web(f, -0.48, 1);
    const more = new THREE.Group();
    more.scale.set(1.5, 1, 1);
    more.position.set(-0.24, 0, 0.02);
    f.add(more);
    web(more, -0.16, 1);
  },
  pile: cloth,
  floor: (f) => {
    // Two boards are gone from the floor; one lies loose beside the hole, one is laid askew over it.
    slab(f, 1.7, 0.006, 0.4, HOLLOW, 0, 0, 0).castShadow = false;
    for (const z of [-0.2, 0.2]) slab(f, 1.7, 0.012, 0.03, BOARD, 0, 0, z).castShadow = false;
    plank(f, 1.5, 0.035, 0.18, BOARD_LIT, 0.15, 0.012, 0.03, 0.2, 'y');
    plank(f, 1.2, 0.035, 0.18, BOARD, 0.5, 0.004, 0.72, -0.35, 'y');
    for (const [x, z] of [[-0.42, 0.13], [0.72, -0.1]] as const) cyl(f, 0.018, 0.018, 0.02, IRON, x, 0.045, z, 6).castShadow = false;
  },
  window: (f) => {
    // Three rough boards nailed over the window (its glass shows between them), one hangs from a single nail.
    for (const [y, turn, w, c] of [[0.98, 0.09, 1.02, BOARD], [1.27, -0.06, 1.08, BOARD_LIT], [1.56, 0.3, 0.98, BOARD]] as const) {
      const z = 0.17;
      plank(f, w, 0.17, 0.045, c, 0, y, z, turn, 'z');
      for (const s of [-1, 1]) {
        if (turn === 0.3 && s === 1) continue;
        const nail = cyl(f, 0.022, 0.022, 0.03, IRON, s * w * 0.42, y + 0.085 + Math.sin(turn) * s * w * 0.42, z + 0.03, 6);
        nail.rotation.x = Math.PI / 2;
      }
    }
  },
  wall: (f) => bareWall(f, 0.82),
  kitchen: (f) => bareWall(f, 0.8),
  cellar_floor: (f) => {
    // Flags sunk and broken over bare earth.
    slab(f, 1.9, 0.006, 1.5, EARTH, 0, 0, 0).castShadow = false;
    for (const [x, z, w, d, turn, tilt] of [[-0.55, -0.4, 0.6, 0.5, 0.15, 0.06], [0.3, -0.45, 0.7, 0.42, -0.2, -0.05], [-0.3, 0.32, 0.5, 0.55, 0.4, 0.08], [0.55, 0.3, 0.52, 0.5, -0.35, -0.07]] as const) {
      const m = slab(f, w, 0.05, d, (x > 0) === (z > 0) ? STONE : STONE_DARK, x, 0.015, z);
      m.rotation.set(tilt, turn, tilt);
    }
  },
};
