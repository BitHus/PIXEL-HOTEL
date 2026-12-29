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
  BIG_SQUARE_SHAPE, BUILD_CELL, SQUARE_H, SQUARE_W, TAPSTRAAT, canalCells, facadeLook, tapBuildings, tapGatePassage, tapProps, fountainRect, lampBanner, onPlaza, SQUARE_ARCH_COL, SQUARE_BOARD_CELL, SQUARE_HOTEL_DOOR, squareLookup, squareScene, TOWN, townFacades, type LampBanner, type PaletteName, type Room,
} from '@pixel-hotel/shared';
import { box, cyl, hex, mat, reducedMotion, U } from '../kit.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import type { World } from '../world.ts';
import { natureMaterial, painted, setNearCut } from '../nature/paint3d.ts';
import { bakeHide, bakeParts, bakedGlow, bakedNorth, bakedPlain, bakedSolid, freeTemplate, joinBaked } from './squareBake.ts';
import { dressSquare, squareFestival } from './squareFestival3d.ts';
import { houseBounds, houseFacade, plate, sailsPose, townChimneys } from './townHouses3d.ts';
import { canalBed, canalBridges, canalGates, canalHole, canalPosts, WATER_Y, wheelMount, wheelPose, wheelTemplate } from './townCanal3d.ts';
import { createTownIce } from './townIce3d.ts';
import { stepTownFade, townBlocks, type FadeBlock } from './townFade3d.ts';
import { townGroundGeometry, townGroundTexture } from './townGround3d.ts';
import { FOREST_PARTS, townForest, townGreens } from './townNature3d.ts';
import { windmillSails } from './townShapes3d.ts';
import { townProps } from './townProps3d.ts';
import { buildTapstraat } from './tapstraat3d.ts';
import { frustumOf, LONG, OUTSKIRTS, splitTown, TOWN_COLS } from './squareQuadrants.ts';
import { BoxCull, setTownCull } from './squareCull.ts';

/** SQ3: the static meshes the tight box cull may hide (names set below and in townBackdrop3d.ts). */
const TIGHT_CULL = /^town-(q\d|block-|back-|scape-|ring-|north-stone)/;
import { BACK_NORTH_LIGHTS, buildTownBackdrop, townLandGeometry } from './townBackdrop3d.ts';
import { buildOuterRing, ringOn } from './outerRing3d.ts';
import { buildNorthWall, buildTownWall, type WallPlan } from './townWall3d.ts';
import { CastleKit, STUMP_H, stumpOnly } from './castleKit3d.ts';
import { smithChimney } from './stallMarks.ts';
import { createTownSmoke } from './townSmoke3d.ts';
import { createTownWater } from './townWater3d.ts';
import { townDarkNow } from './townNight3d.ts';
import { buildFountain, plazaBench } from './fountain3d.ts';
import { buildCastleFront, castleFires, castleWallGaps, WING } from './castleFront3d.ts';
import { arrowBoard, lanternPost, tileRoof, timberPost, WOOD, WOOD_LIGHT } from './streetPieces3d.ts';
import { cone, tube } from './townPieces3d.ts';
import { bakeTodayBoard, TODAY_BOARD_LAMP } from './squareBoard3d.ts';
import { seasonLeaf, seasonOfPage, seasonTint, setTownSeason } from './townSeason3d.ts';

/** The wall's height and the merlons on top (world units). */
const WALL_H = 3.0;

/** A side-exit post with an arrow board (TOWN MAP: the west and east roads, for later). */
export function exitPost(p: THREE.Object3D, x: number, z: number, dir: 1 | -1): void {
  timberPost(p, x, z, 1.72);
  arrowBoard(p, 0.78, 0.32, x, 1.4, z, dir > 0 ? 0 : Math.PI);
}

/** L2e: the park road's mark on its exit board (both faces): a cream patch with a green crown on a brown trunk. */
function parkSign(p: THREE.Object3D, x: number, z: number, dir: 1 | -1): void {
  box(p, 0.42, 0.26, 0.08, 'cream', x + dir * 0.22, 1.27, z, 0);
  box(p, 0.05, 0.1, 0.1, 'walnut', x + dir * 0.22, 1.29, z, 0);
  box(p, 0.2, 0.13, 0.1, 'green', x + dir * 0.22, 1.37, z, 0);
}

/** The notice board (CS2 fills it): two posts, a board with papers, a little roof. MARKET M1: it stands free, so its BACK carries papers
 * too (a flat thing in the open has no bare side). */
export function noticeBoard(p: THREE.Object3D, x: number, z: number): void {
  for (const sx of [-0.85, 0.85]) timberPost(p, x + sx, z, 1.94, 0.15, 0.32);
  painted(box(p, 1.65, 1.05, 0.08, WOOD_LIGHT, x, 0.75, z + 0.02, 0), 'planks');
  for (const y of [0.68, 1.78]) painted(box(p, 1.72, 0.1, 0.12, WOOD, x, y, z + 0.02, 0), 'planks');
  tileRoof(p, 2.1, 0.36, 0.55, x, 2.18, z);
  const papers: [number, number, number, number, PaletteName][] = [[-0.5, 1.2, 0.4, 0.42, 'cream'], [0.02, 1.32, 0.36, 0.34, 'butter'], [0.5, 1.15, 0.38, 0.46, 'cream'], [-0.2, 0.86, 0.46, 0.28, 'sand'], [0.38, 0.84, 0.3, 0.26, 'white']];
  for (const [dx, y, w, h, c] of papers) {
    plate(p, w, h, c, x + dx, y, z + 0.07);
    plate(p, 0.05, 0.05, 'red', x + dx, y + h - 0.08, z + 0.08);
  }
  for (const [dx, y, w, h, c] of papers.slice(0, 3)) {
    plate(p, w, h, c, x - dx, y, z - 0.03).rotation.y = Math.PI;
    plate(p, 0.05, 0.05, 'red', x - dx, y + h - 0.08, z - 0.04).rotation.y = Math.PI;
  }
}

/** A street lantern (its glass bakes into the glow mesh). Low-poly on purpose.
 * 24 DEC (street sheet): a timber post on a fieldstone foot with an arm, the lantern hanging from it in the middle of the cell (streetPieces3d.ts). */
export function lampPost(p: THREE.Object3D, x: number, z: number, banner: LampBanner | null = null, _snow = false): void {
  lanternPost(p, x, z, mat('gold', 1.6));
  // The banner hangs from the post, beside the lantern.
  const bz = z - 0.3;
  // TM2: a small SEASONAL cloth on an arm (shared townLook.ts lampBanner: the plain town cycles three cloths; a festival hangs its own from
  // squareFestivals.json). SQ1: only the plaza's 8 lamps carry one. PLAIN (owner 24 Dec: no crest, star or snow mark on anything): the cloth and
  // its hem over the arm, plates on both faces (the arm a 4-sided tube).
  if (banner) {
    const arm = tube(p, 0.025, 0.025, 0.5, 'dusk', 0, 0, 0, 4);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(x + 0.25, 1.87, bz);
    for (const s of [1, -1]) {
      const face = (pw: number, ph: number, y: number, tone: PaletteName, lift: number): void => {
        const m = plate(p, pw, ph, tone, x + 0.35, y, bz + s * lift);
        if (s < 0) m.rotation.y = Math.PI;
      };
      face(0.4, 0.7, 1.1, banner.cloth, 0.008);
      face(0.42, 0.08, 1.7, banner.band, 0.016);
    }
  }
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
export function flowerBed(p: THREE.Object3D, x: number, z: number, cw: number, cd: number, seed: number, snow = false): void {
  const w = cw - 0.2;
  const d = cd - 0.2;
  box(p, w, 0.14, d, 'walnut', x, 0, z, 0);
  box(p, w - 0.12, 0.04, d - 0.12, snow ? 'white' : 'oak', x, 0.14, z, 0);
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
  // MIDWINTER BUDGET 19 DEC: under snow the bed is a white blanket inside its fence (as the plaza tubs' foot beds already were).
  if (snow) return;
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
  // 24 DEC: the town's own material, so the sign opens round the player with the wall it hangs on.
  const m = natureMaterial();
  Object.assign(m, { map: tex, roughness: 0.7, vertexColors: false });
  m.userData.ownTexture = true;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.41), m);
  mesh.rotation.x = -0.12;
  return mesh;
}

/** Parts the glow triangles that stand on the castle side (z < 1) above a low wall from the rest. */
function splitGlow(geo: THREE.BufferGeometry | null): [THREE.BufferGeometry | null, THREE.BufferGeometry | null] {
  if (!geo) return [null, null];
  const names = Object.keys(geo.attributes);
  const pos = geo.getAttribute('position');
  const pick: [number[], number[]] = [[], []];
  for (let i = 0; i + 2 < pos.count; i += 3) {
    // The braziers by the gate stand a step farther out.
    const [z, y] = [pos.getZ(i), pos.getY(i)];
    const gate = z < 2.2 && y > 1.3 && Math.abs(pos.getX(i) - SQUARE_W / 2) < 6;
    pick[(z < 1 && y > 0.55) || gate ? 1 : 0].push(i, i + 1, i + 2);
  }
  const cut = (ids: number[]): THREE.BufferGeometry | null => {
    if (ids.length === 0) return null;
    const out = new THREE.BufferGeometry();
    for (const n of names) {
      const a = geo.getAttribute(n);
      const v = new Float32Array(ids.length * a.itemSize);
      ids.forEach((id, k) => {
        for (let c = 0; c < a.itemSize; c++) v[k * a.itemSize + c] = a.getComponent(id, c);
      });
      out.setAttribute(n, new THREE.BufferAttribute(v, a.itemSize));
    }
    out.computeBoundingSphere();
    return out;
  };
  const res: [THREE.BufferGeometry | null, THREE.BufferGeometry | null] = [cut(pick[0]), cut(pick[1])];
  geo.dispose();
  return res;
}

/** CALM TOWN (23 Dec): the lightest a snowy surface may be: a blue-white under the snowy town's full light (townGrade.ts), so a
 * doll is lighter than the snow it stands on. Linear, as the vertex colours are. */
const SNOW_TOP = new THREE.Color(hex('silver')).lerp(new THREE.Color(hex('steel')), 0.14);
/** The darkest parts (black timber, iron, plum shade) go toward this shade, the more the darker they are; from DARK_END up nothing changes. */
const DARK_LIFT = new THREE.Color(hex('slate'));
const DARK_END = 0.1;
const DARK_MIX = 0.6;
/** Full white roofs beside near-black timber made the square twice as contrasty as it needs to be: brings both ends of the town's vertex
 * colours together, so stalls and dolls (not touched) stand out. Colours only, once per built mesh: 0 triangles, 0 draw calls. */
export function calmTown(root: THREE.Object3D, snowy: boolean): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.material === bakedGlow) return;
    const col = (o.geometry as THREE.BufferGeometry).getAttribute('color') as THREE.BufferAttribute | undefined;
    if (!col) return;
    for (let i = 0; i < col.count; i++) {
      const [r, g, b] = [col.getX(i), col.getY(i), col.getZ(i)];
      const lum = 0.21 * r + 0.72 * g + 0.07 * b;
      if (lum < DARK_END) {
        const k = DARK_MIX * (1 - lum / DARK_END);
        col.setXYZ(i, r + (DARK_LIFT.r - r) * k, g + (DARK_LIFT.g - g) * k, b + (DARK_LIFT.b - b) * k);
      } else if (snowy && Math.min(r, g, b) > 0.42) col.setXYZ(i, Math.min(r, SNOW_TOP.r), Math.min(g, SNOW_TOP.g), Math.min(b, SNOW_TOP.b));
    }
    col.needsUpdate = true;
  });
}

export function buildSquareWorld(room: Room): World {
  const group = new THREE.Group();
  // W1a BIG WORLD (?world=big): the big room also holds the walked roads (shared townRoads.ts); the town itself is always SQUARE_W x
  // SQUARE_H cells, the roads are the outer ring's own (ringPlan.ts ROADS), so the town is built at its own size.
  const cols = Math.min(SQUARE_W, Math.round(room.w / BUILD_CELL));
  const rows = Math.min(SQUARE_H, Math.round(room.h / BUILD_CELL));
  const w = (cols * BUILD_CELL) / U;
  const h = (rows * BUILD_CELL) / U;
  const midX = w / 2;
  // W1b (big only, shared tapstraat.ts): the Tapstraat runs on under the Tappoort (the Watch house keeps its north rows), two props move aside.
  const big = room.shape === BIG_SQUARE_SHAPE;
  const scene = squareScene(big);
  const buildings = big ? tapBuildings(TOWN.buildings) : TOWN.buildings;
  const tapGate = big ? tapGatePassage(TOWN.buildings) : null;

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
  const paths = big ? [{ pts: TAPSTRAAT.street.slice(TAPSTRAAT.doorAt), w: 2.2 }] : null;
  const groundMat = new THREE.MeshStandardMaterial({ map: townGroundTexture(cols, rows, { snow: snowy, ...(leaves ? { leaves } : {}), ...(paths ? { paths } : {}) }), roughness: 0.95 });
  groundMat.userData.ownTexture = true; // roomView frees it with the world
  const ground = new THREE.Mesh(townGroundGeometry(cols, rows, canalHole), groundMat);
  ground.receiveShadow = true;
  group.add(ground);

  // Everything static goes into one template, then is baked.
  const t = new THREE.Group();
  // SQ4 CASTLE FRONT (castleFront3d.ts): the gatehouse at the north exit, the keep behind it and the Grand Hotel door as the castle's guest
  // wing (square.hotelDoor); the wall's own merlons leave room for them.
  const front = { gateX: TOWN.exits.find((e) => e.id === 'north')?.col ?? midX, doorX: SQUARE_HOTEL_DOOR.col + SQUARE_HOTEL_DOOR.w / 2, doorW: SQUARE_HOTEL_DOOR.w, wallH: WALL_H, snow: snowy };
  // CS-1 TOWN WALL (townWall3d.ts, 18 Dec): the whole town wall (castle curtain, south wall with its gatehouse at the arch, side walls with
  // gate piers, interval and corner towers) in one ashlar look: the bodies are ONE textured mesh, the small pieces bake with the town.
  const sideExits = TOWN.exits.filter((x) => x.dir === 'left' || x.dir === 'right').map((x) => ({ dir: x.dir as 'left' | 'right', row: x.row }));
  if (tapGate) sideExits.push({ dir: 'right', row: (tapGate.r0 + tapGate.r1 + 1) / 2 }); // W1b: the east wall opens behind the Tappoort
  const outCells = [...canalCells()].map((k) => k.split(',').map(Number) as [number, number]).filter(([, r]) => r === h - 1).map(([c]) => c);
  // 29 DEC: the castle and its curtain stand in the castle's own stones (castleKit3d.ts), four meshes that are each culled alone (measured: gate and east wall in one saves a draw call); the low wall is another.
  const canalGate = TOWN.canal?.gate ? ([TOWN.canal.gate.col + TOWN.canal.w / 2, TOWN.canal.w / 2 - 0.12] as const) : null;
  const wallPlan: WallPlan = {
    w, h, northH: WALL_H, northGaps: castleWallGaps(front), sideExits, archL: SQUARE_ARCH_COL - 1, archR: SQUARE_ARCH_COL + 1,
    canalOut: outCells.length > 0 ? [Math.min(...outCells), Math.max(...outCells) + 1] : null,
    waterGate: canalGate, wallTowers: [5.5, w - 8.5], snow: snowy,
  };
  const wallMesh = buildTownWall(t, wallPlan);
  const stones = { west: new CastleKit(snowy), gate: new CastleKit(snowy), keep: new CastleKit(snowy), outer: new CastleKit(snowy) };
  buildNorthWall(t, { west: stones.west, east: stones.gate, outer: stones.outer }, wallPlan);
  buildCastleFront(t, stones.gate, stones.keep, front);
  // The arrow-board posts at the side roads (roads for later).
  for (const e of TOWN.exits.filter((x) => x.dir === 'left' || x.dir === 'right')) {
    const gap0 = e.row - 1.4;
    exitPost(t, e.dir === 'left' ? 0.4 : w - 0.4, gap0 - 0.2, e.dir === 'left' ? -1 : 1);
    // L2e TOWN PARK sign: the park road's board carries a little painted tree on a cream patch (baked: 0 draw calls, 36 tris).
    if (e.to === 'park') parkSign(t, e.dir === 'left' ? 0.4 : w - 0.4, gap0 - 0.2, e.dir === 'left' ? -1 : 1);
  }
  // TM6 / TM9: the canal (sunken water between quay walls), its bridges, the water gate in the castle wall, mooring posts, the wheel's
  // mount; the street props and washing lines of the data (townCanal3d.ts, townProps3d.ts). All baked with the town.
  canalBed(t, snowy);
  canalBridges(t, snowy);
  canalGates(t);
  canalPosts(t);
  wheelMount(t);
  const props = big ? tapProps(TOWN.props) : TOWN.props;
  townProps(t, snowy, props);
  townGreens(t, props, snowy); // VILLAGE 22 DEC: tufts and flowers on the open grass
  const f = fountainRect();
  if (f) buildFountain(t, f, snowy);
  // ALL open water (the canal, the fountain's basin, bowl and falls) is ONE animated mesh; in a snowy festival the canal is painted ice (townIce3d.ts), the fountain's is baked.
  const water = snowy ? null : createTownWater(f ? { x: f.c + f.w / 2, z: f.r + f.h / 2 } : null);
  if (water) group.add(water.mesh);
  const ice = snowy ? createTownIce(WATER_Y) : null;
  if (ice) group.add(ice);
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
      // MARKET M1: the posting barrel stands in this lamp's cell (its own lantern is the light); no post is drawn here.
      if (Math.floor(x) === TODAY_BOARD_LAMP.col && Math.floor(z) === TODAY_BOARD_LAMP.row) {
        continue;
      }
      lamps.push({ x, z });
      // SQ1: only the plaza's lamps carry a banner (they frame the fountain); the street lamps stay plain.
      lampPost(t, x, z, onPlaza(Math.floor(x), Math.floor(z)) ? seasonBanner(fest, banners++) : null, snowy);
    } else if (it.typeId === 'square_bed') flowerBed(t, it.x / U, (it.y - BUILD_CELL) / U, 3, 2, Math.round(it.x), snowy);
    else if (it.typeId === 'square_bed_long') flowerBed(t, it.x / U, (it.y - BUILD_CELL / 2) / U, 6, 1, Math.round(it.x), snowy);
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
  const fronts = [stones.west.mesh('town-north-stone-west', true), stones.gate.mesh('town-north-stone-gate', true)];
  group.add(wallMesh, ...fronts);
  const behind = [stones.keep.mesh('town-north-stone-keep', true), stones.outer.mesh('town-north-stone-outer', true)];
  group.add(...behind);
  // TM7 REAL HOUSES (townHouses3d.ts): every BLOCK of houses is ONE baked mesh with its own material, culled on its own, and it fades
  // when one of its houses hides the avatar (townFade3d.ts). Lit windows go to the town's one glow mesh.
  // W1b: the big world's gate house is shorter; its look is made from its own (shorter) footprint.
  const looks = big ? buildings.map((b, i) => facadeLook(b, i)) : townFacades();
  const blocks: FadeBlock[] = [];
  const blockGlow: { block: FadeBlock; geo: THREE.BufferGeometry }[] = [];
  for (const [id, list] of townBlocks(buildings)) {
    const bt = new THREE.Group();
    for (const i of list) houseFacade(bt, buildings[i]!, looks[i]!, snowy);
    const bb = bakeParts(bakeHide(bt, 'down'));
    freeTemplate(bt);
    const geo = joinBaked(bb.solid.map((x) => x.geo));
    if (!geo) continue;
    geo.computeBoundingSphere();
    const material = natureMaterial(); // the block fade shows you; clone() would lose the paint
    material.shadowSide = THREE.DoubleSide; // the roofs are plates: let them cast their shadow too
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = `town-block-${id}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    const block: FadeBlock = { id, mesh, material, boxes: list.map((i) => houseBounds(buildings[i]!)), v: 1, hiding: false };
    blocks.push(block);
    if (bb.glow) blockGlow.push({ block, geo: bb.glow });
  }
  // W1b: the Tappoort, the road out to the land bridge and what stands along it: ONE baked mesh, big world only.
  if (big) {
    const tt = new THREE.Group();
    buildTapstraat(tt, snowy);
    const tb = bakeParts(bakeHide(tt, 'down'));
    freeTemplate(tt);
    tb.glow?.dispose();
    const geo = joinBaked(tb.solid.map((x) => x.geo));
    if (geo) {
      geo.computeBoundingSphere();
      const tap = new THREE.Mesh(geo, bakedSolid);
      tap.name = 'town-back-tapstraat';
      tap.castShadow = true;
      tap.receiveShadow = true;
      group.add(tap);
    }
  }
  // VILLAGE 22 DEC: the wood round the walls, one baked mesh a stretch (each culled on its own).
  for (let i = 0; i < FOREST_PARTS; i++) {
    const ft = new THREE.Group();
    townForest(ft, w, h, i, snowy);
    const fb = bakeParts(bakeHide(ft, 'down'));
    freeTemplate(ft);
    const geo = joinBaked(fb.solid.map((x) => x.geo));
    if (!geo) continue;
    geo.computeBoundingSphere();
    const wood = new THREE.Mesh(geo, bakedSolid);
    wood.name = `town-scape-forest-${i}`;
    wood.castShadow = false; // its foot blots do (a second pass over a whole wood is too dear on a phone)
    wood.receiveShadow = true;
    group.add(wood);
  }
  const baked = bakeParts(bakeHide(t, 'down')); // 24 DEC: no underside is ever seen from the town camera
  freeTemplate(t);
  const town = splitTown(baked.solid, w, h);
  // The land joins the outskirts mesh (both are always in view and cast no shadow): one draw call less.
  // CS-1: with the outer ring the land is the ring's own meadow (ringCoast3d.ts).
  town[OUTSKIRTS] = joinBaked([...(town[OUTSKIRTS] ? [town[OUTSKIRTS]!] : []), ...(ring ? [] : [townLandGeometry(w, h, snowy)])]);
  town[OUTSKIRTS]?.computeBoundingSphere();
  town.forEach((geo, q) => {
    if (!geo) return;
    // The castle side sinks while you look from behind it (paint3d.ts): the northern parts, the long pieces and the outskirts.
    const solid = new THREE.Mesh(geo, q < TOWN_COLS || q >= OUTSKIRTS ? bakedNorth : bakedSolid);
    solid.name = q === OUTSKIRTS ? 'town-outskirts' : q === LONG ? 'town-long' : `town-q${q}`;
    solid.castShadow = q !== OUTSKIRTS; // the keep's shadow falls behind the wall, away from the town
    solid.receiveShadow = true;
    group.add(solid);
  });
  // The castle front's own lights are a mesh apart: they go out of sight with the castle when you look from behind it.
  const [townGlow, castleGlow] = splitGlow(baked.glow);
  // One mesh still (one draw call): aGone lets each house block's own stretch fade with its house (townFade3d.ts).
  let at = townGlow?.getAttribute('position').count ?? 0;
  for (const { block, geo } of blockGlow) {
    const count = geo.getAttribute('position').count;
    block.glow = { gone: null!, start: at, count };
    at += count;
  }
  const glow = joinBaked([...(townGlow ? [townGlow] : []), ...blockGlow.map((g) => g.geo)]);
  if (glow) {
    const gone = new THREE.BufferAttribute(new Float32Array(at), 1);
    glow.setAttribute('aGone', gone);
    for (const { block } of blockGlow) block.glow!.gone = gone;
  }
  if (glow) group.add(Object.assign(new THREE.Mesh(glow, bakedGlow), { name: 'town-glow' }));
  const northGlow = castleGlow ? Object.assign(new THREE.Mesh(castleGlow, bakedGlow), { name: 'town-castle-lights' }) : null;
  if (northGlow) group.add(northGlow);
  /** Every light of the castle side: it goes out of sight with the walls it hangs on. */
  const northLights = [northGlow, group.getObjectByName(BACK_NORTH_LIGHTS)].filter((o) => o != null);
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
      wheel = new THREE.Mesh(geo, bakedPlain);
      wheel.name = 'town-wheel';
      wheel.position.set(wp.x, wp.y, wp.z);
      wheel.castShadow = true;
      group.add(wheel);
    }
  }

  // VILLAGE 22 DEC: the windmill's sails, one small baked mesh turning on its axle (still under reduced motion).
  let sails: THREE.Mesh | null = null;
  const sp = sailsPose(buildings);
  if (sp) {
    const st = new THREE.Group();
    windmillSails(st);
    const sb = bakeParts(st);
    freeTemplate(st);
    const geo = joinBaked(sb.solid.map((x) => x.geo));
    if (geo) {
      geo.computeBoundingSphere();
      sails = new THREE.Mesh(geo, bakedPlain);
      sails.name = 'town-sails';
      sails.position.set(sp.x, sp.y, sp.z);
      sails.rotation.set(0, sp.yaw, 0, 'YXZ');
      sails.castShadow = true;
      group.add(sails);
    }
  }

  // TM2: chimney smoke, ONE instanced mesh for the whole town (townSmoke3d.ts: still under reduced motion, hidden on Low quality).
  const smoke = createTownSmoke([...townChimneys(), ...smithChimney()]);
  group.add(smoke.mesh);

  // The hotel's sign over the door: one small texture, one plane.
  const sign = hotelSign();
  sign.position.set(front.doorX, 3.05, WING.front + WING.bay + 0.13);
  group.add(sign);

  calmTown(group, snowy);
  // After calmTown: the flame's picture is shared by every fire in the game.
  const fires = castleFires(front.gateX);
  group.add(fires);

  // SQ3 BUDGET ROOM: the static parts (town parts, house blocks, backdrop sides, landscape sides) get the tight box cull (squareCull.ts).
  const boxCull = new BoxCull();
  for (const o of group.children) if (TIGHT_CULL.test(o.name)) boxCull.add(o);
  setTownCull(boxCull);

  let sink = 7.5;
  setNearCut(99);
  return {
    openAir: true, // 24 DEC: the tavern's three ceiling lamps burned on over the north-west of the town (a yellow patch by day, orange at night)
    group,
    floor: [ground],
    windowGlass: new THREE.MeshStandardMaterial(),
    cull(camera: THREE.Camera) {
      camera.updateMatrixWorld();
      boxCull.apply(frustumOf(camera));
      ring?.afterCull();
      for (const m of fronts) stumpOnly(m, sink < 0.6);
      if (sink < 0.6) for (const m of behind) m.visible = false; // sunk below the ground: nothing of it is left to draw
    },
    cutaway(camX: number, camZ: number, dt: number) {
      const len = Math.hypot(camX, camZ) || 1;
      stepTownFade(blocks, { x: camX / len, z: camZ / len }, dt);
      // CLEAR SIGHT (22 Dec): the castle side sinks to a low wall while the camera is behind it.
      const want = camZ / len < -0.25 ? STUMP_H : 7.5;
      sink += (want - sink) * (reducedMotion() ? 1 : 1 - Math.exp(-dt * 6));
      setNearCut(sink > 7.3 ? 99 : sink);
      sign.visible = sink > 3.4;
      fires.visible = sink > 2.4;
      for (const o of northLights) o.visible = sink > 3.4;
    },
    animate(tt: number) {
      smoke.update(tt);
      ring?.animate(tt);
      if (wheel && !reducedMotion()) wheel.rotation.x = tt * 0.45;
      if (sails && !reducedMotion()) sails.rotation.z = tt * 0.5;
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
