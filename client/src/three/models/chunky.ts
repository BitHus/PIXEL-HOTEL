// 3D furniture ROUND 1 (artist 2 Dec, docs/ART-FURNITURE-3D.md): the pieces every player sees first, rebuilt in the CHUNKY shape
// language that matches the doll figures: fat rounded parts (nothing under 0.12 units thick), 3 tones per material (dark feet,
// mid body, light top or trim), one big readable silhouette, props at 1.3x, no black (outline / ink) surfaces.
// Ids, footprints, surface heights (TAVERN_SURFACES ...) and seat heights (tavern/guestPose.ts SEAT_HEIGHT) are unchanged.
// models.ts spreads CHUNKY_MODELS over the older builds; the dev gallery shows the old ones with ?old=1.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { PaletteName } from '@pixel-hotel/shared';
import { mat } from '../kit.ts';
import { brass, bx, cy, fire, glass, glow, iron, ring, rod, type Build, type C } from './common.ts';

const m = (c: C): THREE.Material => (typeof c === 'string' ? mat(c) : c);

/** A puffy rounded box (y = its bottom): the main chunky part. seg 2 = round (hero parts), seg 1 = a soft chamfer (cheap). */
export function rb(p: THREE.Object3D, w: number, h: number, d: number, c: C, x = 0, y = 0, z = 0, r = 0.07, seg = 1): THREE.Mesh {
  const rr = Math.max(0.005, Math.min(r, w / 2.05, h / 2.05, d / 2.05));
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, rr), m(c));
  mesh.position.set(x, y + h / 2, z);
  p.add(mesh);
  return mesh;
}

/** A smooth ball (never the faceted icosahedron) centred at (x, y, z). */
export function sph(p: THREE.Object3D, r: number, c: C, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 7), m(c));
  mesh.position.set(x, y, z);
  p.add(mesh);
  return mesh;
}

/** Four fat square legs under a w x d top. */
export function legs(p: THREE.Object3D, w: number, d: number, h: number, t: number, c: C, ins = 0.05, y = 0): void {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(p, t, h, t, c, sx * (w / 2 - ins - t / 2), y, sz * (d / 2 - ins - t / 2), t * 0.3);
}

/** A fat candle on a brass dish with its flame (light 0 = glow only). */
export function fatCandle(p: THREE.Object3D, x: number, y: number, z: number, h = 0.2, light = 0, r = 0.055): void {
  cy(p, r * 2.1, r * 2.4, 0.04, brass(), x, y, z, 10);
  cy(p, r, r * 1.08, h, 'cream', x, y + 0.04, z, 8);
  cy(p, r * 1.15, r * 1.15, 0.025, 'white', x, y + 0.04 + h - 0.02, z, 8);
  fire(p, x, y + 0.04 + h, z, 0.065, light, 3);
}

/** A chunky tankard (1.3x the old prop). */
export function tankard(p: THREE.Object3D, x: number, y: number, z: number, c: C = 'oak', foam = true): void {
  cy(p, 0.095, 0.105, 0.2, c, x, y, z, 10);
  cy(p, 0.108, 0.108, 0.04, iron('steel'), x, y + 0.03, z, 10);
  rb(p, 0.05, 0.13, 0.05, c, x + 0.13, y + 0.04, z, 0.02);
  if (foam) cy(p, 0.09, 0.1, 0.045, 'cream', x, y + 0.19, z, 10);
}

/** A bellied barrel, 0.9 tall at s = 1: fat hoops, a sunk lid with a raised rim, a big brass spigot. */
export function fatBarrel(g: THREE.Object3D, x = 0, y = 0, z = 0, s = 1, wood: PaletteName = 'oak', hoop: C = iron('steel'), lid: PaletteName = 'tan', spigot = true): THREE.Group {
  const b = new THREE.Group();
  cy(b, 0.42, 0.34, 0.3, wood, 0, 0, 0, 14);
  cy(b, 0.42, 0.42, 0.3, wood, 0, 0.3, 0, 14);
  cy(b, 0.34, 0.42, 0.3, wood, 0, 0.6, 0, 14);
  for (const [hy, r] of [[0.07, 0.385], [0.74, 0.385]] as const) cy(b, r, r, 0.09, hoop, 0, hy, 0, 14);
  cy(b, 0.435, 0.435, 0.06, hoop, 0, 0.42, 0, 14);
  // The head: a raised disc ON the body's top cap (top 0.925, never level with the cap at 0.9: equal heights z-fight = the 'glitching barrel tops', 2 Dec).
  cy(b, 0.29, 0.31, 0.025, lid, 0, 0.9, 0, 14);
  if (spigot) {
    const sp = cy(b, 0.05, 0.05, 0.16, brass(), 0, 0, 0, 8);
    sp.rotation.x = Math.PI / 2;
    sp.position.set(0, 0.26, 0.46);
    rb(b, 0.07, 0.12, 0.07, brass(), 0, 0.28, 0.5, 0.02);
  }
  b.position.set(x, y, z);
  b.scale.setScalar(s);
  g.add(b);
  return b;
}

// ---------- tavern ----------

/** Raised oak panels with a diamond echoing the runner. The central tankard overlays them at z=.455. */
function carvedBar(g: THREE.Group): void {
  bx(g, 1, 0.84, 0.78, 'oak', 0, 0.12, 0, 0);
  rb(g, 0.94, 0.68, 0.1, 'walnut', 0, 0.23, 0.38, 0.045);
  rb(g, 0.78, 0.38, 0.03, 'oak', 0, 0.375, 0.43, 0.013);
  bx(g, 0.21, 0.21, 0.006, 'walnut', 0, 0.46, 0.446, 0).rotation.z = Math.PI / 4;
  bx(g, 0.095, 0.095, 0.005, brass(), 0, 0.5175, 0.45, 0).rotation.z = Math.PI / 4;
  // Two flush oak boards with a recessed walnut join and a honey lip, still 1.12 high.
  bx(g, 1, 0.16, 0.46, 'oak', 0, 0.96, -0.25, 0);
  bx(g, 1, 0.155, 0.04, 'walnut', 0, 0.96, 0, 0);
  bx(g, 1, 0.16, 0.38, 'oak', 0, 0.96, 0.21, 0);
  // Match the bullnose end caps where they meet the boards.
  bx(g, 1, 0.16, 0.08, 'sand', 0, 0.96, 0.44, 0);
}

/** Tiles along x, so nothing is rounded on its x ends. */
function barRun(g: THREE.Group, w: number, style: 'bar' | 'counter' | 'extension'): void {
  bx(g, w, 0.12, 0.84, 'walnut', 0, 0, 0, 0);
  if (style === 'bar') {
    carvedBar(g);
  } else {
    bx(g, w, 0.84, 0.78, 'oak', 0, 0.12, 0, 0);
    const n = Math.max(1, Math.round(w * 2));
    const pw = w / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + pw * (i + 0.5);
      rb(g, pw - 0.1, 0.54, 0.1, 'clay', x, 0.26, 0.38, 0.05);
      rb(g, pw - 0.24, 0.3, 0.04, 'sand', x, 0.38, 0.43, 0.02);
    }
    bx(g, w, 0.16, 0.96, 'clay', 0, 0.96, 0, 0);
  }
  const nose = cy(g, 0.08, 0.08, w, style === 'bar' ? 'sand' : 'clay', 0, 0, 0, 10);
  nose.rotation.z = Math.PI / 2;
  nose.position.set(0, 1.04, 0.48);
  bx(g, w, 0.035, 0.03, 'sand', 0, 0.925, 0.4, 0);
  const rail = cy(g, 0.05, 0.05, w, brass(), 0, 0, 0, 8);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, 0.22, 0.54);
  for (const x of w > 1.5 ? [-w / 2 + 0.3, w / 2 - 0.3] : [0]) rb(g, 0.08, 0.2, 0.16, brass(), x, 0.12, 0.46, 0.03);
  // Staff side: an open shelf under the top with mugs and a cloth.
  bx(g, w - 0.08, 0.5, 0.06, 'walnut', 0, 0.3, -0.38, 0);
  bx(g, w - 0.06, 0.05, 0.16, 'clay', 0, 0.55, -0.46, 0);
  for (let i = 0; i < Math.max(1, Math.round(w * 2)); i++) cy(g, 0.075, 0.08, 0.15, i % 2 ? 'cream' : 'tan', -w / 2 + 0.25 + i * 0.5, 0.6, -0.46, 8);
  bx(g, 0.22, 0.24, 0.03, 'cream', w / 2 - 0.22, 0.78, -0.42, 0);
  if (style === 'counter') {
    rb(g, 0.24, 0.05, 0.24, iron('dusk'), w / 2 - 0.3, 1.12, -0.2, 0.02);
    cy(g, 0.08, 0.08, 0.2, glow('butter', 1.2), w / 2 - 0.3, 1.17, -0.2, 8);
    rb(g, 0.26, 0.05, 0.26, iron('dusk'), w / 2 - 0.3, 1.37, -0.2, 0.02);
  }
}

/** The square tavern table (2 x 1 cells): a fat clay top on an oak apron, four heavy walnut legs, a red runner and a fat candle. Top 0.82. */
function table(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.98, 0.15, d * 0.94, 'clay', 0, 0.67, 0, 0.06, 2);
  rb(g, w * 0.84, 0.12, d * 0.74, 'oak', 0, 0.56, 0, 0.03);
  legs(g, w * 0.94, d * 0.9, 0.62, 0.18, 'walnut', 0.04);
  // The gold braid runs over both edges, framing the same lozenge as the chair backs.
  // Keep the stitching below the folded map (0.84) and the centre clear for the candle.
  bx(g, w * 0.48, 0.014, d * 0.968, 'crimson', 0, 0.82, 0, 0);
  for (const s of [-1, 1]) {
    bx(g, 0.04, 0.006, d * 0.98, 'gold', s * w * 0.2, 0.831, 0, 0);
    bx(g, w * 0.48, 0.32, 0.028, 'crimson', 0, 0.5, s * d * 0.47, 0);
    const z = s * d * 0.486;
    for (const side of [-1, 1]) bx(g, 0.04, 0.269, 0.012, 'gold', side * w * 0.2, 0.56, z, 0);
    bx(g, w * 0.42, 0.035, 0.012, 'gold', 0, 0.525, z, 0);
    bx(g, 0.118, 0.118, 0.012, 'gold', 0, 0.63, z, 0).rotation.z = Math.PI / 4;
  }
  fatCandle(g, 0, 0.83, 0, 0.2);
}

function longTable(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.98, 0.15, d * 0.92, 'sand', 0, 0.67, 0, 0.06, 2);
  rb(g, w * 0.9, 0.12, d * 0.66, 'oak', 0, 0.56, 0, 0.03);
  for (const x of [-w / 2 + 0.22, 0, w / 2 - 0.22]) for (const s of [-1, 1]) rb(g, 0.17, 0.6, 0.17, 'oak', x, 0, s * (d / 2 - 0.17), 0.05);
  for (const x of [-w / 4, w / 4]) tankard(g, x, 0.82, 0.1, 'walnut', false);
}

/** The tavern chair: a fat seat with a red pad, four stout legs and ONE solid rounded back (no thin slats). Seat top 0.52. */
function chair(g: THREE.Group): void {
  // Six-sided feet under the cushion leave room for embroidery on every chair.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cy(g, 0.09, 0.075, 0.4, 'walnut', sx * 0.26, 0, sz * 0.24 + 0.01, 6);
  rb(g, 0.74, 0.14, 0.7, 'oak', 0, 0.36, 0.02, 0.06);
  bx(g, 0.56, 0.035, 0.5, 'crimson', 0, 0.49, 0.06, 0.012);
  for (const sx of [-1, 1]) cy(g, 0.08, 0.08, 0.6, 'walnut', sx * 0.27, 0.48, -0.27, 8);
  rb(g, 0.72, 0.44, 0.15, 'oak', 0, 0.8, -0.27, 0.12, 2);
  // Both faces of the same cloth panel show, even when a guest is sitting in front.
  bx(g, 0.46, 0.24, 0.18, 'crimson', 0, 0.9, -0.27, 0);
  bx(g, 0.125, 0.125, 0.196, 'gold', 0, 0.9575, -0.27, 0).rotation.z = Math.PI / 4;
}

/** A stool: a fat round cushion on a wooden disc, four splayed stout legs and a foot ring. Seat top = h + 0.12. */
function stool(g: THREE.Group, h = 0.56, seat: PaletteName = 'crimson', wood: PaletteName = 'oak'): void {
  cy(g, 0.31, 0.31, 0.05, 'walnut', 0, h - 0.03, 0, 14);
  cy(g, 0.34, 0.33, 0.09, seat, 0, h + 0.01, 0, 14);
  cy(g, 0.28, 0.34, 0.035, seat, 0, h + 0.1, 0, 14);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    rod(g, [Math.cos(a) * 0.19, h, Math.sin(a) * 0.19], [Math.cos(a) * 0.31, 0, Math.sin(a) * 0.31], 0.07, wood, 8);
  }
  ring(g, 0.24, 0.035, 'walnut', 0, h * 0.36, 0, 12);
}

function plankStool(g: THREE.Group): void {
  legs(g, 0.58, 0.58, 0.36, 0.15, 'sand', 0.02);
  rb(g, 0.64, 0.13, 0.64, 'oak', 0, 0.35, 0, 0.06, 2);
  for (const z of [-0.1, 0.1]) bx(g, 0.56, 0.008, 0.02, 'walnut', 0, 0.476, z, 0);
}

/** A bench: one fat plank on two slab ends with a stretcher. Top 0.46. */
function bench(g: THREE.Group, w: number, top: PaletteName = 'oak', leg: PaletteName = 'walnut', cushion?: PaletteName): void {
  rb(g, w * 0.97, 0.13, 0.56, top, 0, 0.33, 0, 0.06, 2);
  for (const x of [-w / 2 + 0.22, w / 2 - 0.22]) rb(g, 0.15, 0.34, 0.46, leg, x, 0, 0, 0.05);
  rb(g, w - 0.5, 0.09, 0.09, leg, 0, 0.12, 0, 0.03);
  if (cushion) {
    rb(g, w * 0.88, 0.09, 0.46, cushion, 0, 0.44, 0, 0.045, 2);
    for (const x of [-w / 4, w / 4]) sph(g, 0.035, 'gold', x, 0.53, 0);
  }
}

/** 21 Dec salon look: the plain bench is a warm oak bench with slab ends, two back posts, a low back rail and one red seat pad (same footprint, seat top 0.46 as before). */
function plainBench(g: THREE.Group, w: number): void {
  rb(g, w * 0.96, 0.13, 0.52, 'oak', 0, 0.27, 0.02, 0.06, 1);
  bx(g, w * 0.94, 0.04, 0.07, 'tan', 0, 0.38, 0.265, 0);
  for (const x of [-w / 2 + 0.22, w / 2 - 0.22]) rb(g, 0.15, 0.3, 0.44, 'walnut', x, 0, 0.02, 0.05, 1);
  bx(g, w - 0.5, 0.08, 0.08, 'walnut', 0, 0.1, 0.02, 0);
  for (const x of [-w / 2 + 0.16, w / 2 - 0.16]) bx(g, 0.12, 0.5, 0.12, 'walnut', x, 0.34, -0.2, 0);
  rb(g, w * 0.94, 0.3, 0.1, 'oak', 0, 0.58, -0.2, 0.05, 1);
  bx(g, w * 0.94, 0.035, 0.1, 'tan', 0, 0.86, -0.2, 0);
  rb(g, w * 0.74, 0.06, 0.4, 'crimson', 0, 0.4, 0.05, 0.03, 1);
  // Two wooden pegs on each end slab: a plain piece, well made (no metal at common rank).
  for (const s of [-1, 1]) for (const y of [0.08, 0.22]) cy(g, 0.022, 0.022, 0.02, 'sand', s * (w / 2 - 0.22 + 0.085), y, 0.02, 5).rotation.z = Math.PI / 2;
}

/** ICONS R12: the plank bench = THREE loose boards with gaps and iron nail heads on walnut slab ends (the plain bench is one sand slab). Top 0.46. */
function plankBench(g: THREE.Group, w: number): void {
  const bd = 0.17;
  [-0.19, 0, 0.19].forEach((z, i) => {
    rb(g, w * 0.97 - (i === 1 ? 0.06 : 0), 0.13, bd, i === 1 ? 'tan' : 'oak', 0, 0.33, z, 0.05, 2);
    for (const x of [-w / 2 + 0.22, w / 2 - 0.22]) bx(g, 0.05, 0.02, 0.05, iron('dusk'), x, 0.455, z, 0);
  });
  for (const x of [-w / 2 + 0.22, w / 2 - 0.22]) rb(g, 0.15, 0.34, 0.46, 'walnut', x, 0, 0, 0.05);
  rb(g, w - 0.5, 0.09, 0.09, 'walnut', 0, 0.12, 0, 0.03);
}

/** The settle (sofa): a high panelled back, fat arms with brass balls and one long cushion. */
function settle(g: THREE.Group, w: number): void {
  rb(g, w * 0.94, 0.4, 0.66, 'oak', 0, 0, 0.02, 0.05);
  rb(g, w * 0.98, 1.24, 0.16, 'oak', 0, 0.26, -0.27, 0.1, 2);
  for (let i = 0; i < 3; i++) rb(g, w * 0.25, 0.46, 0.04, 'clay', (i - 1) * w * 0.29, 0.92, -0.18, 0.03);
  rb(g, w * 0.8, 0.16, 0.58, 'crimson', 0, 0.38, 0.06, 0.07, 2);
  rb(g, w * 0.8, 0.34, 0.12, 'red', 0, 0.52, -0.16, 0.06, 2);
  for (const s of [-1, 1]) {
    rb(g, 0.17, 0.78, 0.7, 'walnut', s * (w / 2 - 0.085), 0, 0.02, 0.07, 2);
    sph(g, 0.085, brass(), s * (w / 2 - 0.085), 0.82, 0.3);
  }
}

/** The register: a fat wooden till with a cream price window, round keys, a brass crank and an open coin tray. */
function register(g: THREE.Group): void {
  rb(g, 0.72, 0.1, 0.54, 'walnut', 0, 0, 0, 0.03);
  rb(g, 0.64, 0.24, 0.46, 'oak', 0, 0.09, 0, 0.06, 2);
  rb(g, 0.56, 0.3, 0.2, 'clay', 0, 0.3, -0.12, 0.07, 2);
  rb(g, 0.4, 0.15, 0.03, 'cream', 0, 0.39, -0.02, 0.012);
  bx(g, 0.22, 0.035, 0.012, 'walnut', -0.04, 0.45, 0, 0);
  for (let i = 0; i < 3; i++) cy(g, 0.05, 0.055, 0.045, i === 1 ? 'crimson' : 'cream', -0.17 + i * 0.17, 0.33, 0.12, 8);
  // Crank on the right, coin tray pulled out at the front.
  rod(g, [0.32, 0.36, -0.1], [0.42, 0.36, -0.1], 0.03, brass());
  rod(g, [0.42, 0.36, -0.1], [0.42, 0.52, -0.1], 0.028, brass());
  sph(g, 0.055, 'crimson', 0.42, 0.55, -0.1);
  rb(g, 0.5, 0.1, 0.14, 'walnut', 0, 0.1, 0.25, 0.03);
  for (const x of [-0.13, 0.02, 0.15]) cy(g, 0.055, 0.055, 0.035, brass(), x, 0.2, 0.25, 8);
  cy(g, 0.055, 0.055, 0.035, brass(), 0.02, 0.235, 0.25, 8);
  // A little banker's lamp on the left of the till. The enamel tiles and brass beads
  // stay below the lean room's shadow threshold and bake into the same palette batch.
  const tile = 0.057;
  const face = (x: number, y: number, z: number, colour: C, yaw?: number) => {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(tile, tile), m(colour));
    pane.position.set(-0.15 + tile * x, 0.59 + tile * y, -0.12 + tile * z);
    if (yaw === undefined) pane.rotation.x = -Math.PI / 2;
    else pane.rotation.y = yaw;
    g.add(pane);
  };
  // Only the outside faces of the stem, ivory diffuser and stepped shade.
  for (const s of [-1, 1]) {
    const front = s === 1 ? 0 : Math.PI;
    const side = s * Math.PI / 2;
    for (let y = 0.5; y < 4; y++) {
      face(0, y, s * 0.5, brass(), front);
      face(s * 0.5, y, 0, brass(), side);
    }
    for (let x = -3; x <= 3; x++) {
      const rim = Math.abs(x) === 3 ? brass() : 'green';
      face(x, 4.5, s * 1.5, rim, front);
      face(x, 5, s, rim);
      if (Math.abs(x) < 3) {
        face(x, 3.5, s, 'butter', front);
        face(x, 5.5, s * 0.5, 'green', front);
      }
    }
    for (const z of [-1, 0, 1]) face(s * 3.5, 4.5, z, brass(), side);
    for (const z of [-0.5, 0.5]) face(s * 2.5, 3.5, z, 'butter', side);
    face(s * 3, 5, 0, brass());
    face(s * 2.5, 5.5, 0, brass(), side);
  }
  for (let x = -2; x <= 2; x++) face(x, 6, 0, 'green');
}

/**
 * The tap stand: a slate drip base (tavern/barLooks3d.ts stands its glass gauges on the base front at x = +-0.22, so the base top
 * stays at 0.07), a fat silver tower with a cross beam, two brass spouts and two BIG paddle handles (red and green).
 */
function tapStand(g: THREE.Group): void {
  rb(g, 0.84, 0.07, 0.5, 'dusk', 0, 0, 0, 0.025);
  rb(g, 0.24, 0.42, 0.2, iron('silver'), 0, 0.07, -0.12, 0.06);
  rb(g, 0.8, 0.17, 0.2, iron('silver'), 0, 0.42, -0.12, 0.07, 2);
  rb(g, 0.2, 0.09, 0.03, glow('butter', 0.5), 0, 0.46, -0.015, 0.01);
  [-0.22, 0.22].forEach((x, i) => {
    cy(g, 0.055, 0.045, 0.13, brass(), x, 0.3, -0.04, 8);
    rb(g, 0.1, 0.1, 0.14, brass(), x, 0.4, -0.05, 0.03);
    // ICONS R12: two coloured handles must read at 32 px. OP-4 (owner 17 Dec: "the tap handles look odd": the square paddles read as two
    // bottles): classic beer-tap handles now, a brass collar, a round handle that widens to the top in the tap's colour, a cream label
    // band and a brass cap.
    cy(g, 0.05, 0.05, 0.07, brass(), x, 0.57, -0.11, 8);
    cy(g, 0.072, 0.04, 0.36, i === 0 ? 'crimson' : 'green', x, 0.64, -0.11, 8);
    cy(g, 0.075, 0.066, 0.07, 'cream', x, 0.85, -0.11, 8);
    cy(g, 0.055, 0.074, 0.045, brass(), x, 1.0, -0.11, 8);
  });
}

/**
 * THE TAVERN LOOP: the food counter on the bar: two oak steps, four dishes on them (tavern/kitchenDishes3d.ts COUNTER_SPOTS stands the plates
 * on the front step at y 0.1 and the back step at y 0.34), linen runners, a brass rail at the guests' side and a dark back like a crate.
 */
function foodCounter(g: THREE.Group): void {
  rb(g, 0.94, 0.1, 0.9, 'oak', 0, 0, 0, 0.03);
  rb(g, 0.94, 0.225, 0.44, 'walnut', 0, 0.1, -0.23, 0.03);
  rb(g, 0.96, 0.03, 0.46, 'oak', 0, 0.31, -0.23, 0.012);
  bx(g, 0.8, 0.008, 0.3, 'cream', 0, 0.098, 0.2, 0);
  bx(g, 0.8, 0.008, 0.3, 'cream', 0, 0.338, -0.23, 0);
  for (const x of [-0.44, 0.44]) cy(g, 0.022, 0.022, 0.12, brass(), x, 0.1, 0.41, 8);
  bx(g, 0.88, 0.028, 0.028, brass(), 0, 0.2, 0.41, 0);
  for (const x of [-0.22, 0.22]) bx(g, 0.3, 0.13, 0.012, 'tan', x, 0.15, -0.452, 0);
}

function bardStool(g: THREE.Group): void {
  stool(g, 0.72, 'crimson');
  sph(g, 0.04, 'gold', 0, 0.86, 0);
  const lute = sph(g, 0.18, 'clay', 0.2, 0.2, 0.3);
  lute.scale.set(1, 1.2, 0.5);
  rod(g, [0.2, 0.32, 0.3], [0.27, 0.76, 0.25], 0.04, 'walnut', 8);
  rb(g, 0.1, 0.1, 0.06, 'gold', 0.275, 0.74, 0.25, 0.02);
  cy(g, 0.055, 0.055, 0.012, 'walnut', 0.2, 0.22, 0.385, 8).rotation.x = Math.PI / 2;
}

function barrelTable(g: THREE.Group): void {
  fatBarrel(g, 0, 0, 0, 0.92, 'oak', iron('steel'), 'tan', false);
  cy(g, 0.47, 0.47, 0.07, 'tan', 0, 0.83, 0, 16);
  tankard(g, 0.12, 0.9, 0.08, 'oak');
}

// ---------- kitchen and brewing ----------

/** Big proud bricks in running bond on all four sides of a w x d block from y0 (KITCHEN K1): the same masonry from every camera side. */
function brickSides(g: THREE.Group, w: number, d: number, y0: number, rows: number, rowH: number, skipFront = false): void {
  const tones: PaletteName[] = ['tan', 'clay', 'tan', 'rust', 'tan'];
  let k = 0;
  const side = (len: number, at: (u: number) => [number, number], along: 'x' | 'z'): void => {
    for (let r = 0; r < rows; r++) {
      const n = Math.max(1, Math.round(len / 0.46)) + (r % 2);
      const bw = len / (n - (r % 2));
      for (let i = 0; i < n; i++) {
        const u0 = Math.max(-len / 2, -len / 2 + (i - (r % 2) * 0.5) * bw);
        const u1 = Math.min(len / 2, -len / 2 + (i + 1 - (r % 2) * 0.5) * bw);
        const [x, z] = at((u0 + u1) / 2);
        const l = u1 - u0 - 0.035;
        bx(g, along === 'x' ? l : 0.04, rowH - 0.035, along === 'x' ? 0.04 : l, tones[(k++ * 3 + r) % 5]!, x, y0 + r * rowH + 0.018, z, 0);
      }
    }
  };
  if (!skipFront) side(w, (u) => [u, d / 2], 'x');
  side(w, (u) => [u, -d / 2], 'x');
  side(d, (u) => [w / 2, u], 'z');
  side(d, (u) => [-w / 2, u], 'z');
}

/** The stove (2 x 1). K1 22 DEC (owner: ugly kitchen, a bare orange box from behind): a cast-iron range set in BRICK, the same masonry on all
 *  four sides; a warm black plate, an arched glowing firebox, an oven door with a brass bar, and on the back an ash door whose slots glow, with
 *  the iron pipe running up from it. Pot, pan, plate height and flue height are unchanged. */
function stove(g: THREE.Group, w: number): void {
  rb(g, w * 0.98, 0.12, 0.92, 'oak', 0, 0, 0, 0.03);
  rb(g, w * 0.92, 0.76, 0.8, 'oak', 0, 0.1, 0, 0.03);
  brickSides(g, w * 0.92, 0.8, 0.12, 3, 0.235, true);
  // The front: brick pillars at the ends and in the middle, the iron doors between them.
  for (const x of [-w * 0.425, w * 0.055, w * 0.425]) for (let r = 0; r < 3; r++) bx(g, 0.15, 0.2, 0.05, r % 2 ? 'clay' : 'tan', x, 0.138 + r * 0.235, 0.405, 0);
  rb(g, w * 0.99, 0.1, 0.92, iron('walnut'), 0, 0.84, 0, 0.04);
  rod(g, [-w * 0.47, 0.8, 0.49], [w * 0.47, 0.8, 0.49], 0.035, iron('gold'), 8);
  // Firebox (left): a dark arch, the glow and three fat bars.
  rb(g, 0.72, 0.5, 0.08, iron('outline'), -0.37, 0.18, 0.41, 0.12);
  rb(g, 0.6, 0.38, 0.05, glow('orange', 1.3), -0.37, 0.22, 0.45, 0.08);
  for (let i = 0; i < 3; i++) bx(g, 0.055, 0.38, 0.05, iron('outline'), -0.54 + i * 0.17, 0.22, 0.47, 0);
  // Oven door (right) with a brass bar handle.
  rb(g, 0.5, 0.46, 0.07, iron('outline'), 0.48, 0.2, 0.41, 0.05);
  rod(g, [0.3, 0.55, 0.48], [0.66, 0.55, 0.48], 0.035, iron('gold'), 8);
  for (const x of [0.34, 0.62]) bx(g, 0.05, 0.05, 0.07, iron('gold'), x, 0.525, 0.44, 0);
  // The back: an iron ash door under the pipe, its slots glowing, and a brass latch.
  rb(g, 0.54, 0.4, 0.05, iron('outline'), -0.5, 0.2, -0.425, 0.05);
  for (let i = 0; i < 3; i++) bx(g, 0.34, 0.045, 0.02, glow('orange', 1.3), -0.5, 0.28 + i * 0.09, -0.45, 0);
  bx(g, 0.05, 0.13, 0.04, iron('gold'), -0.28, 0.33, -0.455, 0);
  // Copper pot with a stew and a ladle, and a pan.
  cy(g, 0.27, 0.23, 0.3, iron('clay'), 0.45, 0.94, 0.06, 14);
  cy(g, 0.30, 0.30, 0.065, iron('gold'), 0.45, 1.18, 0.06, 14);
  cy(g, 0.21, 0.21, 0.02, 'crimson', 0.45, 1.235, 0.06, 12);
  rod(g, [0.55, 1.22, 0.06], [0.84, 1.36, 0.14], 0.03, 'tan', 8);
  cy(g, 0.2, 0.17, 0.07, iron('outline'), -0.3, 0.94, 0.12, 12);
  rod(g, [-0.3, 0.99, 0.28], [-0.3, 1.0, 0.56], 0.032, 'tan', 8);
  // The iron stovepipe on a brick collar, brass bands and a conical rain cap (a finished top from every side, OP-3).
  rb(g, 0.46, 0.16, 0.36, 'tan', -0.66, 0.93, -0.26, 0.03);
  cy(g, 0.16, 0.16, 0.86, iron('walnut'), -0.66, 1.04, -0.26, 10);
  cy(g, 0.2, 0.2, 0.09, iron('gold'), -0.66, 1.4, -0.26, 10);
  cy(g, 0.21, 0.21, 0.1, iron('gold'), -0.66, 1.88, -0.26, 10);
  cy(g, 0.04, 0.32, 0.22, iron('walnut'), -0.66, 1.98, -0.26, 10);
  sph(g, 0.05, iron('gold'), -0.66, 2.21, -0.26);
  fire(g, -0.37, 0.22, 0.48, 0.1, 2.5, 3.2);
}

/** The serving hatch owns its low canopy and bell. Stocked plates stand on the 0.90 high worktop.
 *  21 Dec look round (point 2): an oak worktop with a worn tan front edge, plank seams on back and sides, a real crimson awning with a
 *  scalloped cream edge front and back, a brass bell on a visible hook and one empty wooden dish as the sign of the place. */
function hatch(g: THREE.Group, w: number): void {
  rb(g, w * 0.95, 0.8, 0.8, 'oak', 0, 0, 0, 0.05);
  for (const x of [-w / 4, w / 4]) {
    rb(g, w * 0.4, 0.54, 0.07, 'walnut', x, 0.14, 0.39, 0.05);
    sph(g, 0.045, brass(), x + (x < 0 ? 1 : -1) * w * 0.14, 0.44, 0.44);
  }
  // K1 22 DEC: the back is the cook's side: a dark niche with a shelf of plates on edge and a stack of bowls, not a bare board.
  bx(g, w * 0.8, 0.56, 0.02, 'walnut', 0, 0.14, -0.405, 0);
  for (const y of [0.1, 0.4, 0.7]) bx(g, w * 0.86, 0.05, 0.1, 'tan', 0, y, -0.44, 0);
  for (const s of [-1, 1]) bx(g, 0.08, 0.65, 0.1, 'tan', s * w * 0.42, 0.1, -0.44, 0);
  for (let i = 0; i < 4; i++) cy(g, 0.115, 0.115, 0.03, i === 2 ? 'sand' : 'cream', -w * 0.29 + i * 0.27, 0.45, -0.435, 10).rotation.x = Math.PI / 2;
  for (const x of [-w * 0.3, -w * 0.12]) cy(g, 0.075, 0.055, 0.12, 'clay', x, 0.15, -0.44, 8);
  rb(g, 0.42, 0.2, 0.06, 'sand', w * 0.2, 0.15, -0.44, 0.03);
  for (const s of [-1, 1]) for (const z of [-0.14, 0.14]) bx(g, 0.02, 0.66, 0.025, 'walnut', s * (w * 0.475 + 0.005), 0.08, z, 0);
  bx(g, w * 0.92, 0.04, 0.035, brass(), 0, 0.72, 0.406, 0);
  rb(g, w * 0.99, 0.1, 0.92, 'oak', 0, 0.78, 0, 0.05, 2);
  rb(g, w * 0.99, 0.045, 0.1, 'tan', 0, 0.865, 0.44, 0.02);
  for (const x of [-w / 2 + 0.13, w / 2 - 0.13]) {
    rb(g, 0.15, 0.78, 0.15, 'walnut', x, 0.88, -0.3, 0.05);
    bx(g, 0.17, 0.06, 0.17, brass(), x, 1.43, -0.3, 0);
  }
  rb(g, w * 0.98, 0.14, 0.26, 'oak', 0, 1.56, -0.3, 0.04);
  // The awning: a sloping crimson cloth over the worktop, a cream scalloped fringe front and back.
  const shade = rb(g, w * 0.97, 0.07, 0.62, 'crimson', 0, 1.57, -0.02, 0.03);
  shade.rotation.x = 0.26;
  const n = Math.max(4, Math.round(w * 4));
  for (let i = 0; i < n; i++) {
    const x = -w * 0.46 + ((i + 0.5) * w * 0.92) / n;
    const sw = (w * 0.92) / n;
    bx(g, sw * 0.96, 0.07, 0.03, i % 2 ? 'cream' : 'crimson', x, 1.5, 0.3, 0);
    bx(g, sw * 0.96, 0.07, 0.03, i % 2 ? 'cream' : 'crimson', x, 1.64, -0.31, 0);
  }
  bx(g, w * 0.98, 0.07, 0.07, 'walnut', 0, 1.455, 0.23, 0);
  // The bell hangs on a brass hook off the front post-beam; the only glint.
  rod(g, [w * 0.36, 1.455, 0.23], [w * 0.36, 1.455, 0.32], 0.02, brass(), 5);
  cy(g, 0.04, 0.105, 0.13, brass(), w * 0.36, 1.31, 0.32, 8);
  cy(g, 0.032, 0.032, 0.05, brass(), w * 0.36, 1.27, 0.32, 6);
  // One empty wooden dish: a sign of use, off to the side of the real plate.
  cy(g, 0.17, 0.12, 0.05, 'walnut', -w * 0.3, 0.88, 0.1, 10);
}

function brewing(g: THREE.Group): void {
  fatBarrel(g, 0, 0, 0, 1.15, 'oak', iron('steel'), 'tan');
  // A fat brass bung with a glass airlock bubble.
  cy(g, 0.1, 0.12, 0.09, brass(), 0, 1.04, 0, 10);
  rod(g, [0, 1.12, 0], [0, 1.26, 0], 0.035, brass(), 8);
  sph(g, 0.09, glass('cyan', 0.6), 0, 1.33, 0);
  // A tankard carved into the sign between the hoops. Step the foam over the rim.
  rb(g, 0.4, 0.26, 0.048, 'walnut', 0, 0.566, 0.47, 0.022);
  bx(g, 0.17, 0.135, 0.014, 'tan', -0.035, 0.6, 0.499, 0);
  bx(g, 0.1, 0.11, 0.012, 'tan', 0.09, 0.615, 0.497, 0);
  bx(g, 0.05, 0.05, 0.012, 'walnut', 0.075, 0.645, 0.501, 0);
  bx(g, 0.21, 0.045, 0.018, 'cream', -0.035, 0.73, 0.502, 0);
  bx(g, 0.09, 0.035, 0.014, 'cream', -0.055, 0.765, 0.5, 0);
}

function crate(g: THREE.Group): void {
  rb(g, 0.8, 0.74, 0.8, 'tan', 0, 0.02, 0, 0.03);
  for (const y of [0, 0.66]) for (const s of [-1, 1]) {
    rb(g, 0.88, 0.12, 0.1, 'oak', 0, y, s * 0.39, 0.03);
    rb(g, 0.1, 0.12, 0.88, 'oak', s * 0.39, y, 0, 0.03);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(g, 0.11, 0.78, 0.11, 'oak', sx * 0.385, 0, sz * 0.385, 0.03);
  rod(g, [-0.31, 0.14, 0.41], [0.31, 0.64, 0.41], 0.045, 'oak', 4);
  rod(g, [0.41, 0.14, 0.31], [0.41, 0.64, -0.31], 0.045, 'oak', 4);
  rb(g, 0.72, 0.03, 0.72, 'sand', 0, 0.76, 0, 0.01);
}

/** K1 22 DEC: an oak butcher's block: a thick striped top, open legs with an oak shelf (it was a blue steel sheet) and a full basket under it,
 *  round and readable from all sides. The top stays at 0.96 (KITCHEN_SURFACES). */
function prepTable(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.98, 0.2, d * 0.92, 'clay', 0, 0.76, 0, 0.05, 2);
  // Lighter end-grain staves let into the top, flush but for a hair (the block is reddish oak: tan went grey in the moonlight).
  for (const x of [-0.36, 0, 0.36]) bx(g, w * 0.09, 0.008, d * 0.84, 'tan', x * w, 0.956, 0, 0);
  rb(g, w * 0.9, 0.12, d * 0.8, 'oak', 0, 0.66, 0, 0.02);
  legs(g, w * 0.94, d * 0.88, 0.78, 0.18, 'oak', 0.03);
  for (const z of [-0.24, 0, 0.24]) bx(g, w * 0.86, 0.06, 0.2, 'tan', 0, 0.24, z * d, 0);
  // The basket of roots and greens, and a crock beside it.
  cy(g, 0.27, 0.21, 0.22, 'sand', -w * 0.2, 0.3, 0, 12);
  cy(g, 0.285, 0.285, 0.05, 'oak', -w * 0.2, 0.48, 0, 12);
  for (const [dx, dz, c] of [[-0.11, 0.07, 'crimson'], [0.1, 0.08, 'orange'], [0.01, -0.12, 'green']] as const) sph(g, 0.12, c, -w * 0.2 + dx, 0.53, dz);
  cy(g, 0.15, 0.13, 0.24, 'clay', w * 0.22, 0.3, 0, 10);
  cy(g, 0.16, 0.16, 0.04, 'cream', w * 0.22, 0.53, 0, 10);
  // Chopping board with a cleaver, three fat vegetables.
  rb(g, 0.54, 0.06, 0.38, 'sand', -0.3, 0.955, 0.02, 0.025);
  rb(g, 0.24, 0.02, 0.1, iron('silver'), -0.34, 1.015, 0.08, 0.008);
  rb(g, 0.13, 0.045, 0.06, 'walnut', -0.16, 1.015, 0.08, 0.02);
  for (const [x, z, c] of [[0.26, -0.08, 'orange'], [0.46, 0.02, 'green'], [0.34, 0.12, 'butter']] as const) sph(g, 0.09, c, x, 1.04, z);
}

function sink(g: THREE.Group): void {
  // TC19-5 (artist 19 Dec): the slate top, navy water and steel pump read as a plain BLUE BOX beside the garden door. Now an oak washstand
  // with two plank doors, a carved sand-stone basin (a raised rim round a shallow pool), a walnut hand pump with a brass spout, a bucket.
  // K1 22 DEC: the stand is stone on all four sides (big proud blocks), so the trough is a trough from behind too.
  rb(g, 0.8, 0.66, 0.68, 'oak', 0, 0, -0.04, 0.03);
  for (const s of [-1, 1]) for (let r = 0; r < 3; r++) {
    const a = r % 2 ? 0.3 : 0.44;
    const y = 0.02 + r * 0.22;
    for (const [k, cx, len] of [[0, -0.42 + a / 2, a - 0.03], [1, a / 2, 0.84 - a - 0.03]] as const)
      bx(g, len, 0.19, 0.05, (r + k) % 2 ? 'sand' : 'tan', cx, y, -0.04 + s * 0.345, 0);
    bx(g, 0.05, 0.19, 0.6, r % 2 ? 'sand' : 'tan', s * 0.405, y, -0.04, 0);
  }
  rb(g, 0.88, 0.12, 0.76, 'sand', 0, 0.68, -0.04, 0.04);
  for (const z of [-0.36, 0.28]) rb(g, 0.88, 0.12, 0.12, 'sand', 0, 0.78, z, 0.04);
  for (const s of [-1, 1]) rb(g, 0.12, 0.12, 0.6, 'sand', s * 0.38, 0.78, -0.04, 0.04);
  bx(g, 0.64, 0.02, 0.52, 'tan', 0, 0.8, -0.04, 0);
  bx(g, 0.62, 0.02, 0.5, glass('cyan', 0.6), 0, 0.84, -0.04, 0);
  // The pump on the back rim: a walnut post, a brass cap and spout over the water, a walnut lever with a brass knob.
  rb(g, 0.14, 0.5, 0.14, 'walnut', 0.24, 0.9, -0.36, 0.04);
  rb(g, 0.18, 0.07, 0.18, brass(), 0.24, 1.4, -0.36, 0.03);
  rod(g, [0.24, 1.24, -0.3], [0.24, 1.16, -0.1], 0.045, brass(), 8);
  rod(g, [0.24, 1.44, -0.36], [0.02, 1.6, -0.36], 0.035, 'walnut', 8);
  sph(g, 0.05, brass(), 0.02, 1.6, -0.36);
  // A wooden bucket in the basin and two plates leaning on the front rim.
  cy(g, 0.12, 0.1, 0.18, 'oak', -0.2, 0.84, -0.18, 10);
  cy(g, 0.125, 0.125, 0.03, 'walnut', -0.2, 0.96, -0.18, 10);
  for (const x of [-0.06, 0.08]) cy(g, 0.12, 0.12, 0.025, 'cream', x, 0.9, 0.14, 10).rotation.x = 0.5;
}

// ---------- home ----------

/** The bed: a fat frame, a puffy mattress, a red blanket with a gold fold, two pillows, a round-topped headboard with brass balls. */
function bed(g: THREE.Group, w: number, d: number): void {
  const back = -d / 2;
  legs(g, w * 0.94, d * 0.94, 0.12, 0.2, 'walnut', 0);
  rb(g, w * 0.95, 0.26, d * 0.9, 'oak', 0, 0.08, 0.02, 0.06);
  rb(g, w * 0.88, 0.2, d * 0.82, 'cream', 0, 0.32, 0, 0.09);
  rb(g, w * 0.93, 0.16, d * 0.56, 'crimson', 0, 0.4, d * 0.17, 0.08, 2);
  rb(g, w * 0.93, 0.07, 0.14, 'gold', 0, 0.5, d * 0.17 - d * 0.28, 0.035);
  for (const x of [-w * 0.21, w * 0.21]) rb(g, w * 0.36, 0.16, 0.44, 'white', x, 0.47, back + 0.44, 0.08);
  rb(g, w * 0.96, 1.12, 0.18, 'oak', 0, 0, back + 0.1, 0.12, 2);
  rb(g, w * 0.7, 0.42, 0.04, 'clay', 0, 0.56, back + 0.2, 0.06);
  for (const s of [-1, 1]) {
    rb(g, 0.18, 1.2, 0.18, 'walnut', s * (w / 2 - 0.09), 0, back + 0.1, 0.06);
    sph(g, 0.11, brass(), s * (w / 2 - 0.09), 1.27, back + 0.1);
    rb(g, 0.17, 0.6, 0.17, 'walnut', s * (w / 2 - 0.085), 0, d / 2 - 0.09, 0.06);
  }
  rb(g, w * 0.94, 0.36, 0.13, 'oak', 0, 0.2, d / 2 - 0.09, 0.06);
}

/** A table lamp: a brass chamber stick with a ring handle and a fat candle (a real light). */
function candleLamp(g: THREE.Group): void {
  cy(g, 0.2, 0.22, 0.045, brass(), 0, 0, 0, 12);
  ring(g, 0.07, 0.025, brass(), 0.24, 0.05, 0, 10);
  cy(g, 0.085, 0.1, 0.06, brass(), 0, 0.04, 0, 10);
  cy(g, 0.06, 0.065, 0.24, 'cream', 0, 0.09, 0, 8);
  cy(g, 0.07, 0.07, 0.025, 'white', 0, 0.31, 0, 8);
  fire(g, 0, 0.33, 0, 0.07, 1.6, 3);
}

function pot(g: THREE.Group, c: PaletteName, rim: PaletteName, plant: (top: number) => void, r = 0.2): void {
  cy(g, r, r * 0.72, r * 1.4, c, 0, 0, 0, 12);
  cy(g, r * 1.14, r * 1.14, 0.07, rim, 0, r * 1.4 - 0.02, 0, 12);
  cy(g, r * 0.95, r * 0.95, 0.02, 'walnut', 0, r * 1.4 + 0.035, 0, 12);
  plant(r * 1.4 + 0.05);
}

function plant(g: THREE.Group): void {
  pot(g, 'clay', 'sand', (t) => {
    const leaves: [number, number, number, number, PaletteName][] = [[0, 0.16, 0, 0.17, 'green'], [0.13, 0.08, 0.06, 0.12, 'forest'], [-0.12, 0.1, -0.05, 0.13, 'forest'], [0.02, 0.32, -0.02, 0.11, 'lime']];
    for (const [x, y, z, r, c] of leaves) sph(g, r, c, x, t + y, z);
  });
}

function pottedFlowers(g: THREE.Group): void {
  pot(g, 'clay', 'sand', (t) => {
    sph(g, 0.15, 'forest', 0, t + 0.1, 0).scale.set(1.15, 0.8, 1.15);
    const blooms: [number, number, number, PaletteName][] = [[-0.11, 0.24, 0.04, 'red'], [0.1, 0.27, 0.02, 'butter'], [0, 0.33, -0.08, 'rose'], [0.02, 0.22, 0.13, 'white']];
    for (const [x, y, z, c] of blooms) {
      sph(g, 0.075, c, x, t + y, z);
      sph(g, 0.03, 'gold', x, t + y + 0.06, z);
    }
  });
}

function candleStand(g: THREE.Group): void {
  cy(g, 0.2, 0.24, 0.06, 'oak', 0, 0, 0, 12);
  cy(g, 0.06, 0.08, 0.3, 'oak', 0, 0.06, 0, 8);
  sph(g, 0.09, brass(), 0, 0.26, 0);
  cy(g, 0.16, 0.08, 0.06, brass(), 0, 0.36, 0, 10);
  cy(g, 0.065, 0.07, 0.2, 'cream', 0, 0.42, 0, 8);
  fire(g, 0, 0.62, 0, 0.07, 1.6, 3);
}

// ---------- outdoor lamps ----------

/** A standing lamp: a fat turned post and a big glowing glass shade under a wooden cap. */
function glassLamp(g: THREE.Group): void {
  // ICONS R12: a fat post and a 1.4x glass chimney with a brass band and a wide cap (it read as a bare pole at 32 px).
  cy(g, 0.26, 0.3, 0.1, 'oak', 0, 0, 0, 12);
  cy(g, 0.1, 0.13, 1.0, 'oak', 0, 0.1, 0, 8);
  sph(g, 0.15, 'walnut', 0, 0.6, 0);
  cy(g, 0.22, 0.12, 0.1, brass(), 0, 1.06, 0, 10);
  cy(g, 0.26, 0.3, 0.38, glow('butter', 0.6), 0, 1.14, 0, 12);
  for (const s of [-1, 1]) for (const t of [-1, 1]) rod(g, [s * 0.21, 1.15, t * 0.21], [s * 0.18, 1.52, t * 0.18], 0.019, 'dusk', 5);
  cy(g, 0.31, 0.31, 0.06, brass(), 0, 1.26, 0, 12);
  cy(g, 0.1, 0.34, 0.16, 'oak', 0, 1.52, 0, 12);
  sph(g, 0.07, brass(), 0, 1.71, 0);
  fire(g, 0, 1.28, 0, 0.05, 1.8, 3.5);
}

/** Shorten only the shaft. Bake the whole head at its new height, including flame anchors. */
function standTop(base: THREE.Group, drop: number): THREE.Group {
  const top = new THREE.Group();
  top.position.y = -drop;
  base.add(top);
  return top;
}

/** Midwinter adds its snow and bow to the same lowered head. */
export function lanternPost(base: THREE.Group): THREE.Group {
  const drop = 0.26;
  rb(base, 0.5, 0.12, 0.5, 'slate', 0, 0, 0, 0.04);
  rb(base, 0.34, 0.14, 0.34, 'steel', 0, 0.1, 0, 0.04);
  rb(base, 0.19, 2.2 - drop, 0.19, 'oak', 0, 0.2, 0, 0.05);
  const g = standTop(base, drop);
  rb(g, 0.26, 0.1, 0.26, 'walnut', 0, 2.36, 0, 0.03);
  // ICONS R12: a 1.5x box lantern (fat corner bars, a pointed roof, a foot) on a thicker bracket: at 32 px it read as a bare pole.
  rod(g, [0, 2.3, 0], [0, 2.32, 0.42], 0.055, iron('dusk'), 6);
  rod(g, [0, 1.9, 0.09], [0, 2.3, 0.34], 0.045, iron('dusk'), 6);
  rod(g, [0, 2.32, 0.4], [0, 2.22, 0.4], 0.03, iron('dusk'), 6);
  cy(g, 0.04, 0.3, 0.18, brass(), 0, 2.06, 0.4, 4).rotation.y = Math.PI / 4;
  rb(g, 0.32, 0.36, 0.32, glow('butter', 1.1), 0, 1.72, 0.4, 0.05);
  rb(g, 0.4, 0.06, 0.4, brass(), 0, 1.68, 0.4, 0.025);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(g, 0.05, 0.36, 0.05, iron('dusk'), sx * 0.16, 1.72, 0.4 + sz * 0.16, 0.012);
  cy(g, 0.06, 0.1, 0.1, iron('dusk'), 0, 1.58, 0.4, 6);
  fire(g, 0, 1.92, 0.4, 0.05, 2.2, 4.5);
  return g;
}

// ---------- round 1b: the thin stands, the trestle set, desks, grand chairs, wall lights ----------

function trestleTable(g: THREE.Group, w: number, d: number): void {
  rb(g, w * 0.98, 0.14, d * 0.94, 'oak', 0, 0.66, 0, 0.06, 2);
  for (const z of [-d * 0.16, d * 0.16]) bx(g, w * 0.92, 0.008, 0.022, 'walnut', 0, 0.8, z, 0);
  for (const x of [-w / 2 + 0.36, w / 2 - 0.36]) {
    rb(g, 0.18, 0.56, 0.2, 'walnut', x, 0.1, 0, 0.05);
    rb(g, 0.22, 0.12, d * 0.84, 'walnut', x, 0, 0, 0.05);
    rb(g, 0.16, 0.1, d * 0.74, 'walnut', x, 0.57, 0, 0.04);
  }
  rb(g, w - 0.6, 0.12, 0.1, 'walnut', 0, 0.26, 0, 0.04);
}

function trestleBench(g: THREE.Group, w: number): void {
  rb(g, w * 0.97, 0.13, 0.52, 'oak', 0, 0.33, 0, 0.06, 2);
  // ICONS R12: walnut crossed legs (the plank bench has slab ends, the plain bench sand ones) with a fat stretcher.
  for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) for (const s of [-1, 1]) rod(g, [x, 0.36, s * 0.04], [x, 0, s * 0.24], 0.075, 'walnut', 8);
  rb(g, w - 0.56, 0.1, 0.1, 'walnut', 0, 0.16, 0, 0.03);
}

function roundTable(g: THREE.Group, w: number): void {
  // 21 Dec look round (point 7): an OAK top (was a bleached sand disc) with a worn tan rim and two plank seams, a walnut foot.
  const r = w * 0.47;
  cy(g, r, r, 0.1, 'oak', 0, 0.7, 0, 22);
  cy(g, r * 0.9, r, 0.022, 'oak', 0, 0.798, 0, 22);
  cy(g, r * 1.01, r * 1.01, 0.03, 'tan', 0, 0.7, 0, 22);
  for (const x of [-r * 0.34, r * 0.34]) bx(g, 0.02, 0.006, r * 2 * Math.sqrt(1 - (x / r) ** 2) * 0.86, 'walnut', x, 0.82, 0, 0);
  cy(g, r * 0.9, r * 0.8, 0.07, 'walnut', 0, 0.63, 0, 22);
  cy(g, 0.17, 0.22, 0.64, 'walnut', 0, 0, 0, 12);
  cy(g, 0.42, 0.46, 0.08, 'walnut', 0, 0, 0, 14);
  fatCandle(g, 0, 0.82, 0, 0.2);
}

function desk(g: THREE.Group, w: number, d: number, wood: PaletteName, top: PaletteName, writing = false): void {
  rb(g, w * 0.98, 0.13, d * 0.9, top, 0, 0.71 - (top === 'oak' ? 0.04 : 0), 0, 0.055, 2);
  const ty = top === 'oak' ? 0.8 : 0.84;
  rb(g, 0.66, 0.62, d * 0.8, 'oak', w / 2 - 0.4, 0.08, 0, 0.05);
  for (const y of [0.16, 0.42]) {
    rb(g, 0.54, 0.22, 0.06, 'clay', w / 2 - 0.4, y, d * 0.39, 0.035);
    sph(g, 0.04, brass(), w / 2 - 0.4, y + 0.11, d * 0.43);
  }
  rb(g, 0.6, 0.1, d * 0.8, wood, w / 2 - 0.4, 0, 0, 0.03);
  for (const s of [-1, 1]) rb(g, 0.16, ty - 0.12, 0.16, wood, -w / 2 + 0.14, 0, s * (d * 0.43 - 0.09), 0.05);
  if (writing) {
    // ICONS R12: the writing desk's own props, 1.4x: a big parchment with a red seal, a fat inkpot with a TALL white quill feather, a candle.
    rb(g, 0.56, 0.03, 0.4, 'cream', -0.2, ty, 0.04, 0.012).rotation.y = 0.15;
    for (const z of [-0.06, 0.04, 0.14]) bx(g, 0.32, 0.008, 0.025, 'tan', -0.22, ty + 0.03, z, 0);
    cy(g, 0.05, 0.05, 0.02, 'crimson', -0.02, ty + 0.03, 0.16, 8);
    cy(g, 0.1, 0.12, 0.14, iron('navy'), 0.34, ty, -0.1, 10);
    cy(g, 0.06, 0.07, 0.04, brass(), 0.34, ty + 0.14, -0.1, 8);
    rod(g, [0.34, ty + 0.12, -0.1], [0.44, ty + 0.46, -0.2], 0.022, 'sand', 5);
    const plume = sph(g, 0.08, 'white', 0.43, ty + 0.44, -0.19);
    plume.scale.set(0.55, 2.4, 0.35);
    plume.rotation.z = -0.3;
    fatCandle(g, -w / 2 + 0.3, ty, -0.12, 0.2);
    return;
  }
  // Paper, a fat inkwell with a quill and a red book.
  rb(g, 0.4, 0.03, 0.3, 'cream', -0.18, ty, 0.03, 0.01).rotation.y = 0.2;
  cy(g, 0.075, 0.09, 0.1, 'night', 0.28, ty, -0.1, 8);
  rod(g, [0.28, ty + 0.06, -0.1], [0.37, ty + 0.3, -0.18], 0.022, 'white', 5);
  rb(g, 0.3, 0.1, 0.22, 'crimson', -w / 2 + 0.36, ty, -0.1, 0.03);
  bx(g, 0.24, 0.07, 0.2, 'cream', -w / 2 + 0.37, ty + 0.015, -0.1, 0);
}

function grandChair(g: THREE.Group, frame: PaletteName, cushion: PaletteName, backH: number, trim: PaletteName = 'gold'): void {
  const dark: PaletteName = frame === 'gold' ? 'orange' : 'walnut';
  legs(g, 0.7, 0.68, 0.36, 0.16, dark, 0.02);
  rb(g, 0.76, 0.14, 0.72, frame, 0, 0.32, 0.02, 0.06, 2);
  rb(g, 0.56, 0.1, 0.54, cushion, 0, 0.42, 0.06, 0.05, 2);
  rb(g, 0.72, backH + 0.06, 0.15, frame, 0, 0.44, -0.28, 0.12, 2);
  rb(g, 0.48, backH - 0.2, 0.05, cushion, 0, 0.56, -0.2, 0.05);
  for (const s of [-1, 1]) {
    rb(g, 0.13, 0.26, 0.6, frame, s * 0.32, 0.44, 0.03, 0.05);
    sph(g, 0.08, trim, s * 0.32, 0.72, 0.3);
    sph(g, 0.08, trim, s * 0.3, 0.5 + backH + 0.03, -0.28);
  }
  sph(g, 0.1, trim, 0, 0.5 + backH + 0.07, -0.28).scale.y = 1.3;
}

/** BIG-TAV-0 slice C (20 Dec): the gilded chair is limed oak (tan) with GILT edges (gold bands on the seat front, the arm tops and the
 *  crest rail) and a navy cushion with one crimson enamel boss: rich by its gilt, not solid butter-yellow plastic. */
function gildedChair(g: THREE.Group): void {
  grandChair(g, 'tan', 'navy', 0.6, 'gold');
  rb(g, 0.78, 0.05, 0.05, 'gold', 0, 0.36, 0.37, 0.02);
  rb(g, 0.74, 0.05, 0.17, 'gold', 0, 0.5 + 0.6 - 0.04, -0.28, 0.02);
  for (const s of [-1, 1]) rb(g, 0.14, 0.04, 0.6, 'gold', s * 0.32, 0.69, 0.03, 0.02);
  sph(g, 0.055, 'crimson', 0, 0.86, -0.17).scale.z = 0.5;
}

function coatRack(base: THREE.Group): void {
  const drop = 0.12;
  cy(base, 0.3, 0.34, 0.08, 'walnut', 0, 0, 0, 12);
  cy(base, 0.16, 0.24, 0.1, 'oak', 0, 0.07, 0, 10);
  cy(base, 0.075, 0.09, 1.86 - drop, 'oak', 0, 0.14, 0, 8);
  const g = standTop(base, drop);
  sph(g, 0.12, 'walnut', 0, 2.04, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    rod(g, [0, 1.76, 0], [Math.cos(a) * 0.26, 1.92, Math.sin(a) * 0.26], 0.04, 'walnut', 6);
    sph(g, 0.055, brass(), Math.cos(a) * 0.26, 1.93, Math.sin(a) * 0.26);
  }
  // ICONS R12: a wide red cloak with a hood on the front hook, a fat green wide-brim hat ON TOP and a satchel on the side hook, so the
  // stand reads as a coat rack at 32 px (it was a pole with a red smear).
  const cloak = cy(g, 0.16, 0.4, 1.05, 'crimson', 0.15, 0.78, 0.19, 12);
  cloak.scale.z = 0.55;
  cloak.rotation.y = -Math.PI / 4;
  sph(g, 0.15, 'red', 0.16, 1.8, 0.2).scale.set(1, 0.9, 0.8);
  bx(g, 0.05, 0.6, 0.03, 'gold', 0.29, 1.1, 0.33, 0).rotation.y = -Math.PI / 4;
  cy(g, 0.36, 0.36, 0.05, 'forest', 0, 2.1, 0, 14);
  cy(g, 0.17, 0.21, 0.24, 'green', 0, 2.14, 0, 12);
  cy(g, 0.215, 0.215, 0.05, 'butter', 0, 2.16, 0, 12);
  rod(g, [-0.18, 1.92, -0.18], [-0.24, 1.6, -0.12], 0.025, 'walnut', 5);
  rb(g, 0.26, 0.24, 0.12, 'oak', -0.24, 1.38, -0.12, 0.05, 2).rotation.y = Math.PI / 4;
}

function bannerStand(base: THREE.Group): void {
  const drop = 0.2;
  rb(base, 0.6, 0.1, 0.34, 'walnut', 0, 0, -0.05, 0.04);
  rb(base, 0.26, 0.12, 0.22, 'oak', 0, 0.08, -0.05, 0.04);
  cy(base, 0.065, 0.075, 2.14 - drop, 'oak', 0, 0.16, -0.05, 8);
  const g = standTop(base, drop);
  rod(g, [-0.38, 2.16, -0.02], [0.38, 2.16, -0.02], 0.045, 'oak', 8);
  for (const s of [-1, 1]) sph(g, 0.07, brass(), s * 0.4, 2.16, -0.02);
  // ICONS R12: the cloth 1.25x wider and longer with a gold hem and a big gold crest (shield + crown points), so the flag reads at 32 px.
  rb(g, 0.74, 1.22, 0.07, 'crimson', 0, 0.92, 0.02, 0.03);
  for (const s of [-1, 1]) {
    const t = rb(g, 0.37, 0.28, 0.07, 'crimson', s * 0.185, 0.76, 0.02, 0.03);
    t.rotation.z = s * 0.55;
  }
  rb(g, 0.76, 0.1, 0.085, 'gold', 0, 2.02, 0.025, 0.03);
  rb(g, 0.76, 0.07, 0.085, 'gold', 0, 1.0, 0.025, 0.03);
  const crest = sph(g, 0.22, 'gold', 0, 1.5, 0.06);
  crest.scale.set(0.9, 1.05, 0.22);
  sph(g, 0.12, 'red', 0, 1.5, 0.115).scale.set(1, 1, 0.3);
  for (const x of [-0.12, 0, 0.12]) cy(g, 0, 0.05, 0.14, 'gold', x, 1.72, 0.06, 4);
  sph(g, 0.09, brass(), 0, 2.36, -0.05);
}

function candelabra(g: THREE.Group): void {
  cy(g, 0.2, 0.24, 0.06, brass(), 0, 0, 0, 12);
  cy(g, 0.055, 0.075, 0.42, brass(), 0, 0.05, 0, 8);
  sph(g, 0.085, brass(), 0, 0.26, 0);
  rod(g, [-0.26, 0.47, 0], [0.26, 0.47, 0], 0.04, brass(), 8);
  for (const x of [-0.26, 0, 0.26]) {
    const up = x === 0 ? 0.08 : 0;
    cy(g, 0.085, 0.05, 0.07, brass(), x, 0.47 + up, 0, 8);
    cy(g, 0.05, 0.055, 0.2, 'cream', x, 0.53 + up, 0, 8);
    fire(g, x, 0.73 + up, 0, 0.06, x === 0 ? 1.8 : 0, 3);
  }
}

function brazier(g: THREE.Group): void {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    rod(g, [Math.cos(a) * 0.14, 1.02, Math.sin(a) * 0.14], [Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34], 0.06, iron('slate'), 6);
  }
  ring(g, 0.2, 0.035, iron('steel'), 0, 0.48, 0, 12);
  cy(g, 0.4, 0.2, 0.26, iron('slate'), 0, 0.96, 0, 14);
  ring(g, 0.4, 0.045, iron('steel'), 0, 1.22, 0, 14);
  cy(g, 0.35, 0.35, 0.02, 'night', 0, 1.18, 0, 12);
  for (const [x, z] of [[-0.13, 0], [0.12, 0.07], [0, -0.13]] as const) sph(g, 0.11, glow('orange', 1.6), x, 1.24, z);
  fire(g, 0, 1.26, 0, 0.16, 2.6, 4.5);
}

function kegRack(g: THREE.Group, w: number): void {
  for (const x of [-w / 2 + 0.14, 0, w / 2 - 0.14]) rb(g, 0.16, 0.3, 0.76, 'walnut', x, 0, 0, 0.05);
  const lying = (x: number, y: number, s: number): void => {
    const k = fatBarrel(g, 0, 0, 0, s, 'oak', iron('steel'), 'sand', false);
    k.rotation.x = Math.PI / 2;
    k.position.set(x, y + 0.42 * s, -0.45 * s + 0.02);
    const tap = cy(g, 0.045, 0.045, 0.14, brass(), 0, 0, 0, 8);
    tap.rotation.x = Math.PI / 2;
    tap.position.set(x, y + 0.2 * s, 0.45 * s + 0.06);
  };
  lying(-w / 4, 0.08, 0.72);
  lying(w / 4, 0.08, 0.72);
  lying(0, 0.6, 0.62);
}

const WALL = -0.06; // the wall plane (models/wall.ts W)

function wallTorch(g: THREE.Group): void {
  rb(g, 0.24, 0.4, 0.07, iron('dusk'), 0, 0.8, WALL + 0.035, 0.04);
  rod(g, [0, 0.94, WALL + 0.05], [0, 1.0, 0.18], 0.045, iron('dusk'), 6);
  const t = cy(g, 0.085, 0.06, 0.46, 'oak', 0, 0.8, 0.17, 8);
  t.rotation.x = 0.25;
  cy(g, 0.12, 0.09, 0.1, iron('steel'), 0, 1.18, 0.22, 8);
  sph(g, 0.085, glow('orange', 1.5), 0, 1.28, 0.22);
  fire(g, 0, 1.26, 0.22, 0.11, 2.2, 4);
}

function hangingLantern(g: THREE.Group): void {
  rb(g, 0.14, 0.3, 0.07, iron('dusk'), 0, 1.38, WALL + 0.035, 0.03);
  rod(g, [0, 1.6, WALL + 0.03], [0, 1.62, 0.32], 0.04, iron('dusk'), 6);
  rod(g, [0, 1.62, 0.28], [0, 1.42, 0.28], 0.022, iron('dusk'), 6);
  cy(g, 0.06, 0.2, 0.12, iron('dusk'), 0, 1.3, 0.28, 4).rotation.y = Math.PI / 4;
  rb(g, 0.24, 0.3, 0.24, glow('butter', 1.1), 0, 1.0, 0.28, 0.04);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(g, 0.035, 0.3, 0.035, iron('dusk'), sx * 0.12, 1.0, 0.28 + sz * 0.12, 0);
  rb(g, 0.3, 0.06, 0.3, iron('dusk'), 0, 0.95, 0.28, 0.02);
  fire(g, 0, 1.06, 0.28, 0.06, 1.8, 3.5);
}

/** Round 1 (2 Dec): the rebuilt pieces by furniture type id. */
export const CHUNKY_MODELS: Record<string, Build> = {
  bar: (g) => barRun(g, 1, 'bar'),
  counter: (g, w) => barRun(g, w, 'counter'),
  // ICONS R12: the counter extension = the bar run + a striped bar towel over its front nose (the plain bar piece has none).
  counter_ext: (g) => {
    barRun(g, 1, 'extension');
    rb(g, 0.3, 0.03, 0.2, 'cream', 0.18, 1.125, 0.4, 0.012);
    rb(g, 0.3, 0.42, 0.035, 'cream', 0.18, 0.72, 0.575, 0.015);
    for (const y of [0.8, 0.92]) bx(g, 0.31, 0.04, 0.04, 'crimson', 0.18, y, 0.586, 0);
  },
  table,
  long_table: longTable,
  chair,
  bar_stool: (g) => stool(g),
  hearth_stool: (g) => stool(g, 0.4, 'clay', 'tan'),
  plank_stool: plankStool,
  bard_stool: bardStool,
  sofa: (g, w) => settle(g, w),
  bench: (g, w) => plainBench(g, w),
  plank_bench: (g, w) => plankBench(g, w),
  cushion_bench: (g, w) => bench(g, w, 'oak', 'walnut', 'crimson'),
  register,
  tap_stand: tapStand,
  food_counter: foodCounter,
  barrel_table: barrelTable,
  stove: (g, w) => stove(g, w),
  serving_hatch: (g, w) => hatch(g, w),
  prep_table: prepTable,
  sink,
  brewing_barrel: brewing,
  barrel: (g) => { fatBarrel(g, 0, 0, 0, 1, 'oak', iron('steel')); tankard(g, 0.1, 0.925, 0.05, 'walnut', false); },
  farm_barrel: (g) => {
    fatBarrel(g, 0, 0, 0, 1, 'oak', iron('steel'), 'navy');
    cy(g, 0.27, 0.27, 0.012, glass('sky', 0.7), 0, 0.925, 0, 14);
    rod(g, [0.1, 0.93, 0.05], [0.32, 1.26, -0.16], 0.03, 'tan', 8);
    cy(g, 0.09, 0.07, 0.08, 'tan', 0.1, 0.9, 0.05, 8);
  },
  crate,
  bed,
  lamp: candleLamp,
  plant,
  potted_flowers: pottedFlowers,
  candle_stand: candleStand,
  glass_lamp: glassLamp,
  lantern_post: lanternPost,
  trestle_table: trestleTable,
  trestle_bench: (g, w) => trestleBench(g, w),
  round_table: (g, w) => roundTable(g, w),
  desk: (g, w, d) => desk(g, w, d, 'walnut', 'tan'),
  writing_desk: (g, w, d) => desk(g, w, d, 'walnut', 'oak', true),
  gilded_chair: gildedChair,
  lord_chair: (g) => grandChair(g, 'oak', 'crimson', 1.1),
  coat_rack: coatRack,
  banner_stand: bannerStand,
  candelabra,
  iron_brazier: brazier,
  keg_rack: (g, w) => kegRack(g, w),
  wall_torch: wallTorch,
  hanging_lantern: hangingLantern,
};
