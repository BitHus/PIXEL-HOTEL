// CS1 THE CASTLE SQUARE ground (docs/PLAN-CASTLE-SQUARE.md 1.1, 3.2): warm cobbles with a flagstone path from the south arch to the well,
// the castle wall with merlons, its gate, two towers and the keep behind, low side walls, the south arch, the well with pigeons, the notice
// board, bunting along the wall and the grass ring round it all. Original code-built art (palette colours only). Everything static is BAKED
// into one vertex-coloured mesh + one glow mesh (squareBake.ts); the cobbles are one plane (the floor the taps hit). About 6 draw calls.
// The stalls, signs and sellers are stalls3d.ts (they come and go with the visit). No rules here.
import * as THREE from 'three';
import { BUILD_CELL, type PaletteName, type Room } from '@pixel-hotel/shared';
import { ball, box, cyl, hex, mat, U } from '../kit.ts';
import { forest, hash2, islandAround, ringSpots, tuftMesh } from '../outdoors/outdoorKit.ts';
import type { World } from '../world.ts';
import { bake, bakedGlow, bakedSolid, freeTemplate } from './squareBake.ts';

/** The wall's height and the merlons on top (world units). */
const WALL_H = 3.0;
const ARCH_COLS = [10, 11];

/** Cobbles: rounded stones in cool greys with a few warm ones, dark mortar, light from the top-left (16 texels per cell). */
function cobbleTexture(cols: number, rows: number, path: (c: number, r: number) => boolean): THREE.CanvasTexture {
  const px = 16;
  const canvas = document.createElement('canvas');
  canvas.width = cols * px;
  canvas.height = rows * px;
  const g = canvas.getContext('2d')!;
  g.fillStyle = hex('slate');
  g.fillRect(0, 0, canvas.width, canvas.height);
  // Calm stones: mostly two close greys, now and then a warm one (a busy checker read as noise on a phone).
  const cool = [hex('steel'), hex('silver'), hex('steel'), hex('steel')] as const;
  const warm = [hex('skin'), hex('cream'), hex('tan')] as const;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = c * px;
      const y0 = r * px;
      if (path(c, r)) {
        // Flagstones: two big warm slabs a cell, offset each row.
        const off = r % 2 ? 4 : 0;
        for (const [sx, sw] of [[0, 8], [8, 8]] as const) {
          const x = x0 + ((sx + off) % 16);
          const tone = warm[Math.floor(hash2(c * 2 + sx, r, 31) * 2)]!; // skin or cream: warm, not orange
          g.fillStyle = tone;
          g.fillRect(x + 1, y0 + 1, Math.min(sw - 1, x0 + 16 - x - 1), 14);
          g.fillStyle = 'rgba(255,240,210,0.22)';
          g.fillRect(x + 1, y0 + 1, Math.min(sw - 1, x0 + 16 - x - 1), 1);
          g.fillStyle = 'rgba(40,20,20,0.25)';
          g.fillRect(x + 1, y0 + 14, Math.min(sw - 1, x0 + 16 - x - 1), 1);
        }
        continue;
      }
      // Four stones a cell, jittered sizes.
      for (let i = 0; i < 4; i++) {
        const sx = x0 + (i % 2) * 8 + (r % 2 ? 2 : 0) * (i % 2 ? -1 : 1);
        const sy = y0 + Math.floor(i / 2) * 8;
        const k = hash2(c * 4 + i, r, 11);
        const tone = k > 0.95 ? warm[Math.floor(hash2(c, r * 4 + i, 12) * 3)]! : cool[Math.floor(k * 4) % 4]!;
        const w = 6 + Math.floor(hash2(c, r + i, 13) * 2);
        const h = 6 + Math.floor(hash2(c + i, r, 14) * 2);
        g.fillStyle = tone;
        g.fillRect(sx + 1, sy + 1, w - 1, h - 1);
        g.fillRect(sx + 2, sy, w - 3, 1);
        g.fillRect(sx, sy + 2, 1, h - 3);
        g.fillStyle = 'rgba(255,250,235,0.16)';
        g.fillRect(sx + 2, sy + 1, w - 4, 1);
        g.fillStyle = 'rgba(24,20,37,0.18)';
        g.fillRect(sx + 2, sy + h - 1, w - 3, 1);
      }
    }
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** A course of wall stones along x from x0 to x1 at height y (two tones, staggered). */
function stoneCourse(p: THREE.Object3D, x0: number, x1: number, y: number, h: number, z: number, d: number, row: number, tones: readonly PaletteName[]): void {
  const len = 1.1;
  let x = x0 - (row % 2 ? len / 2 : 0);
  let i = 0;
  while (x < x1) {
    const a = Math.max(x, x0);
    const b = Math.min(x + len, x1);
    if (b - a > 0.05) box(p, b - a - 0.04, h - 0.04, d, tones[Math.floor(hash2(i, row, 5) * tones.length)]!, (a + b) / 2, y, z, 0);
    x += len;
    i++;
  }
}

/** A round tower with a cone roof and a little flag. */
function tower(p: THREE.Object3D, x: number, z: number, r: number, h: number, roof: PaletteName): void {
  cyl(p, r, r * 1.06, h, 'steel', x, 0, z, 12);
  for (let k = 0; k < 4; k++) cyl(p, r + 0.02, r + 0.02, 0.06, 'slate', x, 0.7 + k * (h / 4.2), z, 12);
  cyl(p, r + 0.14, r + 0.1, 0.3, 'slate', x, h, z, 12);
  cyl(p, 0, r + 0.22, r * 2.1, roof, x, h + 0.3, z, 10);
  box(p, 0.05, 0.7, 0.05, 'walnut', x, h + 0.3 + r * 2.1, z, 0);
  box(p, 0.42, 0.24, 0.03, 'gold', x + 0.23, h + 0.65 + r * 2.1, z, 0);
  // Arrow slits facing the square.
  box(p, 0.1, 0.42, 0.06, 'outline', x, h * 0.55, z + r - 0.01, 0);
}

/** A hanging banner on the wall face: cloth, a gold band and a small emblem. */
function banner(p: THREE.Object3D, x: number, cloth: PaletteName): void {
  box(p, 0.08, 0.08, 0.3, 'walnut', x, WALL_H - 0.25, 0.1, 0);
  box(p, 0.7, 1.35, 0.04, cloth, x, WALL_H - 1.6, 0.04, 0);
  box(p, 0.72, 0.1, 0.05, 'gold', x, WALL_H - 0.45, 0.05, 0);
  box(p, 0.24, 0.24, 0.05, 'gold', x, WALL_H - 1.05, 0.05, 0);
  // Swallow-tail end: two small tips.
  box(p, 0.3, 0.2, 0.04, cloth, x - 0.2, WALL_H - 1.8, 0.04, 0);
  box(p, 0.3, 0.2, 0.04, cloth, x + 0.2, WALL_H - 1.8, 0.04, 0);
}

/** The well in the middle: stone ring, water, two posts, a little tiled roof, the crank and a bucket; pigeons on the rim. */
function well(p: THREE.Object3D, x: number, z: number): void {
  cyl(p, 0.86, 0.92, 0.66, 'steel', x, 0, z, 14);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    box(p, 0.34, 0.16, 0.2, k % 2 ? 'slate' : 'silver', x + Math.cos(a) * 0.9, 0.18 + (k % 3) * 0.12, z + Math.sin(a) * 0.9, 0);
  }
  cyl(p, 0.95, 0.95, 0.12, 'silver', x, 0.66, z, 14);
  cyl(p, 0.7, 0.7, 0.02, 'navy', x, 0.6, z, 14);
  for (const sx of [-0.78, 0.78]) box(p, 0.14, 1.55, 0.14, 'walnut', x + sx, 0.7, z, 0.02);
  box(p, 1.7, 0.09, 0.09, 'oak', x, 1.82, z, 0);
  cyl(p, 0.025, 0.025, 0.5, 'outline', x, 1.32, z, 4);
  cyl(p, 0.14, 0.12, 0.2, 'oak', x, 1.12, z, 8);
  box(p, 0.03, 0.22, 0.03, 'walnut', x + 0.9, 1.7, z, 0);
  // Gable roof: two tilted slabs + a ridge.
  for (const s of [-1, 1]) {
    const slab = box(p, 2.0, 0.08, 0.86, s < 0 ? 'crimson' : 'red', 0, 0, 0, 0);
    slab.position.set(x, 2.13, z + s * 0.34);
    slab.rotation.x = s * 0.62;
  }
  box(p, 2.04, 0.1, 0.1, 'walnut', x, 2.36, z, 0);
  // Pigeons on the rim: body, head, beak.
  for (const [a, k] of [[0.5, 0], [2.6, 1], [4.1, 2]] as const) {
    const px = x + Math.cos(a) * 0.9;
    const pz = z + Math.sin(a) * 0.9;
    ball(p, 0.09, k === 1 ? 'silver' : 'steel', px, 0.86, pz, 0);
    ball(p, 0.055, 'slate', px + 0.07, 0.95, pz + 0.02, 0);
    box(p, 0.03, 0.02, 0.03, 'orange', px + 0.12, 0.94, pz + 0.02, 0);
  }
}

/** The notice board (CS2 fills it): two posts, a board with papers, a little roof. */
function noticeBoard(p: THREE.Object3D, x: number, z: number): void {
  for (const sx of [-0.85, 0.85]) box(p, 0.12, 1.9, 0.12, 'walnut', x + sx, 0, z, 0.02);
  box(p, 1.65, 1.05, 0.08, 'oak', x, 0.75, z + 0.02, 0.02);
  box(p, 1.75, 0.08, 0.12, 'walnut', x, 1.8, z, 0);
  box(p, 1.95, 0.08, 0.5, 'crimson', x, 1.92, z + 0.05, 0);
  const papers: [number, number, number, number, PaletteName][] = [[-0.5, 1.2, 0.4, 0.42, 'cream'], [0.02, 1.32, 0.36, 0.34, 'butter'], [0.5, 1.15, 0.38, 0.46, 'cream'], [-0.2, 0.86, 0.46, 0.28, 'sand'], [0.38, 0.84, 0.3, 0.26, 'white']];
  for (const [dx, y, w, h, c] of papers) {
    box(p, w, h, 0.02, c, x + dx, y, z + 0.07, 0);
    box(p, 0.05, 0.05, 0.02, 'red', x + dx, y + h - 0.08, z + 0.085, 0);
  }
}

export function buildSquareWorld(room: Room): World {
  const group = new THREE.Group();
  const cols = Math.round(room.w / BUILD_CELL);
  const rows = Math.round(room.h / BUILD_CELL);
  const w = room.w / U;
  const h = room.h / U;
  const midX = w / 2;
  const path = (c: number, r: number): boolean => (ARCH_COLS.includes(c) && r >= 7) || (c >= 9 && c <= 12 && r >= 4 && r <= 7);

  // The cobbles: one plane, the floor the taps hit.
  const groundMat = new THREE.MeshStandardMaterial({ map: cobbleTexture(cols, rows, path), roughness: 0.95 });
  groundMat.userData.ownTexture = true; // roomView frees it with the world
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), groundMat);
  ground.position.set(w / 2, 0, h / 2);
  ground.receiveShadow = true;
  group.add(ground);

  // Everything static goes into one template, then is baked.
  const t = new THREE.Group();
  // Kerb round the cobbles.
  box(t, w + 0.3, 0.08, 0.15, 'slate', midX, 0, h + 0.07, 0);
  // The castle wall: stone courses, a walkway lip, merlons.
  const stoneTones: PaletteName[] = ['steel', 'slate', 'steel', 'silver'];
  const courses = 6;
  for (let i = 0; i < courses; i++) stoneCourse(t, -3, w + 3, (i * WALL_H) / courses, WALL_H / courses, -0.5, 0.9, i, stoneTones);
  box(t, w + 6.2, 0.16, 1.1, 'slate', midX, WALL_H, -0.52, 0);
  for (let x = -2.75; x < w + 3; x += 1.0) box(t, 0.55, 0.5, 0.8, hash2(Math.round(x * 4), 1, 3) > 0.5 ? 'steel' : 'silver', x, WALL_H + 0.16, -0.5, 0);
  // The gate (the Grand Hotel door in CS2): a dark arch with oak doors and iron bands.
  box(t, 2.7, 2.55, 0.06, 'outline', midX, 0, -0.03, 0);
  for (let k = 0; k < 5; k++) box(t, 0.44, 2.3, 0.07, k % 2 ? 'walnut' : 'oak', midX - 0.98 + k * 0.49, 0, 0.0, 0);
  for (const y of [0.5, 1.7]) box(t, 2.5, 0.09, 0.09, 'night', midX, y, 0.03, 0);
  box(t, 0.1, 0.1, 0.1, 'gold', midX - 0.2, 1.1, 0.06, 0);
  box(t, 0.1, 0.1, 0.1, 'gold', midX + 0.2, 1.1, 0.06, 0);
  for (let k = 0; k < 7; k++) {
    const a = Math.PI * (k / 6);
    box(t, 0.5, 0.32, 0.12, k % 2 ? 'silver' : 'steel', midX + Math.cos(a) * 1.45, 2.3 + Math.sin(a) * 0.55, 0.0, 0);
  }
  // Gate lanterns (glow).
  for (const sx of [-1.75, 1.75]) {
    box(t, 0.08, 0.3, 0.3, 'outline', midX + sx, 1.9, 0.12, 0);
    box(t, 0.24, 0.32, 0.24, mat('gold', 1.6), midX + sx, 1.62, 0.3, 0);
    box(t, 0.3, 0.06, 0.3, 'outline', midX + sx, 1.94, 0.3, 0);
  }
  for (const [x, c] of [[3.0, 'crimson'], [8.4, 'forest'], [13.6, 'forest'], [19.0, 'crimson']] as const) banner(t, x, c);
  // Bunting along the wall: small cloth flags on a sagging line.
  const flagTones: PaletteName[] = ['red', 'gold', 'sky', 'lime', 'orchid'];
  for (let i = 0; i < 44; i++) {
    const x = 0.25 + i * 0.5;
    const sag = Math.sin(((x % 5.5) / 5.5) * Math.PI) * 0.35;
    box(t, 0.2, 0.22, 0.02, flagTones[i % flagTones.length]!, x, WALL_H - 0.55 - sag, 0.16, 0);
  }
  // Towers at the ends and the keep behind.
  tower(t, -1.6, -0.6, 1.3, 4.6, 'plum');
  tower(t, w + 1.6, -0.6, 1.3, 4.6, 'plum');
  box(t, 9, 6.2, 4, 'slate', midX, 0, -4.6, 0);
  for (let i = 0; i < 9; i++) box(t, 0.6, 0.5, 0.6, 'steel', midX - 4.2 + i * 1.05, 6.2, -2.75, 0);
  tower(t, midX - 4.6, -4.2, 1.0, 7.2, 'crimson');
  tower(t, midX + 4.6, -4.2, 1.0, 7.2, 'crimson');
  for (const sx of [-2.4, 0, 2.4]) box(t, 0.36, 0.7, 0.06, mat('orange', 1.2), midX + sx, 4.1, -2.58, 0);
  // Side walls: low, with a stone coping and a planter every few cells.
  for (const sx of [-0.35, w + 0.35]) {
    box(t, 0.7, 1.1, h + 0.7, 'slate', sx, 0, h / 2 + 0.35, 0);
    box(t, 0.84, 0.12, h + 0.8, 'silver', sx, 1.1, h / 2 + 0.35, 0);
    for (let r = 2; r < h; r += 4) {
      box(t, 0.6, 0.3, 0.6, 'walnut', sx, 1.22, r, 0);
      ball(t, 0.32, 'green', sx, 1.62, r, 0);
      ball(t, 0.08, 'red', sx + 0.15, 1.82, r + 0.1, 0);
      ball(t, 0.08, 'butter', sx - 0.12, 1.78, r - 0.08, 0);
    }
  }
  // South parapet with the arch (the way back to the Travel map).
  const archL = ARCH_COLS[0]!;
  const archR = ARCH_COLS[ARCH_COLS.length - 1]! + 1;
  box(t, archL + 0.7, 0.55, 0.5, 'slate', (archL - 0.7) / 2, 0, h + 0.4, 0);
  box(t, w - archR + 0.7, 0.55, 0.5, 'slate', (w + archR + 0.7) / 2, 0, h + 0.4, 0);
  for (const x of [archL - 0.25, archR + 0.25]) {
    box(t, 0.5, 2.2, 0.6, 'steel', x, 0, h + 0.4, 0);
    box(t, 0.62, 0.14, 0.72, 'silver', x, 2.2, h + 0.4, 0);
  }
  for (let k = 0; k < 5; k++) {
    const a = Math.PI * (k / 4);
    box(t, 0.5, 0.3, 0.5, k % 2 ? 'silver' : 'steel', midX + Math.cos(a) * 1.2, 2.25 + Math.sin(a) * 0.4, h + 0.4, 0);
  }
  // Odds and ends against the walls: barrels, crates, sacks.
  for (const [x, z, kind] of [[4.4, 0.45, 0], [12.9, 0.4, 1], [17.4, 0.45, 0], [21.5, 5.6, 1], [0.5, 12.4, 0], [21.4, 12.5, 2]] as const) {
    if (kind === 0) {
      cyl(t, 0.28, 0.25, 0.62, 'oak', x, 0, z, 10);
      cyl(t, 0.3, 0.3, 0.05, 'outline', x, 0.15, z, 10);
      cyl(t, 0.3, 0.3, 0.05, 'outline', x, 0.45, z, 10);
    } else if (kind === 1) {
      box(t, 0.56, 0.5, 0.5, 'oak', x, 0, z, 0.02);
      box(t, 0.58, 0.06, 0.52, 'walnut', x, 0.24, z, 0);
    } else {
      ball(t, 0.3, 'sand', x, 0.25, z, 1);
      ball(t, 0.24, 'tan', x - 0.3, 0.2, z + 0.1, 1);
    }
  }
  well(t, 11, 6);
  noticeBoard(t, 11, 1.7);

  const baked = bake(t);
  freeTemplate(t);
  const solid = new THREE.Mesh(baked.solid ?? new THREE.BufferGeometry(), bakedSolid);
  solid.castShadow = true;
  solid.receiveShadow = true;
  group.add(solid);
  if (baked.glow) group.add(new THREE.Mesh(baked.glow, bakedGlow));

  // The grass ring round the square, trees off the back corners and in the south fields, tufts.
  const radius = islandAround(group, w, h, -0.01, 6);
  // Trees only beside and behind (never south: the camera looks from there and a crown would hide the arch).
  const outside = ringSpots(w, h, radius, 60, 77, (x, z) => z > 2 && !(Math.abs(x - midX) < 2 && z > h));
  group.add(forest(outside.filter((s) => s.k > 0.62 && s.z < h - 1).map((s) => ({ x: s.x, z: s.z, s: 0.75 + s.k * 0.5 })), 9));
  group.add(tuftMesh(outside.filter((s) => s.k <= 0.62)));
  // A dirt road out of the arch.
  const road = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.02, radius - h / 2), mat('tan'));
  road.position.set(midX, 0.0, h + (radius - h / 2) / 2);
  road.receiveShadow = true;
  group.add(road);

  return {
    group,
    floor: [ground],
    windowGlass: new THREE.MeshStandardMaterial(),
    cutaway() {},
    animate() {},
  };
}
