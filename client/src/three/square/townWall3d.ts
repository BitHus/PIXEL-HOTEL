// CS-1 TOWN WALL, VILLAGE IN NATURE (owner 22 Dec): the wall round the castle town. The castle's own curtain on the north side keeps its height (the
// castle front stands against it; the client lets it sink while you look from behind it: nature/paint3d.ts setNearCut). The other three sides, once a
// tall battlement with towers that filled half the picture at 90 and 180 degrees, are now a LOW MOSSY FIELDSTONE WALL you look over, with uneven cap
// stones, open gate piers at the side roads and a small roofed timber gate with two lanterns at the south arch. LOOK ONLY: every face stands on the
// town's edge or outside it, so walking, exits and rules are untouched. The bodies are ONE painted mesh (stone pattern); the small pieces bake with the
// town. Original code-built art. No rules here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat } from '../kit.ts';
import { natureMaterial, painted, PAT } from '../nature/paint3d.ts';
import { shade as mix } from '../nature/plants3d.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { CASTLE } from './buildingParts3d.ts';
import { cone, plate, poly, shell } from './townPieces3d.ts';
import { gableSnow } from './snowCap3d.ts';

/** The low walls' profile (south and both sides): body height, plinth, the wall walk, merlons. */
export const LOW = { h: 0.62, walkH: 0.13, walkOut: 0.06, merlonW: 0.56 } as const;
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

// ---- The painted bodies ------------------------------------------------------------------------------------------------------------

/** Box faces (BoxGeometry order): +x, -x, +y, -y, +z, -z. */
const PX_ = 0;
const NX = 1;
const PY = 2;
const PZ = 4;
const NZ = 5;
/** Warm grey fieldstone, its mossy top. */
const STONE = mix('silver', 'tan', 0.42);
/** The castle's own cool stone (buildingParts3d.ts CASTLE.stone): its curtain belongs to the gatehouse, not to the village wall. */
const CASTLE_STONE = mix('silver', 'steel', 0.62);
const MOSS = mix('silver', 'green', 0.62);
const OPEN = [PX_, NX, PY, PZ, NZ] as const;

/** One stone slab from (x0, y0, z0) to (x1, y1, z1) with only the faces `keep`; `shade` darkens or lightens the stone; tops carry moss (`moss` 0..1)
 * or snow. */
function slab(list: THREE.BufferGeometry[], x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, keep: readonly number[], shade = 1, top: THREE.Color | null = null, stone = STONE): void {
  if (x1 - x0 < 0.01 || y1 - y0 < 0.01 || z1 - z0 < 0.01) return;
  const full = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed();
  full.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const pos = full.getAttribute('position').array as Float32Array;
  const nor = full.getAttribute('normal').array as Float32Array;
  const n = keep.length * 6;
  const p = new Float32Array(n * 3);
  const nn = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  keep.forEach((f, k) => {
    p.set(pos.subarray(f * 18, f * 18 + 18), k * 18);
    nn.set(nor.subarray(f * 18, f * 18 + 18), k * 18);
  });
  for (let i = 0; i < n; i++) {
    const up = nn[i * 3 + 1]! > 0.5;
    const c = up && top ? top : stone;
    const k = up ? 1.05 : shade;
    col.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  full.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('pat', new THREE.BufferAttribute(new Float32Array(n).fill(PAT.stone), 1));
  list.push(g);
}

// ---- The small pieces (baked with the town) -----------------------------------------------------------------------------------------

/** A merlon (an open-bottomed block) with a snow cap in midwinter. */
function merlon(t: THREE.Object3D, x: number, y: number, z: number, w: number, d: number, h: number, snow: boolean): void {
  painted(shell(t, w, h, d, CASTLE.stone(), x, y, z), 'stone');
  if (snow) plate(t, w + 0.04, d + 0.04, 'white', x, y + h + 0.012, z, 'y');
}

// ---- The wall -----------------------------------------------------------------------------------------------------------------------

/** Builds the town wall: the small pieces go into `t` (the town's baked template), the bodies come back as ONE painted mesh. */
export function buildTownWall(t: THREE.Object3D, plan: WallPlan): THREE.Mesh {
  const { w, h, snow } = plan;
  const bodies: THREE.BufferGeometry[] = [];
  const top = LOW.h + LOW.walkH;
  const dark = 0.78;

  // THE NORTH CURTAIN (the castle's own wall: as high and deep as before, the round towers at its ends stay): one body, a darker plinth
  // on its yard side, the wall walk. The town side keeps its face flush (the water gate and the castle front stand against it).
  const nz0 = -0.95;
  const nz1 = -0.05;
  // 28 DEC: the wall stops inside the gate towers (the first gap), so the castle gate is a real opening with a passage behind it.
  const gate = plan.northGaps[0] ?? [w + 3, w + 3];
  const k72 = !!(globalThis as { __k72?: boolean }).__k72;
  const runs = k72 ? [] : [[-3, gate[0] + 1], [gate[1] - 1, w + 3]] as const;
  for (const [a, b] of runs) slab(bodies, a, b, 0, plan.northH, nz0, nz1, [PY, PZ, NZ], 1, null, CASTLE_STONE);
  for (const [a, b] of runs) slab(bodies, a, b, 0, 0.5, nz0 - 0.08, nz0, [PY, NZ], dark, null, CASTLE_STONE);
  if (!k72) slab(bodies, -3.05, w + 3.05, plan.northH, plan.northH + 0.16, nz0 - 0.12, nz1 + 0.1, OPEN, 1.06, null, CASTLE_STONE);
  for (let x = -2.75; x < w + 3 && !k72; x += 1.5) {
    if (plan.northGaps.some(([a, b]) => x + 0.3 > a && x - 0.3 < b)) continue;
    merlon(t, x, plan.northH + 0.16, -0.5, 0.6, 0.8, 0.5, snow);
  }

  // THE LOW WALL: fieldstone with uneven cap stones (snow or moss on top), south in two runs either side of the gate, the sides open at the roads.
  const cover = snow ? new THREE.Color(1, 1, 1) : MOSS;
  const caps = (axis: 'x' | 'z', a: number, b: number, fixed: number, depth: number): void => {
    const n = Math.max(1, Math.round((b - a) / 1.25));
    for (let i = 0; i < n; i++) {
      const c = a + ((i + 0.5) * (b - a)) / n;
      if (hash2(i, Math.round(fixed), 71) < 0.3) continue;
      const len = 0.5 + hash2(i, Math.round(a + fixed), 72) * 0.4;
      const hh = 0.1 + hash2(i, 3, 73) * 0.12;
      const m = axis === 'x' ? shell(t, len, hh, depth, snow ? 'white' : 'silver', c, top, fixed) : shell(t, depth, hh, len, snow ? 'white' : 'silver', fixed, top, c);
      m.rotation.y = 0;
    }
  };
  const sz0 = h + 0.05;
  const sz1 = h + 0.55;
  const gl = [plan.archL - 0.62, plan.archL] as const;
  const gr = [plan.archR, plan.archR + 0.62] as const;
  for (const [a, b] of [[-0.55, gl[0]], [gr[1], w + 0.55]] as const) {
    slab(bodies, a, b, 0, LOW.h, sz0, sz1, [PY, PZ, NZ, PX_, NX]);
    slab(bodies, a, b, LOW.h, top, sz0, sz1 + LOW.walkOut, OPEN, 1.06, cover);
    caps('x', a + 0.3, b - 0.3, (sz0 + sz1) / 2, 0.44);
  }
  for (const side of ['left', 'right'] as const) {
    const x0 = side === 'left' ? -0.55 : w + 0.05;
    const x1 = x0 + 0.5;
    const rows = plan.sideExits.filter((e) => e.dir === side).map((e) => e.row).sort((a, b) => a - b);
    const runs: [number, number][] = [];
    let z = 0.2;
    for (const r of rows) {
      runs.push([z, r - 1.4]);
      z = r + 1.4;
    }
    runs.push([z, h + 0.05]);
    for (const [a, b] of runs) {
      if (b - a < 0.3) continue;
      slab(bodies, x0, x1, 0, LOW.h, a, b, [PY, PX_, NX, PZ, NZ]);
      slab(bodies, x0 - (side === 'left' ? LOW.walkOut : 0), x1 + (side === 'right' ? LOW.walkOut : 0), LOW.h, top, a, b, OPEN, 1.06, cover);
      caps('z', a + 0.3, b - 0.3, (x0 + x1) / 2, 0.44);
    }
    // Gate piers at the road's opening: fieldstone, a flat cap, a lantern on top.
    const pc = side === 'left' ? -0.38 : w + 0.38;
    for (const r of rows) for (const pz of [r - 1.72, r + 1.72]) pier(bodies, t, pc, pz, 0.62, 1.35, cover, snow);
  }
  // Round-ish posts at the two southern corners.
  for (const cx of [-0.4, w + 0.4]) pier(bodies, t, cx, h + 0.4, 0.66, 1.1, cover, snow);

  // THE SOUTH GATE: two stone piers, oak posts and a beam under a small shingle roof (over every head), a lantern on either side.
  const gz = (sz0 + sz1) / 2;
  for (const [x0, x1] of [gl, gr]) {
    slab(bodies, x0, x1, 0, 1.15, sz0, sz1 + 0.12, OPEN);
    slab(bodies, x0 - 0.05, x1 + 0.05, 1.15, 1.28, sz0, sz1 + 0.16, OPEN, 1.06, cover);
    shell(t, 0.24, 1.15, 0.24, 'walnut', (x0 + x1) / 2, 1.28, gz + 0.04);
    openLantern(t, x0 < plan.archL - 0.1 ? x0 + 0.02 : x1 - 0.02, 1.28, sz1 + 0.02);
  }
  const mid = (plan.archL + plan.archR) / 2;
  const span = gr[1] - gl[0] + 0.3;
  shell(t, span, 0.2, 0.24, 'walnut', mid, 2.38, gz + 0.04);
  for (const s of [-1, 1] as const) {
    painted(poly(t, 'rust', [[mid - span / 2 - 0.1, 2.98, gz + 0.04], [mid + span / 2 + 0.1, 2.98, gz + 0.04], [mid + span / 2 + 0.1, 2.56, gz + 0.04 + s * 0.42], [mid - span / 2 - 0.1, 2.56, gz + 0.04 + s * 0.42]], [0, 1, s]), 'tiles');
    poly(t, 'walnut', [[mid - span / 2 - 0.1, 2.48, gz + 0.04 + s * 0.42], [mid + span / 2 + 0.1, 2.48, gz + 0.04 + s * 0.42], [mid + span / 2 + 0.1, 2.57, gz + 0.04 + s * 0.42], [mid - span / 2 - 0.1, 2.57, gz + 0.04 + s * 0.42]], [0, 0, s]);
    poly(t, 'oak', [[mid + s * (span / 2), 2.96, gz + 0.04], [mid + s * (span / 2), 2.55, gz - 0.3], [mid + s * (span / 2), 2.55, gz + 0.42]], [s, 0, 0]);
  }
  if (snow) {
    const g = new THREE.Group();
    g.position.set(mid, 0, gz + 0.04);
    t.add(g);
    gableSnow(g, { len: span + 0.2, run: 0.42, yAt: (u) => 2.99 - u, seed: 3, small: true, thick: 0.14, lobe: 0.9 });
  }
  // Snow on the castle wall's walk in midwinter (the low walls have theirs above).
  if (snow) plate(t, w + 6.1, 1.0, 'white', w / 2, plan.northH + 0.172, -0.5, 'y');

  const geo = mergeGeometries(bodies, false)!;
  for (const g of bodies) g.dispose();
  geo.computeBoundingSphere();
  const material = natureMaterial({ cut: true });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'town-wall';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** A fieldstone pier w wide and hh high with a flat cap and a lantern on it. */
function pier(bodies: THREE.BufferGeometry[], t: THREE.Object3D, x: number, z: number, w: number, hh: number, cover: THREE.Color, snow: boolean): void {
  slab(bodies, x - w / 2, x + w / 2, 0, hh, z - w / 2, z + w / 2, OPEN);
  slab(bodies, x - w / 2 - 0.04, x + w / 2 + 0.04, hh, hh + 0.12, z - w / 2 - 0.04, z + w / 2 + 0.04, OPEN, 1.06, cover);
  openLantern(t, x, hh + 0.12, z, snow);
}

/** A little standing lantern: a warm glass under a dark cap. */
function openLantern(t: THREE.Object3D, x: number, y: number, z: number, snow = false): void {
  shell(t, 0.2, 0.05, 0.2, 'night', x, y, z);
  shell(t, 0.14, 0.2, 0.14, mat('gold', 1.6), x, y + 0.05, z);
  cone(t, 0.17, 0.14, snow ? 'white' : 'night', x, y + 0.25, z, 4);
}
