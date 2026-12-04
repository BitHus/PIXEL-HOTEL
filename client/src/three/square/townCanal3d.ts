// TM6 / TM9 TOWN CITY (docs/PLAN-TOWN-CITY.md 1): THE CANAL. The ground mesh has a hole where the water is (townGround3d.ts); here the
// water lies WATER_Y below the street between stone quay walls (one plate per cell edge that faces the water, so a diagonal stretch is a
// staircase of whole cells). TM9 adds the STONE BRIDGE (parapets, end posts with lanterns, an arch in each face), the plank ROPE BRIDGE,
// the WATER GATE arch in the castle wall with its half-raised grille, the low arch where the canal leaves under the south wall, mooring
// posts and the mill's WATER WHEEL (its own small mesh: it turns; still under reduced motion). Everything else bakes into the town's
// quadrant meshes. Original code-built art. No rules here: the water cells block in the shared nav grid.
import * as THREE from 'three';
import { canalCells, isCanalWater, onBridge, SQUARE_H, SQUARE_W, TOWN, waterRuns, type PaletteName } from '@pixel-hotel/shared';
import { box, cyl, mat } from '../kit.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { plate } from './townHouses3d.ts';

/** How far the water lies under the street (cells). */
export const WATER_Y = -0.34;

/** A wall plate on a cell edge, facing the way given (dx, dz = the outward normal), from the water up to the street. */
function quayPlate(p: THREE.Object3D, x: number, z: number, len: number, dx: number, dz: number, tone: PaletteName, y0 = WATER_Y - 0.02, y1 = 0): void {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, y1 - y0), mat(tone));
  m.position.set(x, (y0 + y1) / 2, z);
  m.rotation.y = Math.atan2(dx, dz);
  m.receiveShadow = true;
  p.add(m);
}

/** The water and the quay walls (TM6). `ice` = a festival with snow: the canal lies pale and still. */
export function canalBed(p: THREE.Object3D, ice = false): void {
  if (!TOWN.canal) return;
  // Open water: a DARK bed here; the moving surface is the town's one water mesh (townWater3d.ts) a hair above it.
  const tones: PaletteName[] = ice ? ['white', 'silver', 'white'] : ['navy', 'navy', 'navy'];
  // The bed runs under the bridges too (their decks are ground cells above it).
  for (let r = 0; r < SQUARE_H; r++) {
    let start = -1;
    for (let c = 0; c <= SQUARE_W; c++) {
      const wet = c < SQUARE_W && canalCells().has(`${c},${r}`);
      if (wet && start < 0) start = c;
      else if (!wet && start >= 0) {
        plate(p, c - start, 1, tones[r % tones.length]!, (start + c) / 2, WATER_Y, r + 0.5, 'y');
        start = -1;
      }
    }
  }
  // Scratches on the ice: short pale strokes, a fixed scatter (open water shimmers in the shader instead).
  for (const run of waterRuns()) {
    if (!ice || hash2(run.c, run.r, 5) > 0.55) continue; // only the ice keeps its baked scratches
    const x = run.c + 0.3 + hash2(run.r, run.c, 6) * Math.max(0.2, run.n - 1);
    plate(p, 0.5 + hash2(run.c, run.r, 7) * 0.4, 0.07, ice ? 'silver' : 'cyan', x, WATER_Y + 0.012, run.r + 0.3 + hash2(run.r, 2, 8) * 0.4, 'y');
  }
  // Quay walls: every water cell edge whose neighbour is land (or the town's edge) gets a stone face looking at the water.
  const dirs: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const k of canalCells()) {
    const [c, r] = k.split(',').map(Number) as [number, number];
    for (const [dc, dr] of dirs) {
      const nc = c + dc;
      const nr = r + dr;
      const off = nc < 0 || nr < 0 || nc >= SQUARE_W || nr >= SQUARE_H;
      if (!off && canalCells().has(`${nc},${nr}`)) continue;
      const tone: PaletteName = off ? 'outline' : hash2(c * 3 + dc, r * 3 + dr, 9) > 0.5 ? 'steel' : 'slate';
      quayPlate(p, c + 0.5 + dc * 0.5, r + 0.5 + dr * 0.5, 1, -dc, -dr, tone);
    }
  }
}

/** True for a canal cell that is open water (drawn and blocked); bridges are decks of ground. */
export const canalHole = (c: number, r: number): boolean => isCanalWater(c, r) && !onBridge(c, r);

/** TM9: the bridges. A STONE bridge gets a parapet with end posts and lanterns on every edge that looks over the water and an arch in
 * that face; a PLANK bridge gets posts with a rope rail and a dark beam under its edge. The decks are ground cells (walkable). */
export function canalBridges(p: THREE.Object3D, snow = false): void {
  for (const b of TOWN.canal?.bridges ?? []) {
    const edges: { x: number; z: number; len: number; dx: number; dz: number }[] = [];
    if (isCanalWater(b.c, b.r - 1)) edges.push({ x: b.c + b.w / 2, z: b.r, len: b.w, dx: 0, dz: -1 });
    if (isCanalWater(b.c, b.r + b.h)) edges.push({ x: b.c + b.w / 2, z: b.r + b.h, len: b.w, dx: 0, dz: 1 });
    if (isCanalWater(b.c - 1, b.r)) edges.push({ x: b.c, z: b.r + b.h / 2, len: b.h, dx: -1, dz: 0 });
    if (isCanalWater(b.c + b.w, b.r)) edges.push({ x: b.c + b.w, z: b.r + b.h / 2, len: b.h, dx: 1, dz: 0 });
    for (const e of edges) {
      const g = new THREE.Group();
      // Local frame: +z looks out over the water, x runs along the edge.
      g.position.set(e.x, 0, e.z);
      g.rotation.y = Math.atan2(e.dx, e.dz);
      const L = e.len;
      if (b.kind === 'stone') {
        box(g, L + 0.5, 0.5, 0.24, 'steel', 0, 0, 0.12, 0);
        box(g, L + 0.6, 0.08, 0.34, snow ? 'white' : 'silver', 0, 0.5, 0.12, 0);
        for (const s of [-1, 1]) {
          box(g, 0.36, 0.86, 0.36, 'slate', s * (L / 2 + 0.3), 0, 0.12, 0);
          box(g, 0.44, 0.08, 0.44, snow ? 'white' : 'silver', s * (L / 2 + 0.3), 0.86, 0.12, 0);
          box(g, 0.16, 0.2, 0.16, mat('gold', 1.6), s * (L / 2 + 0.3), 0.94, 0.12, 0);
          box(g, 0.22, 0.05, 0.22, 'night', s * (L / 2 + 0.3), 1.14, 0.12, 0);
        }
        // The face under the parapet with its arch (a stepped dark opening, a pale keystone, two springer stones).
        plate(g, L + 0.5, -WATER_Y + 0.02, 'steel', 0, WATER_Y, 0.245);
        plate(g, L - 0.5, 0.2, 'outline', 0, WATER_Y, 0.25);
        plate(g, L - 0.95, 0.08, 'outline', 0, WATER_Y + 0.2, 0.25);
        plate(g, 0.22, 0.14, 'silver', 0, WATER_Y + 0.26, 0.252);
        for (const s of [-1, 1]) plate(g, 0.2, 0.12, 'silver', s * (L / 2 - 0.12), WATER_Y + 0.12, 0.252);
      } else {
        for (const s of [-1, 0, 1]) box(g, 0.1, 0.72, 0.1, 'walnut', s * (L / 2 - 0.05), 0, 0.02, 0);
        for (const y of [0.4, 0.66]) box(g, L, 0.035, 0.035, 'tan', 0, y, 0.02, 0);
        plate(g, L, 0.14, 'walnut', 0, -0.14, 0.01);
        for (const s of [-1, 1]) box(g, 0.14, -WATER_Y + 0.1, 0.14, 'walnut', s * (L / 2 - 0.3), WATER_Y, -0.2, 0);
      }
      p.add(g);
    }
  }
}

/** TM9: the WATER GATE where the canal comes in under the castle wall (wall face at z = 0, top at wallH): a dark arch with voussoirs,
 * buttresses and a half-raised iron grille; and the low arch where it leaves under the south wall. */
export function canalGates(p: THREE.Object3D, wallH: number, snow = false): void {
  const canal = TOWN.canal;
  if (!canal?.gate) return;
  const cx = canal.gate.col + canal.w / 2;
  const half = canal.w / 2 - 0.12;
  const top = Math.min(1.35, wallH - 1.2);
  plate(p, half * 2, top, 'outline', cx, 0, -0.02);
  plate(p, half * 2 - 0.5, 0.2, 'outline', cx, top, -0.02);
  for (let k = 0; k <= 6; k++) {
    const a = (Math.PI * k) / 6;
    box(p, 0.42, 0.28, 0.16, k % 2 ? 'silver' : 'steel', cx + Math.cos(a) * (half + 0.12), top - 0.1 + Math.sin(a) * 0.46, 0.03, 0);
  }
  for (const s of [-1, 1]) {
    box(p, 0.4, top + 0.1, 0.4, 'steel', cx + s * (half + 0.34), 0, 0.14, 0);
    box(p, 0.48, 0.1, 0.48, snow ? 'white' : 'silver', cx + s * (half + 0.34), top + 0.1, 0.14, 0);
  }
  // The grille, half raised: bars and two cross pieces.
  for (let i = 0; i < 6; i++) plate(p, 0.05, 0.62, 'night', cx - half + 0.2 + (i * (half * 2 - 0.4)) / 5, top - 0.5, 0.0);
  for (const y of [top - 0.44, top - 0.14]) plate(p, half * 2 - 0.2, 0.05, 'night', cx, y, 0.002);
  // Where it leaves: the bed's last row, a low arch in the south wall's inner face.
  const out = [...canalCells()].map((k) => k.split(',').map(Number) as [number, number]).filter(([, r]) => r === SQUARE_H - 1);
  if (out.length > 0) {
    const x0 = Math.min(...out.map((o) => o[0]));
    const x1 = Math.max(...out.map((o) => o[0])) + 1;
    const arch = plate(p, x1 - x0 - 0.2, 0.75, 'outline', (x0 + x1) / 2, 0, SQUARE_H + 0.04);
    arch.rotation.y = Math.PI;
    const lintel = plate(p, x1 - x0 + 0.2, 0.16, 'silver', (x0 + x1) / 2, 0.75, SQUARE_H + 0.035);
    lintel.rotation.y = Math.PI;
  }
}

/** TM9: mooring posts along the east bank (standing in the water at the wall, so nobody walks into them). */
export function canalPosts(p: THREE.Object3D): void {
  for (const k of canalCells()) {
    const [c, r] = k.split(',').map(Number) as [number, number];
    if (r % 4 !== 1 || onBridge(c, r) || canalCells().has(`${c + 1},${r}`) || c + 1 >= SQUARE_W) continue;
    cyl(p, 0.09, 0.1, 0.8, 'walnut', c + 0.86, WATER_Y, r + 0.5, 6);
    box(p, 0.24, 0.07, 0.24, 'tan', c + 0.86, 0.2, r + 0.5, 0);
  }
}

/** Where the mill wheel turns (its axle's middle) and its size; null without a wheel in the data. */
export function wheelPose(): { x: number; y: number; z: number; r: number; w: number } | null {
  const wh = TOWN.canal?.wheel;
  if (!wh) return null;
  return { x: wh.side === 'left' ? wh.col + 0.4 : wh.col + 0.6, y: WATER_Y + 0.9, z: wh.row + 0.5, r: 1.2, w: 0.56 };
}

/** TM9: the mill's WATER WHEEL as a template round its own axle (x): eight rim pieces, eight paddles, four spokes, a hub.
 * The world bakes it into ONE small mesh and turns it. */
export function wheelTemplate(): THREE.Group | null {
  const pose = wheelPose();
  if (!pose) return null;
  const t = new THREE.Group();
  const { r, w } = pose;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const seg = new THREE.Group();
    seg.rotation.x = a;
    // A rim piece (a chord), and a paddle across the rim.
    for (const sx of [-1, 1]) box(seg, 0.07, 0.1, 2 * r * Math.sin(Math.PI / 8) + 0.06, 'walnut', sx * (w / 2 - 0.035), r * Math.cos(Math.PI / 8) - 0.05, 0, 0);
    const paddle = new THREE.Group();
    paddle.rotation.x = Math.PI / 8;
    box(paddle, w, 0.3, 0.05, i % 2 ? 'oak' : 'tan', 0, r - 0.3, 0, 0);
    seg.add(paddle);
    if (i < 4) box(seg, 0.08, 2 * r - 0.2, 0.08, 'walnut', 0, -r + 0.1, 0, 0);
    t.add(seg);
  }
  const hub = cyl(t, 0.14, 0.14, w + 0.5, 'night', 0, 0, 0, 6);
  hub.rotation.z = Math.PI / 2;
  hub.position.set(0, 0, 0);
  return t;
}

/** The wheel's bracket on the mill wall and the splash stones under it (static, baked with the town). */
export function wheelMount(p: THREE.Object3D): void {
  const pose = wheelPose();
  const wh = TOWN.canal?.wheel;
  if (!pose || !wh) return;
  const s = wh.side === 'left' ? -1 : 1;
  box(p, 0.5, 0.16, 0.3, 'walnut', pose.x + s * 0.5, pose.y - 0.08, pose.z, 0);
  box(p, 0.12, pose.y + 0.1, 0.34, 'walnut', pose.x + s * 0.34, WATER_Y, pose.z, 0);
  for (const dz of [-0.9, 0.9]) plate(p, 0.6, 0.1, 'white', pose.x, WATER_Y + 0.014, pose.z + dz, 'y');
}
