// CS1 THE CASTLE SQUARE ground (docs/PLAN-CASTLE-SQUARE.md 1.1, 3.2): warm cobbles with a flagstone path from the south arch to the well,
// the castle wall with merlons, its gate, two towers and the keep behind, low side walls, the south arch, the well with pigeons, the notice
// board, bunting along the wall and the grass ring round it all. Original code-built art (palette colours only). Everything static is BAKED
// into one vertex-coloured mesh + one glow mesh (squareBake.ts); the cobbles are one plane (the floor the taps hit). About 6 draw calls.
// The stalls, signs and sellers are stalls3d.ts (they come and go with the visit). No rules here.
// CS2 + SH14 (hub dressing): flagstone LANES (the arch to the well, the well to the Grand Hotel door, along both rows of stall fronts) on the
// cobbles, low picket-fenced flower beds and iron lamp posts (blocking local pieces of stalls.json, so walkers go round them), and the gate is
// now the GRAND HOTEL's front door (half-open oak leaves, warm light inside, a canopy and one small sign texture). All baked: about 1 call more.
// TOWN MAP slice 1 (docs/PLAN-TOWN-MAP.md): the square is now a walled TOWN of 48 x 36 cells: flagstone cross streets, a ring road and a
// fountain plaza (shared townMap.ts townPaved), the fountain with an original statue, house facades with timber frames and red tile roofs
// (blocking data pieces, never entered; your tavern's lit facade is the one way in), the south wall with battlements, side exits with arrow
// posts (roads for later). Still ONE baked solid + ONE glow mesh: long wall stones, 8-sided round parts, no textures (squareTris.test.ts).
import * as THREE from 'three';
import {
  BUILD_CELL, buildingCols, buildingRows, fountainRect, onPlaza, SQUARE_ARCH_COL, SQUARE_BOARD_CELL, squareScene, TOWN, townPaved, type PaletteName, type Room,
} from '@pixel-hotel/shared';
import { ball, box, cyl, hex, mat, U } from '../kit.ts';
import { forest, hash2, islandAround, ringSpots, tuftMesh } from '../outdoors/outdoorKit.ts';
import type { World } from '../world.ts';
import { bake, bakedGlow, bakedSolid, freeTemplate } from './squareBake.ts';
import { dressSquare, squareFestival } from './squareFestival3d.ts';

/** The wall's height and the merlons on top (world units). */
const WALL_H = 3.0;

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

/** A round tower with a cone roof and a little flag. */
function tower(p: THREE.Object3D, x: number, z: number, r: number, h: number, roof: PaletteName): void {
  cyl(p, r, r * 1.06, h, 'steel', x, 0, z, 12);
  for (let k = 0; k < 2; k++) cyl(p, r + 0.02, r + 0.02, 0.06, 'slate', x, 0.7 + k * (h / 2.4), z, 12);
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

/** TOWN MAP slice 1: the FOUNTAIN in the plaza middle (4 x 4 cells centred on x, z): an eight-sided stone basin, water, a stepped plinth and
 * an original statue (a brewer in a long coat raising a mug). Low poly on purpose (8-sided, boxes). */
function fountain(p: THREE.Object3D, x: number, z: number): void {
  cyl(p, 1.85, 1.95, 0.5, 'steel', x, 0, z, 8);
  cyl(p, 1.95, 1.95, 0.1, 'silver', x, 0.5, z, 8);
  cyl(p, 1.68, 1.68, 0.02, 'sky', x, 0.46, z, 8);
  cyl(p, 0.62, 0.72, 0.5, 'slate', x, 0.46, z, 8);
  cyl(p, 0.5, 0.5, 0.16, 'silver', x, 0.96, z, 8);
  // The statue: boots, coat, belt, head, the raised arm and the mug (all stone grey; a gold rim on the mug).
  for (const sx of [-0.13, 0.13]) box(p, 0.16, 0.3, 0.2, 'slate', x + sx, 1.12, z, 0);
  box(p, 0.5, 0.62, 0.32, 'steel', x, 1.42, z, 0);
  box(p, 0.52, 0.07, 0.34, 'slate', x, 1.7, z, 0);
  box(p, 0.36, 0.3, 0.26, 'steel', x, 2.04, z, 0);
  box(p, 0.27, 0.27, 0.27, 'silver', x, 2.34, z, 0);
  box(p, 0.12, 0.5, 0.12, 'steel', x + 0.28, 2.15, z, 0);
  box(p, 0.18, 0.2, 0.16, 'silver', x + 0.3, 2.66, z, 0);
  box(p, 0.2, 0.04, 0.18, 'gold', x + 0.3, 2.86, z, 0);
  box(p, 0.12, 0.32, 0.12, 'steel', x - 0.3, 1.78, z, 0);
  // Four water spouts at the plinth (light blue), falling into the basin.
  for (const [dx, dz] of [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]] as const) box(p, 0.08, 0.36, 0.08, 'sky', x + dx, 0.48, z + dz, 0);
}

/** TOWN MAP slice 1: one HOUSE FACADE (never entered): plaster walls, a timber frame on the front, a red tile gable roof with a ridge and a
 * chimney, a door and two windows. cw x cd cells from the top-left (c, r). The tavern gets warm lit windows, a half-open door and a sign. */
function houseFacade(p: THREE.Object3D, c: number, r: number, cw: number, cd: number, roof: PaletteName, tavern: boolean): void {
  const x = c + cw / 2;
  const w = cw - 0.15;
  const d = cd - 0.4;
  const z = r + 0.15 + d / 2;
  const front = z + d / 2;
  const wallH = tavern ? 2.9 : 2.5;
  box(p, w - 0.06, wallH, d - 0.06, tavern ? 'sand' : 'cream', x, 0, z, 0);
  // Timber frame on the front: a sill beam, a mid beam, corner and middle posts.
  box(p, w, 0.12, 0.06, 'walnut', x, 1.3, front, 0);
  box(p, w, 0.12, 0.06, 'walnut', x, wallH - 0.12, front, 0);
  for (const sx of [-w / 2 + 0.06, w / 2 - 0.06, 0]) box(p, 0.12, wallH - 0.3, 0.06, 'walnut', x + sx, 0.3, front, 0);
  // Gable roof: two tilted slabs over the depth, a ridge, a chimney.
  const half = d / 2 + 0.3;
  const tilt = 0.6;
  for (const s of [-1, 1]) {
    const slab = box(p, w + 0.4, 0.12, half / Math.cos(tilt), roof, 0, 0, 0, 0);
    slab.position.set(x, wallH + Math.tan(tilt) * half * 0.5, z + s * half * 0.5);
    slab.rotation.x = s * tilt;
  }
  box(p, w + 0.44, 0.14, 0.18, 'walnut', x, wallH + Math.tan(tilt) * half - 0.06, z, 0);
  if ((c + r) % 2 === 0 || tavern) box(p, 0.4, 0.8, 0.4, 'slate', x + w / 2 - 0.7, wallH + 0.3, z - 0.3, 0);
  // Door (left of the middle post) and windows.
  const glass: PaletteName | THREE.Material = tavern ? mat('orange', 1.2) : 'navy';
  if (tavern) {
    box(p, 1.5, 1.6, 0.05, mat('orange', 1.1), x, 0.3, front + 0.01, 0);
    box(p, 0.6, 1.6, 0.06, 'oak', x - 0.75, 0.3, front + 0.25, 0).rotation.y = 0.9;
    box(p, 0.08, 0.6, 0.08, 'night', x + 1.1, 2.0, front + 0.3, 0);
    box(p, 0.7, 0.5, 0.06, 'walnut', x + 1.1, 1.5, front + 0.42, 0);
    box(p, 0.22, 0.26, 0.07, 'gold', x + 1.1, 1.62, front + 0.43, 0);
    for (const sx of [-w / 2 + 0.7, w / 2 - 0.7]) box(p, 0.7, 0.6, 0.05, glass, x + sx, 0.75, front + 0.01, 0);
  } else {
    box(p, 0.6, 1.0, 0.05, 'oak', x - w / 4, 0.3, front + 0.01, 0);
    box(p, 0.55, 0.45, 0.05, glass, x + w / 4, 0.65, front + 0.01, 0);
  }
  for (const sx of [-w / 4, w / 4]) box(p, 0.55, 0.45, 0.05, glass, x + sx, 1.6, front + 0.01, 0);
}

/** A course of long stones (cheap: one box per 2.2 units) along x at height y. */
function longCourse(p: THREE.Object3D, x0: number, x1: number, y: number, h: number, z: number, d: number, row: number): void {
  const tones: PaletteName[] = ['steel', 'slate', 'steel', 'silver'];
  const len = 2.2;
  let x = x0 - (row % 2 ? len / 2 : 0);
  let i = 0;
  while (x < x1) {
    const a = Math.max(x, x0);
    const b = Math.min(x + len, x1);
    if (b - a > 0.05) box(p, b - a - 0.05, h - 0.05, d, tones[Math.floor(hash2(i, row, 5) * tones.length)]!, (a + b) / 2, y, z, 0);
    x += len;
    i++;
  }
}

/** TOWN MAP slice 1: the SOUTH WALL with battlements (merlons every 1.5) from x0 to x1 along z, behind the last row. */
function southWall(p: THREE.Object3D, x0: number, x1: number, z: number): void {
  if (x1 - x0 < 0.2) return;
  box(p, x1 - x0, 1.6, 0.7, 'slate', (x0 + x1) / 2, 0, z, 0);
  box(p, x1 - x0 + 0.1, 0.12, 0.84, 'silver', (x0 + x1) / 2, 1.6, z, 0);
  for (let x = x0 + 0.35; x < x1 - 0.2; x += 1.5) box(p, 0.5, 0.45, 0.6, hash2(Math.round(x * 4), 2, 3) > 0.5 ? 'steel' : 'silver', x, 1.72, z, 0);
}

/** A side-exit post with an arrow board (TOWN MAP: the west and east roads, for later). */
function exitPost(p: THREE.Object3D, x: number, z: number, dir: 1 | -1): void {
  box(p, 0.12, 1.7, 0.12, 'walnut', x, 0, z, 0);
  box(p, 0.9, 0.3, 0.06, 'oak', x + dir * 0.3, 1.25, z, 0);
  box(p, 0.24, 0.24, 0.07, 'gold', x + dir * 0.7, 1.25, z, 0);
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

/** An iron lamp post: a stone foot, a thin post, a lantern head with a glowing glass (baked into the glow mesh). Low-poly on purpose. */
function lampPost(p: THREE.Object3D, x: number, z: number, banner = false): void {
  box(p, 0.34, 0.16, 0.34, 'slate', x, 0, z, 0);
  // TOWN MAP slice 1: the ring-road posts carry a small banner on an arm (crimson cloth, gold band).
  if (banner) {
    box(p, 0.5, 0.05, 0.05, 'night', x + 0.25, 1.85, z, 0);
    box(p, 0.4, 0.7, 0.03, 'crimson', x + 0.35, 1.1, z, 0);
    box(p, 0.42, 0.08, 0.04, 'gold', x + 0.35, 1.7, z, 0);
  }
  box(p, 0.09, 2.0, 0.09, 'night', x, 0.16, z, 0);
  box(p, 0.3, 0.05, 0.3, 'night', x, 2.1, z, 0);
  box(p, 0.22, 0.26, 0.22, mat('gold', 1.6), x, 2.15, z, 0);
  box(p, 0.34, 0.06, 0.34, 'night', x, 2.41, z, 0);
  box(p, 0.08, 0.1, 0.08, 'night', x, 2.47, z, 0);
}

/** A raised flower bed (w x d cells, centred on x, z): a soil box, a low picket fence round it, flowers in rows (plain boxes: 24 tris a flower,
 * the square's triangle budget). */
function flowerBed(p: THREE.Object3D, x: number, z: number, cw: number, cd: number, seed: number): void {
  const w = cw - 0.2;
  const d = cd - 0.2;
  box(p, w, 0.14, d, 'walnut', x, 0, z, 0);
  box(p, w - 0.12, 0.04, d - 0.12, 'oak', x, 0.14, z, 0);
  // Low fence: rails on all four sides, pickets every 0.3.
  for (const sz of [-1, 1]) box(p, w + 0.1, 0.05, 0.04, 'cream', x, 0.3, z + sz * (d / 2 + 0.05), 0);
  for (const sx of [-1, 1]) box(p, 0.04, 0.05, d + 0.1, 'cream', x + sx * (w / 2 + 0.05), 0.3, z, 0);
  const picket = (px: number, pz: number): void => void box(p, 0.06, 0.42, 0.04, 'cream', px, 0, pz, 0);
  const step = 0.9; // TOWN MAP slice 1: half the pickets (the bigger town's triangle budget)
  for (let i = 0; i <= Math.round(w / step); i++) {
    const px = x - w / 2 + (i * w) / Math.round(w / step);
    picket(px, z - d / 2 - 0.05);
    picket(px, z + d / 2 + 0.05);
  }
  for (let i = 1; i < Math.round(d / step); i++) {
    const pz = z - d / 2 + (i * d) / Math.round(d / step);
    picket(x - w / 2 - 0.05, pz);
    picket(x + w / 2 + 0.05, pz);
  }
  // Flowers: a stem tuft and a bloom, in the warm square colours.
  const blooms: PaletteName[] = ['red', 'butter', 'orchid', 'white', 'orange', 'sky'];
  const nx = Math.max(2, Math.round(w / 1.0));
  const nz = Math.max(1, Math.round(d / 0.6));
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++) {
      const fx = x - w / 2 + ((i + 0.5) * w) / nx + (hash2(i, k, seed) - 0.5) * 0.12;
      const fz = z - d / 2 + ((k + 0.5) * d) / nz + (hash2(k, i, seed + 1) - 0.5) * 0.12;
      box(p, 0.22, 0.16, 0.22, (i + k) % 3 ? 'green' : 'forest', fx, 0.16, fz, 0);
      box(p, 0.15, 0.12, 0.15, blooms[Math.floor(hash2(i, k, seed + 2) * blooms.length)]!, fx, 0.36, fz, 0);
    }
}

/** The Grand Hotel's sign: warm wood, gold letters, the page font. */
function hotelSign(): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 48;
  const g = c.getContext('2d')!;
  g.fillStyle = hex('walnut');
  g.fillRect(0, 0, 256, 48);
  g.fillStyle = hex('crimson');
  g.fillRect(4, 4, 248, 40);
  g.fillStyle = 'rgba(255,240,200,0.18)';
  g.fillRect(4, 4, 248, 3);
  const font = (typeof getComputedStyle === 'function' ? getComputedStyle(document.body).getPropertyValue('--font').trim() : '') || 'monospace';
  g.font = `bold 24px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = hex('outline');
  g.fillText('Grand Hotel', 129, 27);
  g.fillStyle = hex('butter');
  g.fillText('Grand Hotel', 128, 25);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
  m.userData.ownTexture = true;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.41), m);
  mesh.rotation.x = -0.12;
  return mesh;
}

export function buildSquareWorld(room: Room): World {
  const group = new THREE.Group();
  const cols = Math.round(room.w / BUILD_CELL);
  const rows = Math.round(room.h / BUILD_CELL);
  const w = room.w / U;
  const h = room.h / U;
  const midX = w / 2;
  const scene = squareScene();

  // The cobbles: one plane, the floor the taps hit. TOWN MAP slice 1: flagstones on the streets, the ring road and the fountain plaza.
  const groundMat = new THREE.MeshStandardMaterial({ map: cobbleTexture(cols, rows, townPaved), roughness: 0.95 });
  groundMat.userData.ownTexture = true; // roomView frees it with the world
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), groundMat);
  ground.position.set(w / 2, 0, h / 2);
  ground.receiveShadow = true;
  group.add(ground);

  // Everything static goes into one template, then is baked.
  const t = new THREE.Group();
  // The castle wall: long stone courses (cheap), a walkway lip, merlons.
  const courses = 3;
  for (let i = 0; i < courses; i++) longCourse(t, -3, w + 3, (i * WALL_H) / courses, WALL_H / courses, -0.5, 0.9, i);
  box(t, w + 6.2, 0.16, 1.1, 'slate', midX, WALL_H, -0.52, 0);
  for (let x = -2.75; x < w + 3; x += 1.5) box(t, 0.6, 0.5, 0.8, hash2(Math.round(x * 4), 1, 3) > 0.5 ? 'steel' : 'silver', x, WALL_H + 0.16, -0.5, 0);
  // The GRAND HOTEL front door (CS2): a deep arch, warm light inside, two oak leaves standing half open, a step and a canopy.
  box(t, 2.7, 2.55, 0.06, 'outline', midX, 0, -0.03, 0);
  box(t, 2.3, 2.25, 0.04, mat('orange', 1.1), midX, 0, -0.0, 0);
  box(t, 2.5, 0.08, 0.4, 'silver', midX, 0, 0.2, 0);
  for (const s of [-1, 1]) {
    const leaf = new THREE.Group();
    for (let k = 0; k < 3; k++) box(leaf, 0.36, 2.2, 0.07, k % 2 ? 'walnut' : 'oak', s * (0.2 + k * 0.37), 0, 0, 0);
    for (const y of [0.5, 1.7]) box(leaf, 1.12, 0.08, 0.09, 'night', s * 0.57, y, 0.02, 0);
    leaf.position.set(midX - s * 1.15, 0, 0.05);
    leaf.rotation.y = s * 0.85;
    t.add(leaf);
  }
  const canopy = box(t, 2.9, 0.08, 0.9, 'crimson', 0, 0, 0, 0);
  canopy.position.set(midX, 2.62, 0.42);
  canopy.rotation.x = 0.28;
  for (let i = 0; i < 6; i++) box(t, 0.44, 0.14, 0.03, i % 2 ? 'gold' : 'crimson', midX - 1.2 + i * 0.48, 2.42, 0.86, 0);
  for (let k = 0; k < 5; k++) {
    const a = Math.PI * (k / 4);
    box(t, 0.6, 0.32, 0.12, k % 2 ? 'silver' : 'steel', midX + Math.cos(a) * 1.45, 2.3 + Math.sin(a) * 0.55, 0.0, 0);
  }
  for (const sx of [-1.75, 1.75]) {
    box(t, 0.24, 0.32, 0.24, mat('gold', 1.6), midX + sx, 1.62, 0.3, 0);
    box(t, 0.3, 0.06, 0.3, 'outline', midX + sx, 1.94, 0.3, 0);
  }
  // Banners either side of the hotel door (the forecourt; house fronts cover the rest of the wall).
  for (const [x, c] of [[midX - 2.6, 'crimson'], [midX + 2.6, 'forest']] as const) banner(t, x, c);
  // Bunting over the forecourt only.
  const flagTones: PaletteName[] = ['red', 'gold', 'sky', 'lime', 'orchid'];
  for (let i = 0; i < 12; i++) {
    const x = midX - 3.0 + i * 0.5 + (i >= 6 ? 0.5 : 0);
    if (Math.abs(x - midX) < 1.5) continue;
    box(t, 0.2, 0.22, 0.02, flagTones[i % flagTones.length]!, x, WALL_H - 0.55, 0.16, 0);
  }
  // Towers at the ends and the keep behind.
  tower(t, -1.6, -0.6, 1.3, 4.6, 'plum');
  tower(t, w + 1.6, -0.6, 1.3, 4.6, 'plum');
  box(t, 9, 6.2, 4, 'slate', midX, 0, -4.6, 0);
  for (let i = 0; i < 9; i++) box(t, 0.6, 0.5, 0.6, 'steel', midX - 4.2 + i * 1.05, 6.2, -2.75, 0);
  tower(t, midX - 4.6, -4.2, 1.0, 7.2, 'crimson');
  tower(t, midX + 4.6, -4.2, 1.0, 7.2, 'crimson');
  for (const sx of [-2.4, 0, 2.4]) box(t, 0.36, 0.7, 0.06, mat('orange', 1.2), midX + sx, 4.1, -2.58, 0);
  // Side walls (low, with a coping), open at the west and east roads; a post with an arrow board at each (roads for later).
  for (const e of TOWN.exits.filter((x) => x.dir === 'left' || x.dir === 'right')) {
    const sx = e.dir === 'left' ? -0.35 : w + 0.35;
    const gap0 = e.row - 1.4;
    const gap1 = e.row + 1.4;
    for (const [z0, z1] of [[-0.2, gap0], [gap1, h + 0.7]] as const) {
      box(t, 0.7, 1.1, z1 - z0, 'slate', sx, 0, (z0 + z1) / 2, 0);
      box(t, 0.84, 0.12, z1 - z0 + 0.1, 'silver', sx, 1.1, (z0 + z1) / 2, 0);
    }
    exitPost(t, e.dir === 'left' ? 0.4 : w - 0.4, gap0 - 0.2, e.dir === 'left' ? -1 : 1);
  }
  // The SOUTH WALL with battlements and the arch (the way back to the Travel map).
  const archL = SQUARE_ARCH_COL - 1;
  const archR = SQUARE_ARCH_COL + 1;
  southWall(t, -0.7, archL - 0.25, h + 0.4);
  southWall(t, archR + 0.25, w + 0.7, h + 0.4);
  for (const x of [archL - 0.25, archR + 0.25]) {
    box(t, 0.6, 2.4, 0.8, 'steel', x, 0, h + 0.4, 0);
    box(t, 0.72, 0.14, 0.9, 'silver', x, 2.4, h + 0.4, 0);
  }
  for (let k = 0; k < 5; k++) {
    const a = Math.PI * (k / 4);
    box(t, 0.5, 0.3, 0.5, k % 2 ? 'silver' : 'steel', midX + Math.cos(a) * 1.2, 2.45 + Math.sin(a) * 0.4, h + 0.4, 0);
  }
  // The house facades (blocking local pieces of the data; never entered: only the tavern's door is a way in).
  for (const b of TOWN.buildings) houseFacade(t, b.col, b.row, buildingCols(b.typeId), buildingRows(b.typeId), b.roof as PaletteName, b.typeId === 'town_tavern');
  // A few barrels and crates against the houses.
  for (const [x, z, kind] of [[7.8, 2.6, 0], [14.6, 2.6, 1], [32.3, 2.6, 0], [6.7, 13.2, 1], [41.4, 25.4, 0], [20.6, 33.4, 1]] as const) {
    if (kind === 0) {
      cyl(t, 0.28, 0.25, 0.62, 'oak', x, 0, z, 8);
      cyl(t, 0.3, 0.3, 0.05, 'outline', x, 0.45, z, 8);
    } else {
      box(t, 0.56, 0.5, 0.5, 'oak', x, 0, z, 0.02);
    }
  }
  const f = fountainRect();
  if (f) fountain(t, f.c + f.w / 2, f.r + f.h / 2);
  noticeBoard(t, SQUARE_BOARD_CELL.col + 1, SQUARE_BOARD_CELL.row + 0.7);
  // SH14 dressing: flower beds with low fences and lamp posts (with a banner on the ring-road ones) where the square data puts them.
  const lamps: { x: number; z: number }[] = [];
  for (const it of scene.items) {
    if (it.typeId === 'square_lamp') {
      const x = it.x / U;
      const z = (it.y - BUILD_CELL / 2) / U;
      lamps.push({ x, z });
      lampPost(t, x, z, !onPlaza(Math.floor(x), Math.floor(z)));
    } else if (it.typeId === 'square_bed') flowerBed(t, it.x / U, (it.y - BUILD_CELL) / U, 3, 2, Math.round(it.x));
    else if (it.typeId === 'square_bed_long') flowerBed(t, it.x / U, (it.y - BUILD_CELL / 2) / U, 6, 1, Math.round(it.x));
  }

  // CS7 SQUARE EVENTS: the festival dressing of this visit (squareFestival3d.ts) bakes with the rest: no extra draw call.
  const fest = squareFestival();
  if (fest) dressSquare(t, fest, w, WALL_H, lamps);

  const baked = bake(t);
  freeTemplate(t);
  const solid = new THREE.Mesh(baked.solid ?? new THREE.BufferGeometry(), bakedSolid);
  solid.castShadow = true;
  solid.receiveShadow = true;
  group.add(solid);
  if (baked.glow) group.add(new THREE.Mesh(baked.glow, bakedGlow));

  // The grass ring round the town, a few trees beside and behind (never south: the camera looks from there), tufts.
  const radius = islandAround(group, w, h, -0.01, 6);
  const outside = ringSpots(w, h, radius, 40, 77, (x, z) => z > 2 && !(Math.abs(x - midX) < 2 && z > h));
  group.add(forest(outside.filter((s) => s.k > 0.75 && s.z < h - 1).map((s) => ({ x: s.x, z: s.z, s: 0.75 + s.k * 0.5 })), 9));
  group.add(tuftMesh(outside.filter((s) => s.k <= 0.75)));
  // A dirt road out of the arch.
  const road = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.02, radius - h / 2), mat('tan'));
  road.position.set(midX, 0.0, h + (radius - h / 2) / 2);
  road.receiveShadow = true;
  group.add(road);

  // The hotel's sign over the door: one small texture, one plane.
  const sign = hotelSign();
  sign.position.set(midX, 2.95, 0.12);
  group.add(sign);

  return {
    group,
    floor: [ground],
    windowGlass: new THREE.MeshStandardMaterial(),
    cutaway() {},
    animate() {},
  };
}
