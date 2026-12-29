// THE FROZEN CANAL (28 Dec audit: "it reads as a grey stone floor, no ice, no depth"). In a snowy festival the canal is one flat mesh with a painted
// picture: pale blue-green ice that darkens to the middle, white frost and snow creeping in from the quays, long branching cracks with a lit and a shaded
// lip, bubbles, wind-blown snow and skate lines; a hole cut for fishing (townIce's HOLE) and a little rowing boat caught in the ice (iceBoat). The mesh stands in
// for the open water's one (townWater3d.ts), so the draw calls stay as they are in summer. Original art, looks only: the canal cells block as ever.
import * as THREE from 'three';
import { canalCells } from '@pixel-hotel/shared';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { blob, type G } from '../nature/groundPaint.ts';
import { painted } from '../nature/paint3d.ts';
import { pillow } from './snowCap3d.ts';
import { cone, poly, shell, tint, tube, type Tone } from './townPieces3d.ts';

const PX = 40;
/** The hole in the ice (cells) and where the boat lies (its middle, its turn). */
export const HOLE = { x: 6.05, z: 25.3, r: 0.4 } as const;
export const BOAT = { x: 5.95, z: 18.9, yaw: 0.36 } as const;

/** A crack that wanders from (x, y) the way `a`, with side arms: a dark line under a white one. */
function crack(g: G, x: number, y: number, a: number, len: number, w: number, seed: number): void {
  const pts: [number, number][] = [[x, y]];
  const n = Math.max(3, Math.round(len / 0.34));
  let [px, py, dir] = [x, y, a];
  for (let i = 0; i < n; i++) {
    dir += (hash2(i, seed, 3) - 0.5) * 0.9;
    px += Math.cos(dir) * 0.34;
    py += Math.sin(dir) * 0.34;
    pts.push([px, py]);
    if (w > 1.4 && hash2(i, seed, 5) > 0.62) crack(g, px, py, dir + (hash2(i, seed, 6) > 0.5 ? 0.9 : -0.9), len * 0.32, w * 0.55, seed * 7 + i);
  }
  for (const [dx, dy, c, k] of [[1.6, 1.8, 'rgba(40,84,116,0.7)', 1.5], [0, 0, 'rgba(236,248,255,0.95)', 1]] as const) {
    g.strokeStyle = c;
    g.lineWidth = w * k;
    g.beginPath();
    pts.forEach(([u, v], i) => (i ? g.lineTo(u * PX + dx, v * PX + dy) : g.moveTo(u * PX + dx, v * PX + dy)));
    g.stroke();
  }
}

function paintIce(g: G, x0: number, z0: number, w: number, h: number): void {
  g.fillStyle = '#a3c6d3';
  g.fillRect(0, 0, w * PX, h * PX);
  g.save();
  g.translate(-x0 * PX, -z0 * PX);
  const cells = [...canalCells()].map((k) => k.split(',').map(Number) as [number, number]);
  const wet = (c: number, r: number): boolean => canalCells().has(`${c},${r}`) || r < 0 || r >= z0 + h;
  // The deep: darker where the water is widest, a second darker heart.
  for (const [i, [c, r]] of cells.entries()) {
    const open = [-1, 1].map((d) => (wet(c + d, r) ? 1 : 0));
    const cx = c + 0.5 + (open[1]! - open[0]!) * 0.42;
    blob(g, cx * PX, (r + 0.5) * PX, 0.8 * PX, 0.8 * PX, i, 'rgba(98,150,176,0.5)');
    if (hash2(c, r, 41) > 0.45) blob(g, (cx + (hash2(r, c, 42) - 0.5) * 0.5) * PX, (r + 0.4) * PX, 0.5 * PX, 0.62 * PX, i + 9, 'rgba(66,118,150,0.45)');
    if (hash2(c, r, 43) > 0.6) blob(g, (c + hash2(c, r, 44)) * PX, (r + hash2(r, c, 45)) * PX, 0.42 * PX, 0.26 * PX, i + 3, 'rgba(196,226,232,0.6)');
  }
  // Bubbles caught under the ice.
  for (let i = 0; i < cells.length; i++) {
    const [c, r] = cells[i]!;
    if (hash2(i, 7, 51) < 0.55) continue;
    for (let k = 0; k < 4; k++) {
      g.fillStyle = 'rgba(214,240,250,0.65)';
      g.beginPath();
      g.arc((c + 0.2 + hash2(i, k, 52) * 0.6) * PX, (r + 0.2 + hash2(k, i, 53) * 0.6) * PX, 1.2 + hash2(i, k, 54) * 1.8, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Long soft shine, laid slantwise.
  g.strokeStyle = 'rgba(206,238,250,0.34)';
  for (const [i, [c, r]] of cells.entries()) if (hash2(c, r, 61) > 0.62) {
    g.lineWidth = 3 + hash2(i, 2, 62) * 5;
    g.beginPath();
    g.moveTo((c + 0.1) * PX, (r + 0.85) * PX);
    g.lineTo((c + 0.75) * PX, (r + 0.1) * PX);
    g.stroke();
  }
  g.lineCap = 'round';
  g.lineJoin = 'round';
  cells.forEach(([c, r], i) => { if (r % 3 === 1 && (c + r) % 2 === 0) crack(g, c + 0.3 + hash2(c, r, 71) * 0.4, r + 0.5, hash2(r, c, 72) * Math.PI * 2, 2.6, 2.2, i + 5); });
  // Skate lines: two easy bows down the middle.
  g.strokeStyle = 'rgba(232,246,252,0.7)';
  g.lineWidth = 1.2;
  for (const s of [0, 0.16]) {
    g.beginPath();
    for (let z = 27; z < 34; z += 0.2) { const u = 5.95 + s + Math.sin(z * 1.25) * 0.5; if (z === 27) g.moveTo(u * PX, z * PX); else g.lineTo(u * PX, z * PX); }
    g.stroke();
  }
  // Frost, then snow, creeping in from the quays; a few low drifts out on the ice.
  for (const [fill, reach, size] of [['rgba(212,230,236,0.8)', 0.1, 0.3], ['#e9f0f7', -0.04, 0.23]] as const)
    for (const [i, [c, r]] of cells.entries())
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (wet(c + dc, r + dr)) continue;
        for (let k = 0; k < 3; k++) {
          const u = (k + 0.5) / 3;
          const [x, z] = [dc ? c + (dc > 0 ? 1 - reach : reach) : c + u, dr ? r + (dr > 0 ? 1 - reach : reach) : r + u];
          const q = size * (0.75 + hash2(i * 3 + k, dc * 2 + dr, 81) * 0.7);
          blob(g, x * PX, z * PX, (dc ? q : q * 1.2) * PX, (dr ? q : q * 1.2) * PX, i + k, fill);
        }
      }
  for (const [i, [c, r]] of cells.entries()) if (hash2(c, r, 91) > 0.8) {
    const [x, z] = [(c + 0.5) * PX, (r + 0.5) * PX];
    blob(g, x + 2, z + 3, 0.5 * PX, 0.2 * PX, i, 'rgba(70,118,146,0.4)');
    blob(g, x, z, 0.48 * PX, 0.18 * PX, i, '#e4edf5');
  }
  // The hole: a thick pale lip, black-blue water with one glint.
  const [hx, hz, hr] = [HOLE.x * PX, HOLE.z * PX, HOLE.r * PX];
  blob(g, hx, hz, hr * 1.5, hr * 1.5, 3, '#dcebf4');
  blob(g, hx, hz + 1, hr * 1.2, hr * 1.2, 4, '#8dbccb');
  blob(g, hx, hz + 2, hr * 1.02, hr * 1.0, 4, '#12294a');
  blob(g, hx - 3, hz + 6, hr * 0.42, hr * 0.12, 5, 'rgba(150,205,228,0.75)');
  // The melt line round the boat.
  g.save();
  g.translate(BOAT.x * PX, BOAT.z * PX);
  g.rotate(-BOAT.yaw);
  blob(g, 0, 0, 0.62 * PX, 1.12 * PX, 8, '#d3e6f1');
  blob(g, 0, 0, 0.5 * PX, 0.98 * PX, 8, '#4a7c98');
  g.restore();
  g.restore();
}

/** The ice as one flat mesh over the canal's cells, at height `y`. */
export function createTownIce(y: number): THREE.Mesh | null {
  const cells = [...canalCells()].map((k) => k.split(',').map(Number) as [number, number]);
  if (cells.length === 0) return null;
  const x0 = Math.min(...cells.map((c) => c[0]));
  const z0 = Math.min(...cells.map((c) => c[1]));
  const w = Math.max(...cells.map((c) => c[0])) + 1 - x0;
  const h = Math.max(...cells.map((c) => c[1])) + 1 - z0;
  const canvas = document.createElement('canvas');
  canvas.width = w * PX;
  canvas.height = h * PX;
  paintIce(canvas.getContext('2d')!, x0, z0, w, h);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  const [pos, uv]: [number[], number[]] = [[], []];
  // One quad for every run of cells in a row.
  const rows = new Map<number, number[]>();
  for (const [c, r] of cells) rows.set(r, [...(rows.get(r) ?? []), c]);
  for (const [r, cs] of rows) {
    const [a, b] = [Math.min(...cs), Math.max(...cs) + 1];
    for (const [x, z] of [[a, r], [a, r + 1], [b, r + 1], [a, r], [b, r + 1], [b, r]] as const) {
      pos.push(x, y, z);
      uv.push((x - x0) / w, 1 - (z - z0) / h);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.32 });
  mat.userData.ownTexture = true; // roomView frees it with the world
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'town-ice';
  mesh.receiveShadow = true;
  return mesh;
}

type V3 = [number, number, number];
/** What the frost caught (template pieces, baked with the town): a rowing boat stuck aslant with snow in its bow, and the fisher's stool and ice blocks
 * beside the hole. y = the ice. */
export function iceThings(p: THREE.Object3D, y: number): void {
  const b = new THREE.Group();
  b.position.set(BOAT.x, y - 0.06, BOAT.z);
  b.rotation.set(0.05, BOAT.yaw, 0.12);
  p.add(b);
  // Stations from bow to stern: z, half width at the rim, half width at the ice, rim height.
  const st: [number, number, number, number][] = [[-1.0, 0.03, 0.02, 0.5], [-0.55, 0.36, 0.22, 0.4], [0.15, 0.46, 0.32, 0.36], [0.85, 0.36, 0.24, 0.42]];
  const paint: Tone = tint('red', 'walnut', 0.2);
  const rim: Tone = tint('sand', 'oak', 0.3);
  const inside: Tone = tint('walnut', 'oak', 0.35);
  for (let i = 0; i + 1 < st.length; i++) {
    const [[z0, r0, f0, h0], [z1, r1, f1, h1]] = [st[i]!, st[i + 1]!];
    for (const s of [-1, 1]) {
      const [a, c, d, e]: V3[] = [[s * r0, h0, z0], [s * r1, h1, z1], [s * f1, 0, z1], [s * f0, 0, z0]] as [V3, V3, V3, V3];
      painted(poly(b, paint, [a!, c!, d!, e!], [s, 0.2, 0]), 'planks');
      painted(poly(b, inside, [a!, c!, d!, e!], [-s, 0.2, 0]), 'planks');
      poly(b, rim, [[s * (r0 + 0.04), h0 + 0.02, z0], [s * (r1 + 0.04), h1 + 0.02, z1], [s * Math.max(0, r1 - 0.05), h1 + 0.02, z1], [s * Math.max(0, r0 - 0.05), h0 + 0.02, z0]], [0, 1, 0]);
      poly(b, rim, [[s * (r0 + 0.04), h0 + 0.02, z0], [s * (r1 + 0.04), h1 + 0.02, z1], [s * (r1 + 0.03), h1 - 0.07, z1], [s * (r0 + 0.03), h0 - 0.07, z0]], [s, 0, 0]);
    }
    poly(b, inside, [[-f0, 0.08, z0], [f0, 0.08, z0], [f1, 0.08, z1], [-f1, 0.08, z1]], [0, 1, 0]);
  }
  const [zs, rs, fs, hs] = st[3]!;
  for (const s of [-1, 1]) painted(poly(b, s > 0 ? paint : inside, [[-rs, hs, zs], [rs, hs, zs], [fs, 0, zs], [-fs, 0, zs]], [0, 0, s]), 'planks');
  painted(shell(b, 0.8, 0.05, 0.22, rim, 0, 0.24, 0.42), 'planks');
  pillow(b, 0.5, 0.62, 0.2, 0, 0.16, -0.5, 1, 6);
  const oar = tube(b, 0.025, 0.025, 1.5, rim, 0, 0, 0, 4);
  oar.position.set(0.2, 0.44, 0.35);
  oar.rotation.set(Math.PI / 2 - 0.08, 0, 0.5);
  // The fisher's corner: sawn blocks, a stool with a red cushion, a rod in a forked stick.
  const [x, z] = [HOLE.x, HOLE.z];
  const ice = tint('sky', 'white', 0.72);
  for (const [dx, dz, s, yaw] of [[0.62, -0.42, 0.26, 0.4], [0.7, -0.12, 0.2, 1.1], [0.64, -0.36, 0.17, 0.9]] as const) {
    const m = shell(p, s, s * 0.8, s, ice, 0, 0, 0);
    m.position.set(x + dx, y + (s === 0.17 ? 0.26 : s * 0.4), z + dz);
    m.rotation.y = yaw;
  }
  shell(p, 0.3, 0.05, 0.26, 'crimson', x - 0.5, y + 0.24, z - 0.42);
  shell(p, 0.2, 0.24, 0.18, 'walnut', x - 0.5, y, z - 0.42);
  const rod = cone(p, 0.03, 0.95, 'oak', 0, 0, 0, 4);
  rod.position.set(x - 0.24, y + 0.34, z - 0.2);
  rod.rotation.set(0.75, 0, -0.75);
}
