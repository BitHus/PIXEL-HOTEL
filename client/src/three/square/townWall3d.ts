// CS-1 TOWN WALL, VILLAGE IN NATURE (owner 22 Dec): the wall round the castle town. The castle's own curtain on the north side keeps its height (the
// castle front stands against it; the client lets it sink while you look from behind it: nature/paint3d.ts setNearCut). The other three sides are a LOW
// MOSSY FIELDSTONE WALL you look over, with a worked cap, posts along it, open gate piers at the side roads and a small roofed timber gate with two
// lanterns at the south arch. LOOK ONLY: every face stands on the town's edge or outside it, so walking, exits and rules are untouched.
// 29 DEC (owner: "the castle and the walls are still the same"): both walls are put together from castleKit3d.ts, the castle's own stones. The curtain
// got a battered foot, buttresses, a parapet on a string course, chunky merlons, two wall towers under slate and a stone water gate; its courses run on
// into the towers. The stonework of the north goes into the caller's kits (each its own mesh), the low wall is a small mesh of its own.
import * as THREE from 'three';
import { mat } from '../kit.ts';
import { crown, leafTone, type Soup } from '../nature/foliage.ts';
import { painted } from '../nature/paint3d.ts';
import { addSoup } from '../nature/plants3d.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { faceFrame, head } from './buildingParts3d.ts';
import { CastleKit, L, type Look, shaded, SURF, TONE } from './castleKit3d.ts';
import { cone, plate, poly, shell } from './townPieces3d.ts';
import { gableSnow } from './snowCap3d.ts';

/** The low walls' profile (south and both sides): body height, the cap on it and how far that reaches out. */
export const LOW = { h: 0.62, walkH: 0.2, walkOut: 0.07 } as const;
/** The castle's curtain: its town face and yard face (z), how far foot and parapet stand out, the merlons' height. */
export const CURTAIN = { face: -0.3, back: -1.0, foot: -0.03, parapet: -0.16, merlon: 0.52 } as const;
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
  /** The canal's middle x where it comes in under the north wall, and half its width; null = no water gate. */
  waterGate: readonly [number, number] | null;
  /** The middles (x) of the square towers in the north wall. */
  wallTowers: readonly number[];
  snow: boolean;
}

const snowy = (l: Look, snow: boolean): Look => (snow ? { tone: TONE.snow, surf: SURF.none } : l);

/** THE NORTH CURTAIN from x0 to x1 (both faces, foot, string course, parapet, deck, merlons), leaving the merlons out of `gaps`. */
function curtain(k: CastleKit, x0: number, x1: number, H: number, gaps: readonly (readonly [number, number])[]): void {
  const mid = (CURTAIN.face + CURTAIN.back) / 2;
  const half = (CURTAIN.face - CURTAIN.back) / 2;
  const out = CURTAIN.parapet - CURTAIN.face;
  // The same section on the town side and the yard side; the foot reaches the town's very edge, so no gap shows between wall and street.
  const side = (a: number, b: number, foot: number): void => {
    k.strip(L.foot, a, b, [[0, half + foot], [0.42, half + foot - 0.04], [0.62, half]]);
    k.face(L.stone, a, b, 0.62, H - 0.42, half);
    k.strip(L.trim, a, b, [[H - 0.42, half], [H - 0.3, half + out], [H - 0.14, half + out], [H - 0.14, half + out - 0.03]]); // its ledge runs in to the parapet: no slit
    k.strip(L.stone, a, b, [[H - 0.14, half + out - 0.03], [H + 0.14, half + out - 0.03]]);
  };
  k.at(0, mid, 0, () => side(x0, x1, CURTAIN.foot - CURTAIN.face));
  k.at(0, mid, Math.PI, () => side(-x1, -x0, 0.18));
  const z = half + out - 0.03;
  k.at(0, mid, 0, () => k.poly(snowy(shaded(L.foot, 0.95), k.snow), [[x0, H + 0.14, z], [x1, H + 0.14, z], [x1, H + 0.14, -z], [x0, H + 0.14, -z]], [0, 1, 0]));
  k.at(0, mid, 0, () => k.poly(shaded(L.foot, 0.9), [[x0, 0.53, half + 0.095], [x1, 0.53, half + 0.095], [x1, 0.53, -half - 0.06], [x0, 0.53, -half - 0.06]], [0, 1, 0])); // the lid of the sunk wall (CastleKit.stump)
  // Merlons as deep as the wall is thick, one rhythm along the whole run, evenly filling each free stretch.
  const free: [number, number][] = [];
  let a = x0;
  for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) {
    if (g1 < x0 || g0 > x1) continue;
    if (g0 - a > 0.8) free.push([a, g0]);
    a = Math.max(a, g1);
  }
  if (x1 - a > 0.8) free.push([a, x1]);
  for (const [p, q] of free) k.merlons(p + 0.2, q - 0.2, H + 0.14, mid, z * 2 + 0.06, 0.86, CURTAIN.merlon, 0.62);
}

/** A buttress against the town face: it leans back into the wall under the string course. */
function buttress(k: CastleKit, x: number, H: number): void {
  k.strip(L.stone, x - 0.36, x + 0.36, [[0.2, CURTAIN.foot - 0.01], [H - 1.15, CURTAIN.foot - 0.01]], true);
  k.strip(L.trim, x - 0.4, x + 0.4, [[H - 1.15, CURTAIN.foot], [H - 1.03, CURTAIN.foot], [H - 0.62, CURTAIN.face]], true);
}

/** A SQUARE TOWER in the curtain: a storey above the wall walk, dark openings under a stepped slate roof, a lit window, a cloth. */
function wallTower(t: THREE.Object3D, k: CastleKit, x: number, H: number): void {
  const [w, front, back, h] = [2.1, -0.17, -1.6, H + 1.0]; // the wall's foot runs on before it, and its cloth ends at the street's edge
  const [z, d] = [(front + back) / 2, front - back];
  for (const [rot, along, across] of [[0, w, d], [Math.PI, w, d], [Math.PI / 2, d, w], [-Math.PI / 2, d, w]] as const)
    k.at(x, z, rot, () => {
      const f = across / 2;
      const [a, b] = [-along / 2, along / 2];
      k.face(L.stone, a, b, 0, h - 0.3, f);
      // Over the street's edge a crown may stand out: it is far above every head.
      k.strip(L.trim, a - 0.1, b + 0.1, [[h - 0.3, f], [h - 0.18, f + 0.1], [h - 0.02, f + 0.1], [h - 0.02, f + 0.07]]);
      k.strip(L.stone, a - 0.07, b + 0.07, [[h - 0.02, f + 0.07], [h + 0.22, f + 0.07]]);
      k.strip(L.foot, a - 0.07, b + 0.07, [[h + 0.22, f + 0.07], [h + 0.22, f - 0.13]]); // the floor of the openings, in to the dark
      k.face(L.dark, a + 0.1, b - 0.1, h + 0.2, h + 0.66, f - 0.12);
      const n = along > 1.9 ? 3 : 2;
      for (let i = 0; i < n; i++) k.block(shaded(L.block, 0.96 + i * 0.04), a + 0.18 + (i * (along - 0.36)) / (n - 1), h + 0.22, f - 0.06, 0.42, 0.44, 0.26, { chamfer: 0, no: 'bt' });
    });
  k.lid(x - w / 2, x + w / 2, back, front); // while the wall is sunk
  k.squareRoof(x, z, w + 0.6, d + 0.6, h + 0.66, 1.9, 3);
  k.at(x, front, 0, () => {
    k.window(0, H - 0.4, 0, 0.4, 0.5);
    k.banner(0, H - 0.72, 0, 0.6, 1.0);
  });
  const g = faceFrame(t, x, front, 0);
  plate(g, 0.4, 0.5, mat('orange', 1.15), 0, H - 0.4, 0.03);
  head(g, 0.2, mat('orange', 0.95), 0, H + 0.1, 0.03, 4);
}

/** IVY climbing the wall's town face at x, `up` high: flat leafy clumps in the town's own leaves, thinner toward the top. */
function ivy(t: THREE.Object3D, x: number, up: number, seed: number, snow: boolean): void {
  const s: Soup = { pos: [], nrm: [], col: [], uv: [] };
  const spots = [[-0.55, 0.2, 0.42], [0.12, 0.32, 0.5], [0.72, 0.18, 0.36], [-0.28, 0.85, 0.38], [0.42, 0.95, 0.34], [0.06, 1.45, 0.32], [0.36, 1.9, 0.25], [-0.02, 2.3, 0.22]] as const;
  const list = spots.filter(([, y]) => y < up).map(([x0, y, r], i) => ({ x: (seed % 2 ? x0 : -x0) + hash2(i, seed, 1) * 0.1, y, z: 0, r: r * 1.12, h: r, n: 6, rows: 1 as const }));
  crown(s, list, leafTone('forest', 'green', 'lime'), { snow, seed });
  const g = new THREE.Group();
  g.position.set(x, 0, CURTAIN.face + 0.03);
  g.scale.z = 0.4; // flat against the wall: the street's edge stays free
  t.add(g);
  addSoup(g, s);
}

/** THE WATER GATE: the wall comes forward over the canal in one deep arch of worked stones with a half-raised iron grille. */
function waterGate(k: CastleKit, cx: number, half: number, H: number): void {
  const [face, w, spring] = [CURTAIN.foot - 0.01, half + 0.85, 0.62];
  k.strip(L.stone, cx - w, cx + w, [[0, face], [H - 0.72, face]], true);
  k.strip(shaded(L.block, 1.04), cx - w - 0.04, cx + w + 0.04, [[H - 0.72, face + 0.02], [H - 0.62, face + 0.02], [H - 0.4, CURTAIN.face]], true);
  const z = face + 0.012;
  k.face(L.dark, cx - half, cx + half, -0.55, spring, z);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const [a, b] = [(Math.PI * i) / n, (Math.PI * (i + 1)) / n];
    k.poly(L.dark, [[cx, spring, z], [cx + Math.cos(a) * half, spring + Math.sin(a) * half, z], [cx + Math.cos(b) * half, spring + Math.sin(b) * half, z]], [0, 0, 1]);
  }
  k.arch(cx, spring, face, half, 0.32, 0.3, 9);
  for (const s of [-1, 1]) k.block(shaded(L.trim, 0.95), cx + s * (half + 0.17), -0.55, face + 0.16, 0.36, spring + 0.55, 0.32, { chamfer: 0, no: 'bt' });
  for (let i = 0; i < 6; i++) {
    const x = cx - half + ((i + 0.5) * half * 2) / 6;
    k.face(L.iron, x - 0.035, x + 0.035, 0.42, spring + Math.sqrt(Math.max(0, half * half - (x - cx) ** 2)), z + 0.05);
  }
  for (const y of [0.62, 1.06]) k.face(shaded(L.iron, 0.85), cx - half * 0.93, cx + half * 0.93, y, y + 0.07, z + 0.04);
}

/** The curtain's own round towers, at both its ends. */
export const END_TOWER = { out: 1.6, z: -0.6, r: 1.3, h: 4.4, roofH: 2.7 } as const;

/** The castle's north side: curtain, buttresses, wall towers, water gate, end towers, and the outer curtain at the far end of its yard. */
export function buildNorthWall(t: THREE.Object3D, kits: { west: CastleKit; east: CastleKit; outer: CastleKit }, plan: WallPlan): void {
  const { w, northH: H } = plan;
  // 28 DEC: the wall stops inside the gate towers (the first gap), so the castle gate is a real opening with a passage behind it.
  const gate = plan.northGaps[0] ?? [w + 3, w + 3];
  const gaps = [...plan.northGaps, ...plan.wallTowers.map((x) => [x - 1.15, x + 1.15] as const), [-3.2, -0.4] as const, [w + 0.4, w + 3.2] as const];
  const at = (x: number): CastleKit => (x < gate[0] ? kits.west : kits.east);
  // Each run ends inside a round tower.
  curtain(kits.west, -END_TOWER.out, gate[0] + 1, H, gaps);
  curtain(kits.east, gate[1] - 1, w + END_TOWER.out, H, gaps);
  for (const x of plan.wallTowers) wallTower(t, at(x), x, H);
  if (plan.waterGate) waterGate(at(plan.waterGate[0]), plan.waterGate[0], plan.waterGate[1], H);
  // Buttresses in one beat along the wall, never against a tower, the water gate or the castle front.
  for (let x = 1.4; x < w; x += 2.9) {
    if (gaps.some(([a, b]) => x + 0.5 > a && x - 0.5 < b) || (plan.waterGate && Math.abs(x - plan.waterGate[0]) < plan.waterGate[1] + 1.4)) continue;
    buttress(at(x), x, H);
  }
  for (const x of [-END_TOWER.out, w + END_TOWER.out]) {
    const { z, r, h, roofH } = END_TOWER;
    const k = at(x);
    k.tower(x, z, r, h, roofH);
    k.stump(x, z, r);
    k.flag(x, h + 0.84 + roofH, z, 1.05, 0.85);
    for (const a of [0, x < 0 ? Math.PI / 3 : -Math.PI / 3]) {
      k.at(x, z, a, () => k.at(0, r * Math.cos(Math.PI / 12), 0, () => k.window(0, 2.95, 0, 0.38, 0.54)));
      const g = new THREE.Group();
      g.position.z = r * Math.cos(Math.PI / 12);
      faceFrame(t, x, z, a).add(g);
      plate(g, 0.38, 0.54, mat('orange', 1.15), 0, 2.95, 0.03);
      head(g, 0.19, mat('orange', 0.95), 0, 3.49, 0.03, 4);
    }
  }
  for (const [i, [x, up]] of ([[7.45, 2.5], [w - 7.05, 1.6]] as const).entries()) ivy(t, x, up, i + 3, plan.snow);
  outerCurtain(kits.outer, w);
}

/** THE OUTER CURTAIN round the castle's yard, 15 cells behind the first: the same stones, seen from the town only (its far side stays plain). */
function outerCurtain(k: CastleKit, w: number): void {
  const [x0, x1, z, H, mid] = [-END_TOWER.out, w + END_TOWER.out, -16.3, 2.6, w / 2]; // in line with the end towers, so its side walls run out of them
  k.at(0, z, 0, () => {
    k.strip(L.foot, x0, x1, [[0, 0.62], [0.42, 0.59], [0.62, 0.45]]);
    k.face(L.stone, x0, x1, 0.62, H - 0.2, 0.45);
    k.strip(L.trim, x0, x1, [[H - 0.2, 0.45], [H - 0.1, 0.55], [H + 0.06, 0.55]]);
    k.poly(snowy(L.foot, k.snow), [[x0, H + 0.06, 0.55], [x1, H + 0.06, 0.55], [x1, H + 0.06, -0.45], [x0, H + 0.06, -0.45]], [0, 1, 0]);
    // The far gate at the end of the yard's walk: oak in a worked arch, a cloth on either side.
    k.face(L.oak, mid - 0.95, mid + 0.95, 0, 1.1, 0.5);
    for (let i = 0; i < 5; i++) {
      const [a, b] = [(Math.PI * i) / 5, (Math.PI * (i + 1)) / 5];
      k.poly(L.oak, [[mid, 1.1, 0.5], [mid + Math.cos(a) * 0.95, 1.1 + Math.sin(a) * 0.95, 0.5], [mid + Math.cos(b) * 0.95, 1.1 + Math.sin(b) * 0.95, 0.5]], [0, 0, 1]);
    }
    k.arch(mid, 1.1, 0.45, 0.95, 0.28, 0.2, 7);
    for (const s of [-1, 1]) {
      k.block(L.trim, mid + s * 1.09, 0, 0.55, 0.28, 1.1, 0.2, { chamfer: 0, no: 'bt' });
      k.banner(mid + s * 2.2, 2.1, 0.45, 0.6, 1.0);
    }
    for (const [a, b] of [[x0 + 1.4, mid - 13.3], [mid - 10.7, mid + 10.7], [mid + 13.3, x1 - 1.4]] as const) k.merlons(a, b, H + 0.06, 0.05, 0.94, 1.1, 0.5, 1.1, { chamfer: 0, no: 'b' });
  });
  k.at(0, z, Math.PI, () => k.face(L.stone, -x1, -x0, 0, H + 0.06, 0.45));
  // The side walls: from the end towers back to the far corners, both faces, the same string course and merlons.
  const [za, zb, low] = [END_TOWER.z - 0.6, z, 2.2];
  const half = (za - zb) / 2;
  for (const x of [x0, x1]) {
    for (const o of [1, -1]) k.at(x, (za + zb) / 2, o * (Math.PI / 2), () => {
      k.face(L.stone, -half, half, 0, low - 0.1, 0.42);
      k.strip(L.trim, -half, half, [[low - 0.1, 0.42], [low, 0.5], [low + 0.12, 0.5]]);
      if (o < 0) return;
      k.poly(snowy(L.foot, k.snow), [[-half, low + 0.12, 0.5], [half, low + 0.12, 0.5], [half, low + 0.12, -0.5], [-half, low + 0.12, -0.5]], [0, 1, 0]);
      k.merlons(-half + 1.4, half - 1.6, low + 0.12, 0, 0.9, 1.0, 0.46, 1.1, { chamfer: 0 });
    });
  }
  for (const x of [x0, mid - 12, mid + 12, x1]) k.tower(x, z, 1.15, 3.6, 2.1, 8, 'plain');
}

/** THE LOW WALL round the other three sides: fieldstone with a worked cap, posts in one beat. Its stones come back as ONE mesh. */
export function buildTownWall(t: THREE.Object3D, plan: WallPlan): THREE.Mesh {
  const { w, h, snow } = plan;
  const k = new CastleKit(snow);
  const top = LOW.h + LOW.walkH;
  const half = 0.25;
  /** One run of wall in its own frame, x from a to b along it. */
  const run = (a: number, b: number): void => {
    for (const o of [0, Math.PI]) k.at(0, 0, o, () => k.face(L.field, o ? -b : a, o ? -a : b, 0, LOW.h, half));
    const e = half + LOW.walkOut;
    const cap = snowy(L.cap, snow);
    k.strip(cap, a, b, [[LOW.h, e], [top - 0.06, e], [top, e - 0.08], [top, 0.08 - e], [top - 0.06, -e], [LOW.h, -e]]);
    // Posts about every eight cells, never at the very ends (gate piers and corners stand there).
    const n = Math.round((b - a) / 8);
    for (let i = 1; i < n; i++) {
      const x = a + ((b - a) * i) / n;
      k.block(shaded(L.field, 0.96), x, 0, 0, 0.56, top + 0.12, 0.56, { chamfer: 0, no: 't' });
      k.block(L.cap, x, top + 0.12, 0, 0.62, 0.16, 0.62, { chamfer: 0.06, snow });
    }
  };
  const zc = h + 0.3;
  const gl = [plan.archL - 0.62, plan.archL] as const;
  const gr = [plan.archR, plan.archR + 0.62] as const;
  k.at(0, zc + 0.02, 0, () => {
    run(-0.3, gl[0]);
    run(gr[1], w + 0.3);
  });
  for (const side of ['left', 'right'] as const) {
    const x = side === 'left' ? -0.32 : w + 0.32;
    const rows = plan.sideExits.filter((e) => e.dir === side).map((e) => e.row).sort((a, b) => a - b);
    const runs: [number, number][] = [];
    let z = -0.35; // its first stones stand inside the castle's curtain
    for (const r of rows) {
      runs.push([z, r - 1.72]);
      z = r + 1.72;
    }
    runs.push([z, h + 0.3]);
    k.at(x, 0, -Math.PI / 2, () => runs.forEach(([a, b]) => b - a > 0.3 && run(a, b)));
    for (const r of rows) for (const pz of [r - 1.72, r + 1.72]) pier(k, t, side === 'left' ? -0.42 : w + 0.42, pz, 0.7, 1.3, snow);
  }
  for (const cx of [-0.42, w + 0.42]) pier(k, t, cx, h + 0.42, 0.74, 1.1, snow);

  // THE SOUTH GATE: two stone piers, oak posts and a beam under a small shingle roof (over every head), a lantern on either side.
  const gz = zc;
  for (const [x0, x1] of [gl, gr]) {
    k.block(L.field, (x0 + x1) / 2, 0, gz + 0.09, x1 - x0, 1.15, 0.62, { chamfer: 0, no: 't' });
    k.block(L.cap, (x0 + x1) / 2, 1.15, gz + 0.09, x1 - x0, 0.15, 0.68, { chamfer: 0.05, snow });
    shell(t, 0.24, 1.1, 0.24, 'walnut', (x0 + x1) / 2, 1.3, gz + 0.04);
    openLantern(t, x0 < plan.archL - 0.1 ? x0 + 0.1 : x1 - 0.1, 1.3, gz + 0.28, snow);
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
  return k.mesh('town-wall', false);
}

/** A fieldstone pier w wide and hh high with a worked cap and a lantern on it. */
function pier(k: CastleKit, t: THREE.Object3D, x: number, z: number, w: number, hh: number, snow: boolean): void {
  k.block(shaded(L.field, 0.96), x, 0, z, w, hh, w, { chamfer: 0, no: 't' });
  k.block(L.cap, x, hh, z, w + 0.1, 0.16, w + 0.1, { chamfer: 0.06, snow });
  openLantern(t, x, hh + 0.16, z, snow);
}

/** A little standing lantern: a warm glass under a dark cap. */
function openLantern(t: THREE.Object3D, x: number, y: number, z: number, snow = false): void {
  shell(t, 0.2, 0.05, 0.2, 'night', x, y, z);
  shell(t, 0.14, 0.2, 0.14, mat('gold', 1.6), x, y + 0.05, z);
  cone(t, 0.17, 0.14, snow ? 'white' : 'night', x, y + 0.25, z, 4);
}
