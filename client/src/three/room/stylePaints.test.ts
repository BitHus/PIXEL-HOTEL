import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { STYLE_TYPES } from '@pixel-hotel/shared';
import { FINE_FLOORS, FINE_WALLS, FLOOR_PAINTS, WALL_PAINTS, WALL_PX, WIDE_FLOORS, WIDE_WALLS } from './stylePaints.ts';
import { lookFor } from './styleLooks.ts';
import { dressWall } from './shell/styleDress.ts';

type Paint = (typeof FLOOR_PAINTS)[string];
function pixels(paint: Paint, n: number): Uint8ClampedArray {
  let out = new Uint8ClampedArray();
  const g = { createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: (i: ImageData) => (out = i.data) };
  paint(g as unknown as CanvasRenderingContext2D, () => 0.5, [], n);
  return out;
}
/** How much two neighbouring lines of pixels differ (column a and b, or row). */
const step = (d: Uint8ClampedArray, n: number, a: number, b: number, rows: boolean): number => {
  let sum = 0;
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) sum += Math.abs(d[(rows ? a * n + i : i * n + a) * 4 + c]! - d[(rows ? b * n + i : i * n + b) * 4 + c]!);
  return sum / n;
};

describe('the floors and walls a player picks', () => {
  const picked = STYLE_TYPES.filter((s) => s.appeal > 0);
  // Their new looks wait for the owner's pick (29 Dec): until then they keep the old one.
  const waiting = ['garden_pavers', 'copper_panels'];
  it('every one has its own painter: no two share a pattern', () => {
    for (const kind of ['floor', 'wall'] as const) {
      const looks = picked.filter((s) => s.kind === kind).map((s) => [s.id, lookFor(kind, s.id).pattern] as const);
      const pats = looks.map(([, p]) => p);
      expect(new Set(pats).size).toBe(pats.length);
      for (const [id, p] of looks) expect(p in (kind === 'floor' ? FLOOR_PAINTS : WALL_PAINTS), id).toBe(!waiting.includes(id));
    }
  });
  it('they repeat without a seam (a floor both ways, a wall along its length)', () => {
    for (const [set, size, ways] of [[FLOOR_PAINTS, 256, [false, true]], [WALL_PAINTS, 4 * WALL_PX, [false]]] as const) for (const [id, paint] of Object.entries(set)) {
      const n = WIDE_FLOORS.includes(id) || FINE_FLOORS.includes(id) ? 512 : WIDE_WALLS.includes(id) || FINE_WALLS.includes(id) ? size * 2 : size;
      const d = pixels(paint, n);
      for (const rows of ways) {
        const inside = Array.from({ length: n - 1 }, (_, i) => step(d, n, i, i + 1, rows));
        expect(step(d, n, n - 1, 0, rows), `${id} ${rows ? 'rows' : 'columns'}`).toBeLessThanOrEqual(Math.max(...inside) * 1.05);
      }
    }
  });
});

describe('the real parts on a picked wall', () => {
  it('stay flat where pictures hang, never cross a window and leave a doorway free', () => {
    for (const dress of Object.keys(WALL_PAINTS)) for (let i = 0; i < 12; i++) for (const win of [false, true]) {
      const g = new THREE.Group();
      dressWall(g, dress, i, false, win, i % 3 === 0);
      g.updateMatrixWorld(true);
      let tris = 0;
      for (const m of g.children as THREE.Mesh[]) {
        const b = new THREE.Box3().setFromObject(m, true);
        tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position!.count) / 3;
        expect(b.max.z, `${dress} depth`).toBeLessThanOrEqual(b.max.y > 1.05 ? 0.06 : 0.07);
        if (win && b.max.y > 1.1 && b.min.y < 1.85) expect(b.max.x < -0.42 || b.min.x > 0.42, `${dress} ${i} over a window`).toBe(true);
      }
      expect(tris, dress).toBeLessThanOrEqual(90);
      const door = new THREE.Group();
      dressWall(door, dress, i, true, win, false);
      expect(door.children).toHaveLength(0);
    }
  });
});
