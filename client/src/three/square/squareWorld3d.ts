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
// TM2 TOWN LOOK PASS + TM3 TOWN CULL (docs/PLAN-TOWN-MAP.md 3 + 5): the facades come in three variants with shutters, window boxes and
// shop signs (townHouses3d.ts), chimneys smoke (townSmoke3d.ts, one instanced mesh), lamp-post banners follow the season; the static
// town is baked into FOUR quadrant meshes + one outskirts mesh + ONE glow mesh (squareQuadrants.ts), so frustum culling drops the far part.
import * as THREE from 'three';
import {
  BUILD_CELL, fountainRect, lampBanner, onPlaza, SQUARE_ARCH_COL, SQUARE_BOARD_CELL, squareScene, TOWN, townFacades, type LampBanner, type PaletteName, type Room,
} from '@pixel-hotel/shared';
import { box, cyl, hex, mat, reducedMotion, U } from '../kit.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import type { World } from '../world.ts';
import { bakeParts, bakedGlow, bakedSolid, freeTemplate, joinBaked } from './squareBake.ts';
import { dressSquare, squareFestival } from './squareFestival3d.ts';
import { houseBounds, houseFacade, plate, townChimneys } from './townHouses3d.ts';
import { canalBed, canalBridges, canalGates, canalHole, canalPosts, wheelMount, wheelPose, wheelTemplate } from './townCanal3d.ts';
import { stepTownFade, townBlocks, type FadeBlock } from './townFade3d.ts';
import { townGroundGeometry, townGroundTexture } from './townGround3d.ts';
import { townProps } from './townProps3d.ts';
import { LONG, OUTSKIRTS, splitTown } from './squareQuadrants.ts';
import { buildTownBackdrop, townLandGeometry } from './townBackdrop3d.ts';
import { createTownSmoke } from './townSmoke3d.ts';
import { createTownWater, FOUNTAIN_WATER } from './townWater3d.ts';

/** The wall's height and the merlons on top (world units). */
const WALL_H = 3.0;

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

/** TOWN MAP slice 1: the FOUNTAIN in the plaza middle (4 x 4 cells centred on x, z). TM10 critic pass: it has a real SILHOUETTE now:
 * two round steps, an eight-sided basin with open WATER inside a stone rim, a column carrying an upper bowl that spills four falls, and
 * on top an original BRONZE statue (a brewer in a long flared coat and a wide pointed hat, raising a foaming mug, one hand on a barrel);
 * it faces the first view (south-east). A few pigeons sit on the rim and the steps. Low poly on purpose. */
function fountain(p: THREE.Object3D, x: number, z: number, snow = false): void {
  cyl(p, 1.98, 1.98, 0.12, 'silver', x, 0, z, 12);
  cyl(p, 1.8, 1.8, 0.12, 'steel', x, 0.12, z, 12);
  cyl(p, 1.5, 1.6, 0.42, 'steel', x, 0.24, z, 8);
  cyl(p, 1.62, 1.62, 0.1, 'silver', x, 0.62, z, 8);
  // Open water inside the rim (a hair above the rim's top, smaller than it: the rim reads as a ring), a paler ring where the falls land.
  const disc = (r: number, tone: PaletteName, y: number): void => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 8).rotateX(-Math.PI / 2), mat(tone));
    m.position.set(x, y, z);
    p.add(m);
  };
  const F = FOUNTAIN_WATER;
  // The basin's floor (dark under open water; the moving water is the town's water mesh, townWater3d.ts). Midwinter: pale ice, baked.
  disc(F.basinR, snow ? 'silver' : 'navy', F.basinY - 0.04);
  if (snow) disc(0.98, 'white', F.basinY - 0.03);
  // The column and the upper bowl with its own water.
  cyl(p, 0.3, 0.44, 0.72, 'steel', x, 0.72, z, 6);
  cyl(p, 0.92, 0.4, 0.24, 'silver', x, 1.44, z, 8);
  disc(F.bowlR, snow ? 'white' : 'navy', F.bowlY - 0.03);
  // Midwinter: four icicles hang from the bowl's lip (open water falls in the water mesh instead).
  if (snow) {
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      cyl(p, 0.05, 0.005, 0.5, 'white', x + Math.sin(a) * F.fallR, F.bowlY - 0.5, z + Math.cos(a) * F.fallR, 4);
    }
  }
  // THE STATUE (bronze: oak and tan, a gold mug), turned to the first view.
  const s = new THREE.Group();
  s.position.set(x, 1.68, z);
  s.rotation.y = Math.PI / 4;
  p.add(s);
  cyl(s, 0.17, 0.36, 0.86, 'oak', 0, 0, 0, 6); // the long flared coat (it stands in the bowl)
  cyl(s, 0.26, 0.19, 0.26, 'oak', 0, 0.86, 0, 6); // chest and shoulders
  cyl(s, 0.15, 0.15, 0.24, 'tan', 0, 1.12, 0, 6); // head
  cyl(s, 0.36, 0.36, 0.04, 'forest', 0, 1.34, 0, 8); // the hat's wide brim (verdigris: the green of old bronze)
  cyl(s, 0.04, 0.19, 0.3, 'forest', 0, 1.38, 0, 6); // its pointed crown
  // The cloak: a wider green cone behind the coat, falling from the shoulders.
  const cloak = cyl(s, 0.2, 0.44, 0.96, 'forest', 0, 0.02, -0.17, 6);
  cloak.scale.z = 0.45;
  box(s, 0.5, 0.08, 0.16, 'pine', 0, 1.04, -0.1, 0.02);
  // The raised arm with the mug (foam on top), the other hand on a small barrel.
  const arm = box(s, 0.11, 0.5, 0.11, 'oak', 0.36, 0.98, 0, 0);
  arm.rotation.z = -0.55;
  cyl(s, 0.11, 0.1, 0.2, 'gold', 0.5, 1.42, 0, 6);
  cyl(s, 0.12, 0.12, 0.06, 'white', 0.5, 1.62, 0, 6);
  const rest = box(s, 0.1, 0.4, 0.1, 'oak', -0.32, 0.6, 0.02, 0);
  rest.rotation.z = 0.5;
  cyl(s, 0.15, 0.15, 0.5, 'walnut', -0.44, 0, 0.02, 6);
  // Four stone planters in the corners of its footprint (the round steps leave them free): clipped green and blooms.
  for (const [dx, dz, bloom] of [[1.66, 1.66, 'rose'], [-1.66, 1.66, 'butter'], [1.66, -1.66, 'orchid'], [-1.66, -1.66, 'white']] as const) {
    cyl(p, 0.3, 0.24, 0.34, 'silver', x + dx, 0, z + dz, 6);
    cyl(p, 0.26, 0.3, 0.26, snow ? 'white' : 'green', x + dx, 0.34, z + dz, 6);
    box(p, 0.14, 0.12, 0.14, bloom, x + dx, 0.6, z + dz, 0);
  }
  // Pigeons on the rim and the steps (a body, a head; baked with the town: no calls).
  const birds: readonly [number, number, number, number][] = [[1.52, 0.72, 0.6, 0.4], [-1.1, 0.72, 1.05, 2.2], [1.85, 0.24, -0.35, 1.2], [-1.74, 0.24, -0.4, 5.2]];
  birds.forEach(([bx, by, bz, yaw], i) => {
    const g = new THREE.Group();
    g.position.set(x + bx, by, z + bz);
    g.rotation.y = yaw;
    p.add(g);
    box(g, 0.13, 0.11, 0.2, i % 2 ? 'silver' : 'steel', 0, 0, 0, 0);
    box(g, 0.09, 0.09, 0.09, i % 2 ? 'steel' : 'slate', 0, 0.1, 0.1, 0);
  });
}

/** A course of long stones along x at height y, on the wall face z (TM2: each stone is a PLATE on the wall's one backing box, 2 triangles
 * instead of a 12-triangle box; the mortar is the backing showing through the gaps). */
function longCourse(p: THREE.Object3D, x0: number, x1: number, y: number, h: number, z: number, row: number, back = false): void {
  const tones: PaletteName[] = ['steel', 'silver', 'steel', 'silver'];
  const len = 2.2;
  let x = x0 - (row % 2 ? len / 2 : 0);
  let i = 0;
  while (x < x1) {
    const a = Math.max(x, x0);
    const b = Math.min(x + len, x1);
    if (b - a > 0.05) {
      const stone = plate(p, b - a - 0.06, h - 0.06, tones[Math.floor(hash2(i, row, back ? 9 : 5) * tones.length)]!, (a + b) / 2, y + 0.03, z);
      if (back) stone.rotation.y = Math.PI;
    }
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
    plate(p, w, h, c, x + dx, y, z + 0.07);
    plate(p, 0.05, 0.05, 'red', x + dx, y + h - 0.08, z + 0.08);
  }
}

/** An iron lamp post: a stone foot, a thin post, a lantern head with a glowing glass (baked into the glow mesh). Low-poly on purpose. */
function lampPost(p: THREE.Object3D, x: number, z: number, banner: LampBanner | null = null, _snow = false): void {
  box(p, 0.34, 0.16, 0.34, 'slate', x, 0, z, 0);
  // TM2: the ring-road posts carry a small SEASONAL banner on an arm (shared townLook.ts lampBanner: the plain town cycles three cloths
  // with a crest; a festival hangs its own from squareFestivals.json, Midwinter = a snow cross). Emblems are plates on both faces.
  if (banner) {
    box(p, 0.5, 0.05, 0.05, 'night', x + 0.25, 1.85, z, 0);
    box(p, 0.4, 0.7, 0.03, banner.cloth, x + 0.35, 1.1, z, 0);
    box(p, 0.42, 0.08, 0.04, banner.band, x + 0.35, 1.7, z, 0);
    for (const s of [1, -1]) {
      const face = (pw: number, ph: number, y: number): void => {
        const m = plate(p, pw, ph, banner.emblem, x + 0.35, y, z + s * 0.017);
        if (s < 0) m.rotation.y = Math.PI;
      };
      if (banner.mark === 'flake') {
        face(0.24, 0.06, 1.39);
        face(0.06, 0.24, 1.3);
      } else face(0.16, 0.18, 1.34);
      face(0.4, 0.05, 1.1);
    }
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

  // THE GROUND (TM6, townGround3d.ts): one mesh, the floor the taps hit: a texture of the district grounds, the bent streets and the
  // round plaza's rings, cut out where the canal's water lies.
  const fest = squareFestival();
  const snowy = fest?.snow ?? false;
  // SEASON HOOK (docs/PLAN-TOWN-CITY.md 8): a festival entry with `leaves` (palette names) scatters autumn leaves over the ground.
  const leaves = (fest as { leaves?: PaletteName[] } | null)?.leaves;
  const groundMat = new THREE.MeshStandardMaterial({ map: townGroundTexture(cols, rows, { snow: snowy, ...(leaves ? { leaves } : {}) }), roughness: 0.95 });
  groundMat.userData.ownTexture = true; // roomView frees it with the world
  const ground = new THREE.Mesh(townGroundGeometry(cols, rows, canalHole), groundMat);
  ground.receiveShadow = true;
  group.add(ground);

  // Everything static goes into one template, then is baked.
  const t = new THREE.Group();
  // The castle wall: long stone courses (cheap), a walkway lip, merlons.
  const courses = 3;
  // TM3: long pieces are built per half (west / east of the middle), so each lies inside one quadrant mesh.
  for (const [x0, x1] of [[-3, midX], [midX, w + 3]] as const) {
    box(t, x1 - x0, WALL_H, 0.9, 'slate', (x0 + x1) / 2, 0, -0.5, 0);
    for (let i = 0; i < courses; i++) longCourse(t, x0, x1, (i * WALL_H) / courses, WALL_H / courses, -0.04, i);
    for (let i = 0; i < courses; i++) longCourse(t, x0, x1, (i * WALL_H) / courses, WALL_H / courses, -0.96, i + 1, true);
    box(t, x1 - x0 + 0.1, 0.16, 1.1, 'slate', (x0 + x1) / 2 + (x0 < 0 ? -0.05 : 0.05), WALL_H, -0.52, 0);
  }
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
  // TM6 / TM9: the canal (sunken water between quay walls), its bridges, the water gate in the castle wall, mooring posts, the wheel's
  // mount; the street props and washing lines of the data (townCanal3d.ts, townProps3d.ts). All baked with the town.
  canalBed(t, snowy);
  canalBridges(t, snowy);
  canalGates(t, WALL_H, snowy);
  canalPosts(t);
  wheelMount(t);
  townProps(t, snowy);
  const f = fountainRect();
  if (f) fountain(t, f.c + f.w / 2, f.r + f.h / 2, snowy);
  // ALL open water (the canal, the fountain's basin, bowl and falls) is ONE animated mesh; ice in a snowy festival is baked instead.
  const water = snowy ? null : createTownWater(f ? { x: f.c + f.w / 2, z: f.r + f.h / 2 } : null);
  if (water) group.add(water.mesh);
  noticeBoard(t, SQUARE_BOARD_CELL.col + 1, SQUARE_BOARD_CELL.row + 0.7);
  // SH14 dressing: flower beds with low fences and lamp posts (with a banner on the ring-road ones) where the square data puts them.
  const lamps: { x: number; z: number }[] = [];
  let banners = 0;
  for (const it of scene.items) {
    if (it.typeId === 'square_lamp') {
      const x = it.x / U;
      const z = (it.y - BUILD_CELL / 2) / U;
      lamps.push({ x, z });
      lampPost(t, x, z, onPlaza(Math.floor(x), Math.floor(z)) ? null : lampBanner(fest, banners++), snowy);
    } else if (it.typeId === 'square_bed') flowerBed(t, it.x / U, (it.y - BUILD_CELL) / U, 3, 2, Math.round(it.x));
    else if (it.typeId === 'square_bed_long') flowerBed(t, it.x / U, (it.y - BUILD_CELL / 2) / U, 6, 1, Math.round(it.x));
  }

  // CS7 SQUARE EVENTS: the festival dressing of this visit (squareFestival3d.ts) bakes with the rest: no extra draw call.
  if (fest) dressSquare(t, fest, w, WALL_H, lamps);

  // TM3 TOWN CULL: the static town bakes into FOUR quadrant meshes (north-west, north-east, south-west, south-east of the town's middle),
  // each with its own bounding sphere, so the renderer's frustum culling (and the sun's shadow pass) drops the quadrants out of view.
  // A fifth small mesh holds the OUTSKIRTS (the keep behind the wall). The glowing parts (lantern glass, lit windows, bulbs: a few
  // hundred triangles) stay ONE unlit mesh.
  // TM6a NO PLATE (docs/PLAN-TOWN-CITY.md 2): the floating island is gone. The land runs on past the walls into haze (part of the outskirts mesh) and four
  // baked backdrop meshes (roads running on, roofs, fields, trees; north = the castle's inner yard) stand round the town.
  for (const m of buildTownBackdrop(w, h, TOWN.exits, snowy)) group.add(m);
  // TM7 REAL HOUSES (townHouses3d.ts): every BLOCK of houses is ONE baked mesh with its own material, culled on its own, and it fades
  // when one of its houses hides the avatar (townFade3d.ts). Lit windows go to the town's one glow mesh.
  const looks = townFacades();
  const blocks: FadeBlock[] = [];
  const blockGlow: THREE.BufferGeometry[] = [];
  for (const [id, list] of townBlocks(TOWN.buildings)) {
    const bt = new THREE.Group();
    for (const i of list) houseFacade(bt, TOWN.buildings[i]!, looks[i]!, snowy);
    const bb = bakeParts(bt);
    freeTemplate(bt);
    if (bb.glow) blockGlow.push(bb.glow);
    const geo = joinBaked(bb.solid.map((x) => x.geo));
    if (!geo) continue;
    geo.computeBoundingSphere();
    const material = bakedSolid.clone();
    material.shadowSide = THREE.DoubleSide; // the roofs are plates: let them cast their shadow too
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = `town-block-${id}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    blocks.push({ id, mesh, material, boxes: list.map((i) => houseBounds(TOWN.buildings[i]!)), v: 1, hiding: false });
  }
  const baked = bakeParts(t);
  freeTemplate(t);
  const town = splitTown(baked.solid, w, h);
  // The land joins the outskirts mesh (both are always in view and cast no shadow): one draw call less.
  town[OUTSKIRTS] = joinBaked([...(town[OUTSKIRTS] ? [town[OUTSKIRTS]!] : []), townLandGeometry(w, h, snowy)]);
  town[OUTSKIRTS]?.computeBoundingSphere();
  town.forEach((geo, q) => {
    if (!geo) return;
    const solid = new THREE.Mesh(geo, bakedSolid);
    solid.name = q === OUTSKIRTS ? 'town-outskirts' : q === LONG ? 'town-long' : `town-q${q}`;
    solid.castShadow = q !== OUTSKIRTS; // the keep's shadow falls behind the wall, away from the town
    solid.receiveShadow = true;
    group.add(solid);
  });
  const glow = joinBaked([...(baked.glow ? [baked.glow] : []), ...blockGlow]);
  if (glow) group.add(Object.assign(new THREE.Mesh(glow, bakedGlow), { name: 'town-glow' }));
  // TM9: the mill's water wheel: one small baked mesh turning on its axle (still under reduced motion).
  let wheel: THREE.Mesh | null = null;
  const wt = wheelTemplate();
  const wp = wheelPose();
  if (wt && wp) {
    const wb = bakeParts(wt);
    freeTemplate(wt);
    wb.glow?.dispose();
    const geo = joinBaked(wb.solid.map((x) => x.geo));
    if (geo) {
      geo.computeBoundingSphere();
      wheel = new THREE.Mesh(geo, bakedSolid);
      wheel.name = 'town-wheel';
      wheel.position.set(wp.x, wp.y, wp.z);
      wheel.castShadow = true;
      group.add(wheel);
    }
  }

  // TM2: chimney smoke, ONE instanced mesh for the whole town (townSmoke3d.ts: still under reduced motion, hidden on Low quality).
  const smoke = createTownSmoke(townChimneys());
  group.add(smoke.mesh);

  // The hotel's sign over the door: one small texture, one plane.
  const sign = hotelSign();
  sign.position.set(midX, 2.95, 0.12);
  group.add(sign);

  return {
    group,
    floor: [ground],
    windowGlass: new THREE.MeshStandardMaterial(),
    cutaway(camX: number, camZ: number, dt: number) {
      const len = Math.hypot(camX, camZ) || 1;
      stepTownFade(blocks, { x: camX / len, z: camZ / len }, dt);
    },
    animate(tt: number) {
      smoke.update(tt);
      if (wheel && !reducedMotion()) wheel.rotation.x = tt * 0.45;
      if (water && !reducedMotion()) water.update(tt);
    },
  };
}
