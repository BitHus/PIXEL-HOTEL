// L2c: the carnival grounds' budget (task: at most 25k triangles and 30 draw calls in this count, the squareTris.test.ts way).
// Counts the geometry the grounds build (the field, the baked tents / fence / gate / lanterns, the word boards, the island ring, trees,
// tufts) plus the booths' tap boxes, with the gate shut and open. Headless: no WebGL.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { carnivalRoom, carnivalScene } from '@pixel-hotel/shared';
import { buildBoothHits } from './carnivalHits3d.ts';
import { buildCarnivalWorld, setCarnivalLook } from './carnivalWorld3d.ts';
import { surroundings } from './carnivalLand3d.ts';
import { bake, bakeHide } from '../square/squareBake.ts';
import { PAT } from '../nature/paint3d.ts';

const TRIS_MAX = 25_000;
const CALLS_MAX = 30;

const drawn = (o: THREE.Object3D): o is THREE.Mesh => (o as THREE.Mesh).isMesh && ((o as THREE.Mesh).material as THREE.Material).visible !== false;

function trisOf(m: THREE.Mesh): number {
  const g = m.geometry as THREE.BufferGeometry;
  const per = g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0);
  return (per / 3) * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1);
}

function count(root: THREE.Object3D): { tris: number; calls: number } {
  let tris = 0;
  let calls = 0;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) tris += trisOf(o as THREE.Mesh);
    if (drawn(o) || (o as THREE.Points).isPoints) calls++;
  });
  return { tris: Math.round(tris), calls };
}

// A no-op canvas: textures are drawn at build time, only their existence matters here.
const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => {}), set: () => true });
(globalThis as { document?: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

describe('carnival grounds triangle and draw-call budget', () => {
  for (const open of [false, true]) {
    it(`gate ${open ? 'open' : 'shut'}: under ${TRIS_MAX} triangles and ${CALLS_MAX} draw calls`, () => {
      setCarnivalLook({ open, sign: open ? 'Open' : 'Opens at 18:00' });
      const parent = new THREE.Group();
      parent.add(buildCarnivalWorld(carnivalRoom()).group);
      parent.add(buildBoothHits(carnivalScene(open)).group);
      const n = count(parent);
      console.log(`carnival grounds (${open ? 'open' : 'shut'}): ${n.tris} triangles, ${n.calls} draw calls`);
      expect(n.tris).toBeLessThanOrEqual(TRIS_MAX);
      expect(n.tris).toBeGreaterThan(3000); // a real fair, not an empty field
      expect(n.calls).toBeLessThanOrEqual(CALLS_MAX);
    });
  }
  it('everything static is ONE baked solid and ONE glow mesh', () => {
    setCarnivalLook({ open: true, sign: 'Open' });
    const g = buildCarnivalWorld(carnivalRoom()).group;
    expect(g.children.filter((c) => c.name === 'carnival-solid')).toHaveLength(1);
    expect(g.children.filter((c) => c.name === 'carnival-glow')).toHaveLength(1);
  });
});

describe('the town behind the gate', () => {
  it('every roof tile has its colour, also for a house on half a cell (they came out white)', () => {
    const g = new THREE.Group();
    surroundings(g, false, { snow: false, leaf: (n) => n });
    const s = bake(bakeHide(g, 'down')).solid!;
    const [c, pat] = [s.getAttribute('color'), s.getAttribute('pat')];
    let [tiles, white] = [0, 0];
    for (let i = 0; i < pat.count; i++) if (Math.round(pat.getX(i)) === PAT.tiles) {
      tiles++;
      if (c.getX(i) > 0.95 && c.getY(i) > 0.95) white++;
    }
    expect(tiles).toBeGreaterThan(100);
    expect(white).toBe(0);
  });
});
