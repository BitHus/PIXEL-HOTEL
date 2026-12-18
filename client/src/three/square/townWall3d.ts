// CS-1 TOWN WALL (owner 18 Dec, ROADMAP CS-1 "wall upgrade remains"): the town wall round the castle square as ONE proper medieval wall.
// LOOK ONLY: every face stands where the old wall stood (inner faces on the town's edge, nothing reaches into a walkable cell), so walking,
// collision, exits, rules and saves are untouched; the canal's water gates and the water are not touched either.
// - The STONE is one small canvas texture (16 texels a unit, the city ground's density, townGround3d.ts): ashlar in running bond, courses of
//   half a unit, steel stones (a fifth silver) on slate joints with a lit top row, the same calm language as the paving. The wall BODIES (north curtain,
//   south and side walls, their plinths and wall walks, every tower body) are ONE textured mesh (one draw call, a few hundred triangles):
//   long, flat faces cost 2 triangles however many stones they show.
// - The small pieces (merlons, arrow slits, the gate's arch stones, pyramid roofs, snow caps) go into the town's baked template, so they
//   bin into the quadrant meshes and are culled with them (squareQuadrants.ts).
// - One profile for the three low sides (south and both side walls: body, a darker plinth outside, a wall walk, merlons at an even beat),
//   square interval towers that stand OUT of the wall (never into the town), square corner towers and a gatehouse at the south arch with
//   pyramid roofs in the plum of the castle's round towers, gate piers at the side roads. Midwinter: snow on every walk, merlon and roof.
// Original code-built art, palette colours only. No rules here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hex, mat } from '../kit.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { cone, plate, shell } from './townPieces3d.ts';

/** Texels per world unit (the city ground has 16 a cell). */
const PX = 16;
/** The stone tile: 4 units along the wall, 2 units up (4 courses). */
const TILE_W = 4;
const TILE_H = 2;
/** One course is half a unit high; stones are 1 unit long, now and then 1.5 or 0.5. */
const COURSE = 8;

/** The low walls' profile (south and both sides): body height, plinth, the wall walk, merlons. */
export const LOW = { h: 1.6, plinthH: 0.42, plinthOut: 0.07, walkH: 0.14, walkOut: 0.07, merlonW: 0.56, merlonH: 0.44, beat: 1.5 } as const;
/** Interval towers on the low walls: width along the wall, how far they stand out, body height. */
export const TOWER = { w: 1.5, out: 0.85, h: 2.45 } as const;
/** The corner and gate towers: width, body height, roof height. */
export const KEEP_TOWER = { w: 1.7, h: 2.75, roofH: 1.5 } as const;
/** The gatehouse towers at the south arch stand higher (the round head springs at 1.9, over every head). */
const GATE_H = 3.35;

/** Where the wall stands (world units; the town is w x h cells, x right, z down). */
export interface WallPlan {
  w: number;
  h: number;
  /** The north (castle) wall's height and the x ranges its merlons leave out (the castle front stands there). */
  northH: number;
  northGaps: readonly (readonly [number, number])[];
  /** The side roads: which side and the middle row of the gap. */
  sideExits: readonly { dir: 'left' | 'right'; row: number }[];
  /** The south arch: the x of its two inner edges. */
  archL: number;
  archR: number;
  /** The x range where the canal leaves through the south wall (no plinth or tower there), or null. */
  canalOut: readonly [number, number] | null;
  snow: boolean;
}

// ---- The stone texture --------------------------------------------------------------------------------------------------------------

/** The stone lengths of one course (texels), summing to the tile's width; a hash of the course picks them. */
export function courseStones(course: number): number[] {
  const total = TILE_W * PX;
  const out: number[] = [];
  let used = 0;
  let i = 0;
  while (used < total) {
    const r = hash2(i, course, 41);
    let len = r < 0.16 ? 24 : r < 0.24 ? 8 : 16;
    if (used + len > total) len = total - used;
    out.push(len);
    used += len;
    i++;
  }
  return out;
}

/** The ashlar tile on a canvas (palette colours only, no smoothing). Exported for the sheet tools. */
export function drawWallStones(g: CanvasRenderingContext2D): void {
  const W = TILE_W * PX;
  const H = TILE_H * PX;
  g.fillStyle = hex('slate');
  g.fillRect(0, 0, W, H);
  const rows = H / COURSE;
  for (let row = 0; row < rows; row++) {
    const y = row * COURSE;
    let x = row % 2 ? 8 : 0; // running bond: half a stone on every other course
    courseStones(row).forEach((len, k) => {
      const r = hash2(k, row, 23);
      const tone = r < 0.2 ? 'silver' : 'steel'; // two calm tones (a darker third read as holes in the wall)
      // The stone face (its joint is its left column and top row), wrapped round the tile so it repeats without a seam.
      const face = (fx: number, fw: number): void => {
        g.fillStyle = hex(tone);
        g.fillRect(fx, y + 1, fw, COURSE - 1);
        g.fillStyle = 'rgba(255,246,224,0.2)';
        g.fillRect(fx, y + 1, fw, 1);
        g.fillStyle = 'rgba(24,20,37,0.16)';
        g.fillRect(fx, y + COURSE - 1, fw, 1);
      };
      const a = (x + 1) % W;
      const fw = len - 1;
      if (a + fw <= W) face(a, fw);
      else {
        face(a, W - a);
        face(0, fw - (W - a));
      }
      x = (x + len) % W;
    });
  }
}

function stoneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = TILE_W * PX;
  canvas.height = TILE_H * PX;
  const g = canvas.getContext('2d');
  if (g) drawWallStones(g);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// ---- The textured bodies ------------------------------------------------------------------------------------------------------------

/** Box faces (BoxGeometry order): +x, -x, +y, -y, +z, -z. */
const PX_ = 0;
const NX = 1;
const PY = 2;
const PZ = 4;
const NZ = 5;
const OPEN = [PX_, NX, PY, PZ, NZ] as const;

/** One stone slab from (x0, y0, z0) to (x1, y1, z1) with only the faces `keep`; UVs in world units (the stones line up on every face and
 * every wall), `shade` darkens or lightens the stone (vertex colour). */
function slab(list: THREE.BufferGeometry[], x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, keep: readonly number[], shade = 1): void {
  if (x1 - x0 < 0.01 || y1 - y0 < 0.01 || z1 - z0 < 0.01) return;
  const full = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed();
  full.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const pos = full.getAttribute('position').array as Float32Array;
  const nor = full.getAttribute('normal').array as Float32Array;
  const n = keep.length * 6;
  const p = new Float32Array(n * 3);
  const nn = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const col = new Float32Array(n * 3);
  keep.forEach((f, k) => {
    p.set(pos.subarray(f * 18, f * 18 + 18), k * 18);
    nn.set(nor.subarray(f * 18, f * 18 + 18), k * 18);
  });
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!];
    const [ax, ay] = [Math.abs(nn[i * 3]!), Math.abs(nn[i * 3 + 1]!)];
    // Sides run their stones along z, fronts along x, tops lie flat (x, z).
    uv[i * 2] = (ax > 0.5 ? z : x) / TILE_W;
    uv[i * 2 + 1] = (ay > 0.5 ? z : y) / TILE_H;
    // The tops catch a little more light; the plinth and any shade below 1 sit a step darker.
    const s = ay > 0.5 ? shade * 1.12 : shade;
    col.set([s, s, s], i * 3);
  }
  full.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  list.push(g);
}

// ---- The small pieces (baked with the town) -----------------------------------------------------------------------------------------

/** A merlon (an open-bottomed block) with a snow cap in midwinter. */
function merlon(t: THREE.Object3D, x: number, y: number, z: number, w: number, d: number, h: number, snow: boolean): void {
  shell(t, w, h, d, 'steel', x, y, z);
  if (snow) plate(t, w + 0.04, d + 0.04, 'white', x, y + h + 0.012, z, 'y');
}

/** An arrow slit on a face: a dark plate (face 'z' = +z, rotated for the others). */
function slit(t: THREE.Object3D, x: number, y: number, z: number, face: 'z' | '-z' | 'x+' | 'x-'): void {
  const m = plate(t, 0.1, 0.42, 'ink', x, y, z, face === 'x+' || face === 'x-' ? face : 'z');
  if (face === '-z') m.rotation.y = Math.PI;
}

/** A row of merlons along x (z fixed) or along z (x fixed) from a to b at an even beat, skipping the ranges in `skip`. */
function merlonRow(t: THREE.Object3D, axis: 'x' | 'z', a: number, b: number, fixed: number, y: number, depth: number, skip: readonly (readonly [number, number])[], snow: boolean): void {
  const n = Math.max(1, Math.floor((b - a - LOW.merlonW) / LOW.beat) + 1);
  const start = (a + b) / 2 - ((n - 1) * LOW.beat) / 2;
  for (let i = 0; i < n; i++) {
    const c = start + i * LOW.beat;
    if (skip.some(([s0, s1]) => c + LOW.merlonW / 2 > s0 && c - LOW.merlonW / 2 < s1)) continue;
    if (axis === 'x') merlon(t, c, y, fixed, LOW.merlonW, depth, LOW.merlonH, snow);
    else merlon(t, fixed, y, c, depth, LOW.merlonW, LOW.merlonH, snow);
  }
}

/** A pyramid roof on a square tower (plum like the castle's round towers; snow-white in midwinter) with a small finial. */
function pyramid(t: THREE.Object3D, x: number, y: number, z: number, half: number, h: number, snow: boolean): void {
  cone(t, half * Math.SQRT2, h, snow ? 'white' : 'plum', x, y, z, 4);
  cone(t, 0.07, 0.34, 'gold', x, y + h - 0.04, z, 4);
}

// ---- The wall -----------------------------------------------------------------------------------------------------------------------

/** Builds the town wall: the small pieces go into `t` (the town's baked template), the bodies come back as ONE textured mesh. */
export function buildTownWall(t: THREE.Object3D, plan: WallPlan): THREE.Mesh {
  const { w, h, snow } = plan;
  const bodies: THREE.BufferGeometry[] = [];
  const top = LOW.h + LOW.walkH;
  const dark = 0.78;

  // THE NORTH CURTAIN (the castle's own wall: as high and deep as before, the round towers at its ends stay): one body, a darker plinth
  // on its yard side, the wall walk. The town side keeps its face flush (the water gate and the castle front stand against it).
  const nz0 = -0.95;
  const nz1 = -0.05;
  slab(bodies, -3, w + 3, 0, plan.northH, nz0, nz1, [PY, PZ, NZ]);
  slab(bodies, -3, w + 3, 0, 0.5, nz0 - 0.08, nz0, [PY, NZ], dark);
  slab(bodies, -3.05, w + 3.05, plan.northH, plan.northH + 0.16, nz0 - 0.12, nz1 + 0.1, OPEN);
  for (let x = -2.75; x < w + 3; x += 1.5) {
    if (plan.northGaps.some(([a, b]) => x + 0.3 > a && x - 0.3 < b)) continue;
    merlon(t, x, plan.northH + 0.16, -0.5, 0.6, 0.8, 0.5, snow);
  }

  // THE SOUTH WALL: two runs either side of the gatehouse, ending inside the corner towers; interval towers outside, clear of the canal.
  const sz0 = h + 0.05;
  const sz1 = h + 0.75;
  const corner = KEEP_TOWER.w;
  const gl = [plan.archL - KEEP_TOWER.w + 0.05, plan.archL + 0.05] as const;
  const gr = [plan.archR - 0.05, plan.archR + KEEP_TOWER.w - 0.05] as const;
  const canal = plan.canalOut;
  const southTowers: number[] = [];
  for (const [a, b] of [[0, gl[0]], [gr[1], w]] as const) {
    const mid = (a + b) / 2;
    if (!canal || mid + TOWER.w < canal[0] - 0.3 || mid - TOWER.w > canal[1] + 0.3) southTowers.push(mid);
    else southTowers.push(canal[1] + 0.3 + TOWER.w / 2 + (b - canal[1]) / 3);
  }
  const towerSkip = (list: readonly number[]): (readonly [number, number])[] => list.map((x) => [x - TOWER.w / 2 - 0.1, x + TOWER.w / 2 + 0.1] as const);
  for (const [a, b, m0, m1] of [[-corner + 0.3, gl[0] + 0.2, 0.3, gl[0] - 0.1], [gr[1] - 0.2, w + corner - 0.3, gr[1] + 0.1, w - 0.3]] as const) {
    slab(bodies, a, b, 0, LOW.h, sz0, sz1, [PY, PZ, NZ]);
    // The plinth outside, cut where the canal leaves.
    const cuts: [number, number][] = canal && canal[1] > a && canal[0] < b ? [[a, canal[0] - 0.1], [canal[1] + 0.1, b]] : [[a, b]];
    for (const [c0, c1] of cuts) slab(bodies, c0, c1, 0, LOW.plinthH, sz1, sz1 + LOW.plinthOut, [PY, PZ, PX_, NX], dark);
    slab(bodies, a, b, LOW.h, top, sz0 - LOW.walkOut, sz1 + LOW.walkOut, [PY, PZ, NZ]);
    merlonRow(t, 'x', m0, m1, (sz0 + sz1) / 2, top, 0.6, towerSkip(southTowers), snow);
    if (snow) plate(t, b - a, sz1 - sz0 + 0.1, 'white', (a + b) / 2, top + 0.012, (sz0 + sz1) / 2, 'y');
  }
  for (const x of southTowers) intervalTower(bodies, t, x, sz0, 'south', snow);

  // THE SIDE WALLS: the same profile, open at the side roads (gate piers there), interval towers outside. Nothing reaches past x 0 / w.
  for (const side of ['left', 'right'] as const) {
    const x0 = side === 'left' ? -0.7 : w;
    const x1 = x0 + 0.7;
    const outFace = side === 'left' ? NX : PX_;
    const rows = plan.sideExits.filter((e) => e.dir === side).map((e) => e.row).sort((a, b) => a - b);
    const runs: [number, number][] = [];
    let z = -0.2;
    for (const r of rows) {
      runs.push([z, r - 1.4]);
      z = r + 1.4;
    }
    runs.push([z, h + 0.05]);
    for (const [a, b] of runs) {
      if (b - a < 0.3) continue;
      slab(bodies, x0, x1, 0, LOW.h, a, b, [PY, PX_, NX]);
      const px = side === 'left' ? [x0 - LOW.plinthOut, x0] : [x1, x1 + LOW.plinthOut];
      slab(bodies, px[0]!, px[1]!, 0, LOW.plinthH, a, b, [PY, outFace], dark);
      slab(bodies, x0 - LOW.walkOut, x1 + LOW.walkOut, LOW.h, top, a, b, [PY, PX_, NX]);
      const towerZ = b - a > 9 ? [(a + b) / 2] : [];
      merlonRow(t, 'z', Math.max(a, 1.0) + 0.9, Math.min(b, h) - 0.9, (x0 + x1) / 2, top, 0.6, towerSkip(towerZ), snow);
      for (const q of towerZ) intervalTower(bodies, t, q, side === 'left' ? x0 : x1, side, snow);
      if (snow) plate(t, 0.8, b - a, 'white', (x0 + x1) / 2, top + 0.012, (a + b) / 2, 'y');
    }
    // Gate piers at the road's opening: square, a step higher than the wall, a cap stone (a small stone point, snow in midwinter).
    const pw = 0.85;
    const pc = side === 'left' ? -pw / 2 : w + pw / 2;
    for (const r of rows) {
      for (const z0 of [r - 1.4 - 0.9, r + 1.4]) {
        slab(bodies, pc - pw / 2, pc + pw / 2, 0, 2.15, z0, z0 + 0.9, OPEN);
        shell(t, pw, 0.16, 1.0, 'silver', pc, 2.15, z0 + 0.45);
        if (snow) plate(t, pw + 0.02, 1.02, 'white', pc, 2.32, z0 + 0.45, 'y');
        else cone(t, 0.42, 0.42, 'steel', pc, 2.31, z0 + 0.45, 4);
      }
    }
  }

  // CORNER TOWERS (south-west, south-east): square, roofed, standing out past both walls.
  for (const cx of [-corner / 2, w + corner / 2]) {
    const x0 = cx - corner / 2;
    const x1 = cx + corner / 2;
    const z0 = sz0;
    const z1 = sz0 + corner;
    slab(bodies, x0, x1, 0, KEEP_TOWER.h, z0, z1, OPEN);
    slab(bodies, x0 - 0.08, x1 + 0.08, KEEP_TOWER.h, KEEP_TOWER.h + 0.16, z0 - 0.08, z1 + 0.08, OPEN);
    pyramid(t, cx, KEEP_TOWER.h + 0.16, (z0 + z1) / 2, corner / 2 + 0.08, KEEP_TOWER.roofH, snow);
    slit(t, cx, 1.3, z1 + 0.01, 'z');
    slit(t, cx < 0 ? x0 - 0.01 : x1 + 0.01, 1.3, (z0 + z1) / 2, cx < 0 ? 'x-' : 'x+');
  }

  // THE GATEHOUSE at the south arch: two roofed towers either side of the opening (its full old width), a round head of voussoirs with
  // a keystone over a deep dark tympanum, the wall walk and a merlon over it.
  const gz0 = sz0;
  const gz1 = gz0 + KEEP_TOWER.w; // square, standing out past the wall (its roof keeps clear of the town)
  for (const [x0, x1] of [gl, gr]) {
    slab(bodies, x0, x1, 0, GATE_H, gz0, gz1, OPEN);
    slab(bodies, x0 - 0.08, x1 + 0.08, GATE_H, GATE_H + 0.16, gz0 - 0.08, gz1 + 0.08, OPEN);
    pyramid(t, (x0 + x1) / 2, GATE_H + 0.16, (gz0 + gz1) / 2, (x1 - x0) / 2 + 0.08, KEEP_TOWER.roofH, snow);
    slit(t, (x0 + x1) / 2, 1.5, gz1 + 0.01, 'z');
    slit(t, (x0 + x1) / 2, 1.9, gz0 - 0.01, '-z');
  }
  const mid = (plan.archL + plan.archR) / 2;
  const open = gr[0] - gl[1];
  const spring = 1.9;
  const crown = spring + open / 2;
  slab(bodies, gl[1], gr[0], spring, crown + 0.3, sz0, sz1, [PZ, NZ]);
  slab(bodies, gl[1] - 0.02, gr[0] + 0.02, crown + 0.3, crown + 0.45, sz0 - 0.06, sz1 + 0.06, [PY, PZ, NZ]);
  for (const [z, turn] of [[sz0 - 0.008, true], [sz1 + 0.008, false]] as const) {
    const head = new THREE.Mesh(new THREE.CircleGeometry(open / 2, 6, 0, Math.PI), mat('night'));
    head.position.set(mid, spring, z);
    if (turn) head.rotation.y = Math.PI;
    t.add(head);
  }
  const ring = open / 2 + 0.14;
  for (let k = 0; k <= 6; k++) {
    const a = (Math.PI * k) / 6;
    const key = k === 3;
    const stone = shell(t, key ? 0.34 : 0.28, key ? 0.4 : 0.3, sz1 - sz0 + 0.06, key ? 'silver' : k % 2 ? 'steel' : 'silver', mid + Math.cos(a) * ring, spring - 0.15 + Math.sin(a) * ring, (sz0 + sz1) / 2);
    stone.rotation.z = a - Math.PI / 2;
  }
  merlon(t, mid, crown + 0.45, (sz0 + sz1) / 2, LOW.merlonW, 0.6, LOW.merlonH, snow);
  if (snow) plate(t, open, sz1 - sz0 + 0.1, 'white', mid, crown + 0.462, (sz0 + sz1) / 2, 'y');
  // The castle's crest on the town side over the arch, small: a crimson shield with a gold boss.
  plate(t, 0.36, 0.4, 'crimson', mid, crown + 0.3 - 0.46, sz0 - 0.014).rotation.y = Math.PI;
  plate(t, 0.14, 0.14, 'gold', mid, crown + 0.3 - 0.3, sz0 - 0.016).rotation.y = Math.PI;

  // Snow on the castle wall's walk in midwinter (the low walls have theirs above).
  if (snow) plate(t, w + 6.1, 1.0, 'white', w / 2, plan.northH + 0.172, -0.5, 'y');

  const geo = mergeGeometries(bodies, false)!;
  for (const g of bodies) g.dispose();
  geo.computeBoundingSphere();
  const material = new THREE.MeshStandardMaterial({ map: stoneTexture(), vertexColors: true, roughness: 0.92, metalness: 0 });
  material.userData.ownTexture = true; // roomView frees it with the world
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'town-wall';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** A square interval tower standing OUT of a low wall (its inner face flush with the wall's), a step higher, four corner merlons and a
 * slit facing out and one facing in. `at` = its middle along the wall; `face` = the wall's outer face line. */
function intervalTower(bodies: THREE.BufferGeometry[], t: THREE.Object3D, at: number, face: number, side: 'south' | 'left' | 'right', snow: boolean): void {
  const half = TOWER.w / 2;
  const top = TOWER.h + 0.14;
  const mh = LOW.merlonH;
  let box: [number, number, number, number];
  if (side === 'south') box = [at - half, at + half, face, face + 0.7 + TOWER.out];
  else if (side === 'left') box = [face - TOWER.out, face + 0.7, at - half, at + half];
  else box = [face - 0.7, face + TOWER.out, at - half, at + half];
  const [x0, x1, z0, z1] = box;
  slab(bodies, x0, x1, 0, TOWER.h, z0, z1, OPEN);
  slab(bodies, x0 - 0.06, x1 + 0.06, TOWER.h, top, z0 - 0.06, z1 + 0.06, OPEN);
  for (const [mx, mz] of [[x0 + 0.24, z0 + 0.24], [x1 - 0.24, z0 + 0.24], [x0 + 0.24, z1 - 0.24], [x1 - 0.24, z1 - 0.24]] as const) merlon(t, mx, top, mz, 0.46, 0.46, mh, snow);
  if (snow) plate(t, x1 - x0 + 0.1, z1 - z0 + 0.1, 'white', (x0 + x1) / 2, top + 0.01, (z0 + z1) / 2, 'y');
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  if (side === 'south') {
    slit(t, cx, 1.2, z1 + 0.01, 'z');
    slit(t, cx, 1.75, z0 - 0.01, '-z');
  } else {
    slit(t, side === 'left' ? x0 - 0.01 : x1 + 0.01, 1.2, cz, side === 'left' ? 'x-' : 'x+');
    slit(t, side === 'left' ? x1 + 0.01 : x0 - 0.01, 1.75, cz, side === 'left' ? 'x+' : 'x-');
  }
}
