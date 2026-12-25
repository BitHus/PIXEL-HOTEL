// R22-PLACE (22 Dec) THE OPEN SEA round your land (plan: openSeaPlan.ts): one flat ring in the land's OWN water material (same colour,
// streaks and night as the coast, so the seam does not show) that fades into the sky through the fog, and the islets, ONE merged mesh per
// side (drawn only while that side is in view; no shadows). The islets share the land's ground shader (withCut), so summer meadow tones and
// the Midwinter snow lie on them too. At most 1 + 4 draw calls, in practice 1 to 3. Draws only.
import * as THREE from 'three';
import { REALM_GROUND_Y } from '@pixel-hotel/shared';
import { leafTexture } from '../nature/foliage.ts';
import { addWood, triGeometry, type TriMesh, type WoodKind } from '../outdoors/woodlandKit.ts';
import { type CutUniforms, withCut } from './realmChunks.ts';
import type { BoxNeeded } from './realmCull.ts';
import { type Islet, isletHeight, isletSpots, OPEN_SEA, openSeaQuads, seaHash, type SeaWindow } from './openSeaPlan.ts';
import { kindColors, mix, rgb } from './realmLooks.ts';
import type { Rgb } from './realmMesher.ts';
import { WATER_TOP } from './water3d.ts';

/** The height of the sea's surface. */
export const SEA_Y = REALM_GROUND_Y + WATER_TOP;
const FOAM: Rgb = mix(rgb('white'), rgb('sky'), 0.22);
const WET: Rgb = mix(rgb('tan'), rgb('walnut'), 0.35);

type Mesh = TriMesh;

function face(m: Mesh, c: readonly (readonly [number, number, number])[], n: readonly [number, number, number], k: Rgb, tone = 1): void {
  for (const i of [0, 1, 2, 0, 2, 3]) {
    m.pos.push(...c[i]!);
    m.nrm.push(...n);
    m.col.push(k[0] * tone, k[1] * tone, k[2] * tone);
  }
}

/** A sea rock: three or four round boulders leaning together, moss on their backs, in one ragged ring of foam. */
function boulders(m: Mesh, seed: number, i: Islet): void {
  const stone = kindColors('t:stone');
  const moss = mix(rgb('green'), rgb('forest'), 0.4);
  const rnd = (k: number): number => seaHash(seed, i.id, 500 + k);
  const n = 3 + Math.round(rnd(0));
  const cx = i.x + 0.5;
  const cz = i.z + 0.5;
  const turn = rnd(1) * Math.PI * 2;
  for (let b = 0; b < n; b++) {
    const a = turn + (b / (n - 1)) * Math.PI * 2;
    const off = b === 0 ? 0 : 0.85 + 0.25 * rnd(10 + b);
    const r = b === 0 ? 1.0 + 0.25 * rnd(2) : 0.45 + 0.3 * rnd(20 + b);
    const g = new THREE.IcosahedronGeometry(1, 1);
    const p = g.getAttribute('position');
    const at = (k: number): [number, number, number] => {
      // the same corner gets the same dent in every face that holds it, so the boulder stays closed
      const q = 0.9 + 0.2 * seaHash(Math.round(p.getX(k) * 50) + b * 7, Math.round(p.getY(k) * 50), Math.round(p.getZ(k) * 50) + i.id);
      return [p.getX(k) * q, p.getY(k) * q, p.getZ(k) * q];
    };
    for (let k = 0; k < p.count; k++) {
      const [x, y, z] = at(k);
      const l = Math.hypot(x, y, z);
      m.pos.push(cx + Math.cos(a) * off + x * r, SEA_Y + r * (b === 0 ? 0.35 : 0.1) + y * r * (b === 0 ? 1.25 : 0.95), cz + Math.sin(a) * off + z * r);
      m.nrm.push(x / l, y / l, z / l);
      const up = y / l;
      const c = up > 0.8 ? moss : mix(stone.side, stone.top, Math.max(0, Math.min(1, up * 0.8 + 0.4)));
      m.col.push(c[0], c[1], c[2]);
    }
    g.dispose();
  }
  const S = 14;
  const rim = (k: number, w: number): [number, number, number] => {
    const a = (k / S) * Math.PI * 2;
    const r = 1.55 + 0.22 * Math.sin(a * 3 + turn) + 0.12 * Math.sin(a * 5) + w;
    return [cx + Math.cos(a) * r, SEA_Y + 0.02, cz + Math.sin(a) * r];
  };
  for (let k = 0; k < S; k++) face(m, [rim(k, 0), rim(k + 1, 0), rim(k + 1, 0.17), rim(k, 0.17)].reverse(), [0, 1, 0], FOAM);
}

/** One islet: block columns (only the faces that show), a wet foot, a foam ring and its trees. */
function islet(m: Mesh, seed: number, i: Islet): void {
  if (i.kind === 'rock') {
    boulders(m, seed, i);
    return;
  }
  const R = i.r + 1;
  const h = (dx: number, dz: number): number => (Math.max(Math.abs(dx), Math.abs(dz)) > R ? -1 : isletHeight(seed, i, dx, dz));
  const grass = kindColors('grass');
  const sand = kindColors('t:sand');
  const Y = REALM_GROUND_Y;
  for (let dz = -R; dz <= R; dz++)
    for (let dx = -R; dx <= R; dx++) {
      const x = i.x + dx;
      const z = i.z + dz;
      const own = h(dx, dz);
      const tone = 0.95 + 0.1 * seaHash(seed, x, z);
      if (own < 0) {
        // Foam on the water where it meets the islet: a narrow strip along each touching side.
        for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          if (h(dx + ox, dz + oz) < 0) continue;
          const w = 0.16 + 0.1 * seaHash(seed, x + ox, z + oz);
          const x0 = ox > 0 ? x + 1 - w : x;
          const x1 = ox < 0 ? x + w : x + 1;
          const z0 = oz > 0 ? z + 1 - w : z;
          const z1 = oz < 0 ? z + w : z + 1;
          const y = SEA_Y + 0.02;
          face(m, [[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]], [0, 1, 0], FOAM);
        }
        continue;
      }
      const top = Y + 1 + own;
      const c = own === 0 ? sand : grass;
      face(m, [[x, top, z], [x, top, z + 1], [x + 1, top, z + 1], [x + 1, top, z]], [0, 1, 0], c.top, tone);
      for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nb = h(dx + ox, dz + oz);
        if (nb >= own) continue;
        const px = ox > 0 ? x + 1 : x;
        const pz = oz > 0 ? z + 1 : z;
        const lo = nb < 0 ? SEA_Y - 0.1 : Y + 1 + nb;
        const strip = (y0: number, y1: number, k: Rgb): void => {
          const q: [number, number, number][] =
            ox > 0 ? [[px, y0, z + 1], [px, y0, z], [px, y1, z], [px, y1, z + 1]]
            : ox < 0 ? [[px, y0, z], [px, y0, z + 1], [px, y1, z + 1], [px, y1, z]]
            : oz > 0 ? [[x, y0, pz], [x + 1, y0, pz], [x + 1, y1, pz], [x, y1, pz]]
            : [[x + 1, y0, pz], [x, y0, pz], [x, y1, pz], [x + 1, y1, pz]];
          face(m, q, [ox, 0, oz], k, tone);
        };
        if (own > 0) {
          strip(lo, top - 0.24, c.side);
          strip(top - 0.24, top, c.top);
        } else strip(lo, top, nb < 0 ? WET : c.side);
      }
    }
  if (i.kind === 'sand') return;
  // The wood on it: big trees on the higher ground, bushes and tall grass between them and down to the sand.
  const pool: readonly WoodKind[] = i.kind === 'pines' ? ['spruce', 'spruce', 'tall', 'spruce', 'birch'] : ['round', 'tall', 'birch', 'round', 'spruce'];
  const spots: { x: number; z: number; r: number }[] = [];
  const put = (kind: WoodKind, gap: number, k: number, minH: number): boolean => {
    const dx = (seaHash(seed, i.id, 100 + k) - 0.5) * 2 * i.r;
    const dz = (seaHash(seed, i.id, 200 + k) - 0.5) * 2 * i.r;
    const g = h(Math.floor(dx + 0.5), Math.floor(dz + 0.5));
    if (g < minH || spots.some((s) => Math.hypot(s.x - dx, s.z - dz) < (gap + s.r) / 2)) return false;
    spots.push({ x: dx, z: dz, r: gap });
    addWood(m, kind, k, i.x + dx + 0.5, Y + 1 + g, i.z + dz + 0.5, seaHash(seed, i.id, 400 + k) * 6.28, 0.85 + 0.35 * seaHash(seed, i.id, 300 + k), 0.94 + 0.12 * seaHash(seed, i.id, 350 + k));
    return true;
  };
  const trees = i.r <= 3 ? 2 : i.kind === 'pines' ? 10 : 7;
  let n = 0;
  for (let k = 0; k < 70 && n < trees; k++) if (put(pool[(i.id + n) % pool.length]!, 1.3, k, 1)) n++;
  n = 0;
  for (let k = 70; k < 90 && n < (i.r <= 3 ? 1 : 3); k++) if (put(k % 3 ? 'bush' : 'berry', 0.9, k, 1)) n++;
  n = 0;
  for (let k = 90; k < 99 && n < 4; k++) if (put('grass', 0.6, k, 1)) n++;
}

/** The merged islets of every side (null = none there). */
export function isletGeometries(w: SeaWindow): (THREE.BufferGeometry | null)[] {
  const spots = isletSpots(w);
  return [0, 1, 2, 3].map((side) => {
    const m: Mesh = { pos: [], nrm: [], col: [] };
    for (const i of spots) if (i.side === side) islet(m, w.seed, i);
    return m.pos.length === 0 ? null : triGeometry(m);
  });
}

export interface OpenSea3d {
  group: THREE.Group;
  cull(needs: BoxNeeded): void;
  dispose(): void;
}

/** `water` = the land's own water material (water3d.ts; its owner disposes it). */
export function createOpenSea3d(w: SeaWindow, water: THREE.Material, cut: CutUniforms): OpenSea3d {
  const group = new THREE.Group();
  group.name = 'openSea';
  const quads = openSeaQuads(w);
  const pos: number[] = [];
  const edges: number[] = [];
  const idx: number[] = [];
  const y = SEA_Y - OPEN_SEA.sink;
  for (const q of quads) {
    const b = pos.length / 3;
    pos.push(q.x0, y, q.z0, q.x0, y, q.z1, q.x1, y, q.z1, q.x1, y, q.z0);
    for (let i = 0; i < 4; i++) edges.push(...q.shore);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const n = pos.length / 3;
  const geo = new THREE.BufferGeometry();
  const fill = (name: string, size: number, v: (i: number) => number): void => void geo.setAttribute(name, new THREE.Float32BufferAttribute(Array.from({ length: n * size }, (_, i) => v(i)), size));
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aEdges', new THREE.Float32BufferAttribute(edges, 4));
  fill('normal', 3, (i) => (i % 3 === 1 ? 1 : 0));
  fill('aWave', 1, () => 0);
  fill('aShade', 1, () => 1);
  fill('aDeep', 4, () => 2); // 2 = the open sea: fully deep and solid (water3d.ts), there is no bed under it
  fill('aFlow', 2, () => 0);
  fill('aKind', 1, () => 0);
  fill('aLine', 1, () => 9);
  geo.setIndex(idx);
  const sea = new THREE.Mesh(geo, water);
  sea.name = 'openSeaWater';
  sea.renderOrder = 0.5;
  sea.frustumCulled = false;
  sea.matrixAutoUpdate = false;
  sea.raycast = () => {};
  group.add(sea);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: leafTexture(), roughness: 0.85, metalness: 0 });
  withCut(mat, cut);
  const isles: { mesh: THREE.Mesh; boxes: THREE.Box3[] }[] = [];
  const spots = isletSpots(w);
  isletGeometries(w).forEach((g, side) => {
    if (!g) return;
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = 'openSeaIslets';
    mesh.matrixAutoUpdate = false;
    mesh.raycast = () => {};
    group.add(mesh);
    // One box per islet: a side's own long box would count as in view from the middle of the land.
    const boxes = spots.filter((i) => i.side === side).map((i) => new THREE.Box3(new THREE.Vector3(i.x - i.r - 1, REALM_GROUND_Y, i.z - i.r - 1), new THREE.Vector3(i.x + i.r + 2, REALM_GROUND_Y + (i.r > 2 ? 7 : 3), i.z + i.r + 2)));
    isles.push({ mesh, boxes });
  });
  return {
    group,
    cull(needs) {
      for (const s of isles) s.mesh.visible = s.boxes.some((b) => needs(b, false));
    },
    dispose() {
      geo.dispose();
      for (const s of isles) s.mesh.geometry.dispose();
      mat.dispose();
      group.clear();
    },
  };
}
