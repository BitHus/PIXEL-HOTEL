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
// SQ1 PLAZA DRESS (docs/PLAN-SQUARE-POLISH.md): the fountain is the wide two-tier one with a sit rim (fountain3d.ts); the lamp posts are
// 4-sided (open post and glass, a pyramid roof: half the triangles) in dusk iron, and only the 8 PLAZA lamps carry a banner; the flower
// beds' flowers are plates. Paid for inside the slice: the phone's worst window stays within +0.3k (squareTris.test.ts).
import * as THREE from 'three';
import {
  BUILD_CELL, fountainRect, lampBanner, onPlaza, SQUARE_ARCH_COL, SQUARE_BOARD_CELL, SQUARE_HOTEL_DOOR, squareLookup, squareScene, TOWN, townFacades, type LampBanner, type PaletteName, type Room,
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
import { frustumOf, LONG, OUTSKIRTS, splitTown } from './squareQuadrants.ts';
import { BoxCull, setTownCull } from './squareCull.ts';

/** SQ3: the static meshes the tight box cull may hide (names set below and in townBackdrop3d.ts). */
const TIGHT_CULL = /^town-(q\d|block-|back-|scape-|ring-)/;
import { buildTownBackdrop, townLandGeometry } from './townBackdrop3d.ts';
import { buildOuterRing, ringOn } from './outerRing3d.ts';
import { createTownSmoke } from './townSmoke3d.ts';
import { createTownWater } from './townWater3d.ts';
import { townDarkNow } from './townNight3d.ts';
import { buildFountain, plazaBench } from './fountain3d.ts';
import { buildCastleFront, castleWallGaps, WING } from './castleFront3d.ts';
import { cone, shell, tube } from './townPieces3d.ts';
import { bakeTodayBoard } from './squareBoard3d.ts';
import { seasonLeaf, seasonOfPage, seasonTint, setTownSeason } from './townSeason3d.ts';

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

/** L2e: the park road's mark on its exit board (both faces): a cream patch with a green crown on a brown trunk. */
function parkSign(p: THREE.Object3D, x: number, z: number, dir: 1 | -1): void {
  box(p, 0.42, 0.26, 0.08, 'cream', x + dir * 0.22, 1.27, z, 0);
  box(p, 0.05, 0.1, 0.1, 'walnut', x + dir * 0.22, 1.29, z, 0);
  box(p, 0.2, 0.13, 0.1, 'green', x + dir * 0.22, 1.37, z, 0);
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

/** An iron lamp post: a stone foot, a thin post, a lantern head with a glowing glass (baked into the glow mesh). Low-poly on purpose.
 * SQ1: 4-SIDED and open where nobody looks: a shell foot (no underside), an open square post, an open square glass under a 4-sided
 * pyramid roof with a knob (about 34 triangles, was 70); the iron is dusk, one ramp step lighter than ink (20 black posts read as clutter). */
function lampPost(p: THREE.Object3D, x: number, z: number, banner: LampBanner | null = null, _snow = false): void {
  shell(p, 0.32, 0.16, 0.32, 'slate', x, 0, z);
  // TM2: a small SEASONAL banner on an arm (shared townLook.ts lampBanner: the plain town cycles three cloths with a crest; a festival hangs
  // its own from squareFestivals.json, Midwinter = a snow cross). SQ1: only the plaza's 8 lamps carry one; cloth, band and emblems are
  // plates on both faces (the arm a 4-sided tube).
  if (banner) {
    const arm = tube(p, 0.025, 0.025, 0.5, 'dusk', 0, 0, 0, 4);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(x + 0.25, 1.87, z);
    for (const s of [1, -1]) {
      const face = (pw: number, ph: number, y: number, tone: PaletteName, lift: number): void => {
        const m = plate(p, pw, ph, tone, x + 0.35, y, z + s * lift);
        if (s < 0) m.rotation.y = Math.PI;
      };
      face(0.4, 0.7, 1.1, banner.cloth, 0.008);
      face(0.42, 0.08, 1.7, banner.band, 0.016);
      if (banner.mark === 'flake') {
        face(0.24, 0.06, 1.39, banner.emblem, 0.017);
        face(0.06, 0.24, 1.3, banner.emblem, 0.017);
      } else face(0.16, 0.18, 1.34, banner.emblem, 0.017);
      face(0.4, 0.05, 1.1, banner.emblem, 0.017);
    }
  }
  tube(p, 0.05, 0.06, 1.98, 'dusk', x, 0.16, z, 4);
  tube(p, 0.12, 0.1, 0.27, mat('gold', 1.6), x, 2.13, z, 4);
  cone(p, 0.22, 0.2, 'dusk', x, 2.4, z, 4);
  cone(p, 0.05, 0.1, 'dusk', x, 2.58, z, 4);
}

/** SQ6: a plaza lamp's banner: a festival hangs its own; the plain town's cloth follows the season. */
function seasonBanner(fest: ReturnType<typeof squareFestival>, i: number): LampBanner {
  const b = lampBanner(fest, i);
  if (fest?.banner && fest.banner.cloth.length > 0) return b;
  const cloth = seasonTint().banner;
  return { ...b, cloth: cloth[i % cloth.length]! };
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
  // Flowers: a leafy tuft (a 4-sided pyramid) with a bloom on top, in the warm square colours. SQ1: was two boxes (24 triangles), now
  // 10 (the beds by the hotel door are in the phone's worst window).
  // SQ6: the blooms and the leafy tufts follow the season (townSeason3d.ts; summer = as drawn).
  const blooms = seasonTint().blooms;
  const nx = Math.max(2, Math.round(w / 0.8));
  const nz = Math.max(1, Math.round(d / 0.55));
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++) {
      const fx = x - w / 2 + ((i + 0.5) * w) / nx + (hash2(i, k, seed) - 0.5) * 0.12;
      const fz = z - d / 2 + ((k + 0.5) * d) / nz + (hash2(k, i, seed + 1) - 0.5) * 0.12;
      cone(p, 0.16, 0.26, seasonLeaf((i + k) % 3 ? 'green' : 'forest'), fx, 0.16, fz, 4);
      plate(p, 0.16, 0.16, blooms[Math.floor(hash2(i, k, seed + 2) * blooms.length)]!, fx, 0.4, fz, 'y');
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
  // SQ6 SEASON TINTS: the season of this visit, before anything with leaves, blooms or banners is built.
  setTownSeason(seasonOfPage(Date.now()));
  const snowy = fest?.snow ?? false;
  // SEASON HOOK (docs/PLAN-TOWN-CITY.md 8): a festival entry with `leaves` (palette names) scatters autumn leaves over the ground.
  // SQ6: autumn scatters its own fallen leaves when the festival brings none.
  const fallen = seasonTint().fallen;
  const leaves = (fest as { leaves?: PaletteName[] } | null)?.leaves ?? (fallen.length > 0 && !snowy ? fallen : undefined);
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
  // SQ4 CASTLE FRONT (castleFront3d.ts): the gatehouse at the north exit, the keep behind it and the Grand Hotel door as the castle's guest
  // wing (square.hotelDoor); the wall's own merlons leave room for them.
  const front = { gateX: TOWN.exits.find((e) => e.id === 'north')?.col ?? midX, doorX: SQUARE_HOTEL_DOOR.col + SQUARE_HOTEL_DOOR.w / 2, doorW: SQUARE_HOTEL_DOOR.w, wallH: WALL_H, snow: snowy };
  const gaps = castleWallGaps(front);
  for (let x = -2.75; x < w + 3; x += 1.5) {
    if (gaps.some(([a, b]) => x + 0.3 > a && x - 0.3 < b)) continue;
    box(t, 0.6, 0.5, 0.8, hash2(Math.round(x * 4), 1, 3) > 0.5 ? 'steel' : 'silver', x, WALL_H + 0.16, -0.5, 0);
  }
  buildCastleFront(t, front);
  // Towers at the two ends of the wall.
  tower(t, -1.6, -0.6, 1.3, 4.6, 'plum');
  tower(t, w + 1.6, -0.6, 1.3, 4.6, 'plum');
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
    // L2e TOWN PARK sign: the park road's board carries a little painted tree on a cream patch (baked: 0 draw calls, 36 tris).
    if (e.to === 'park') parkSign(t, e.dir === 'left' ? 0.4 : w - 0.4, gap0 - 0.2, e.dir === 'left' ? -1 : 1);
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
  if (f) buildFountain(t, f, snowy);
  // ALL open water (the canal, the fountain's basin, bowl and falls) is ONE animated mesh; ice in a snowy festival is baked instead.
  const water = snowy ? null : createTownWater(f ? { x: f.c + f.w / 2, z: f.r + f.h / 2 } : null);
  if (water) group.add(water.mesh);
  noticeBoard(t, SQUARE_BOARD_CELL.col + 1, SQUARE_BOARD_CELL.row + 0.7);
  // JOB 9: the Today board strapped to the plaza lamp south-east of the fountain (squareBoard3d.ts; baked, in the lamp's own cell).
  bakeTodayBoard(t, snowy);
  // SH14 dressing: flower beds with low fences and lamp posts (with a banner on the ring-road ones) where the square data puts them.
  const lamps: { x: number; z: number }[] = [];
  let banners = 0;
  for (const it of scene.items) {
    if (it.typeId === 'square_lamp') {
      const x = it.x / U;
      const z = (it.y - BUILD_CELL / 2) / U;
      lamps.push({ x, z });
      // SQ1: only the plaza's lamps carry a banner (they frame the fountain); the street lamps stay plain.
      lampPost(t, x, z, onPlaza(Math.floor(x), Math.floor(z)) ? seasonBanner(fest, banners++) : null, snowy);
    } else if (it.typeId === 'square_bed') flowerBed(t, it.x / U, (it.y - BUILD_CELL) / U, 3, 2, Math.round(it.x));
    else if (it.typeId === 'square_bed_long') flowerBed(t, it.x / U, (it.y - BUILD_CELL / 2) / U, 6, 1, Math.round(it.x));
    else if (it.typeId === 'square_bench') plazaBench(t, it, squareLookup(it.typeId), snowy); // SQ1: baked, sat on through the square's tap
  }

  // CS7 SQUARE EVENTS: the festival dressing of this visit (squareFestival3d.ts) bakes with the rest: no extra draw call.
  if (fest) dressSquare(t, fest, w, WALL_H, lamps);

  // TM3 TOWN CULL: the static town bakes into FOUR quadrant meshes (north-west, north-east, south-west, south-east of the town's middle),
  // each with its own bounding sphere, so the renderer's frustum culling (and the sun's shadow pass) drops the quadrants out of view.
  // A fifth small mesh holds the OUTSKIRTS (the keep behind the wall). The glowing parts (lantern glass, lit windows, bulbs: a few
  // hundred triangles) stay ONE unlit mesh.
  // TM6a NO PLATE (docs/PLAN-TOWN-CITY.md 2): the floating island is gone. The land runs on past the walls into haze (part of the outskirts mesh) and four
  // baked backdrop meshes (roads running on, roofs, fields, trees; north = the castle's inner yard) stand round the town.
  // CS-1 OUTER RING (outerRing3d.ts, owner OK 14 Dec): mountains, falls, beach, dock and sea round the walls replace the backdrop's south,
  // west and east sides and the old landscape (the north side, the castle's inner yard, stays). `?ring=0` = the old outskirts.
  const ring = ringOn() ? buildOuterRing(w, h, snowy) : null;
  for (const m of buildTownBackdrop(w, h, TOWN.exits, snowy, ring !== null)) group.add(m);
  if (ring) for (const m of ring.meshes) group.add(m);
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
  // CS-1: with the outer ring the land is the ring's own meadow (ringCoast3d.ts).
  town[OUTSKIRTS] = joinBaked([...(town[OUTSKIRTS] ? [town[OUTSKIRTS]!] : []), ...(ring ? [] : [townLandGeometry(w, h, snowy)])]);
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
  sign.position.set(front.doorX, 2.95, WING.front + 0.03);
  group.add(sign);

  // SQ3 BUDGET ROOM: the static parts (town parts, house blocks, backdrop sides, landscape sides) get the tight box cull (squareCull.ts).
  const boxCull = new BoxCull();
  for (const o of group.children) if (TIGHT_CULL.test(o.name)) boxCull.add(o);
  setTownCull(boxCull);

  return {
    group,
    floor: [ground],
    windowGlass: new THREE.MeshStandardMaterial(),
    cull(camera: THREE.Camera) {
      camera.updateMatrixWorld();
      boxCull.apply(frustumOf(camera));
      ring?.afterCull();
    },
    cutaway(camX: number, camZ: number, dt: number) {
      const len = Math.hypot(camX, camZ) || 1;
      stepTownFade(blocks, { x: camX / len, z: camZ / len }, dt);
    },
    animate(tt: number) {
      smoke.update(tt);
      ring?.animate(tt);
      if (wheel && !reducedMotion()) wheel.rotation.x = tt * 0.45;
      if (water) {
        // WT1: the shared water look stands still under reduced motion (drawn, not moving).
        water.setCalm(reducedMotion());
        // MW1: the canal follows the town's clock grade (townNight3d.ts) while the square's life runs; else the stage's toggle.
        const d = townDarkNow();
        if (d !== null) water.night(d);
        water.update(tt);
      }
    },
    night(n: boolean) {
      if (townDarkNow() === null) water?.night(n);
    },
  };
}
