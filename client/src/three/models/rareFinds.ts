// RF-A2 RARE FINDS (docs/PLAN-RARE-FINDS-10DEC.md section 3): the 12 crafted rare-find pieces, each its OWN chunky model in the language
// of models/chunky*.ts (fat rounded parts, few tones per material, light from the top-left, no black surfaces). The STAR find is always
// visible on the piece (the pearl floats, the ring sits on the finger, the heart beats behind glass), so a visitor can tell what it cost.
// Rank look (owner L19: rare things must LOOK rare):
//   rare       brass fittings on the harp and pan;
//   ultra rare a light (FurnitureType.light, the room light path) and a gilt rim on the ringbearer's hand;
//   legendary  that + a gold trim, a floor glow pool and drifting motes (room/rareFindLife3d.ts) and a tall silhouette.
// MOVING PARTS are groups marked userData.live with a motion recipe (LiveRecipe below): common.ts bakes them on their own and keeps them
// as dynamic children (never merged into the room batch); room/rareFindLife3d.ts moves them. Budget per piece (rareFinds.test.ts):
// <= 10 draw calls and <= 2,400 triangles, live parts and flames included. Flames carry no point light (the type's light row does it).
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex, mat, matLook } from '../kit.ts';
import { brass, bx, cy, fire, glass, glow, iron, ring, rod, type Build, type C } from './common.ts';
import { rb, sph } from './chunky.ts';
import { cyX, disc, dot, ex } from './chunky2.ts';

const WALL = -0.06; // the wall plane (models/wall.ts W)
const brushed = (): THREE.Material => matLook('gold', { rough: 0.55, metal: 0.4 });
const m = (c: C): THREE.Material => (typeof c === 'string' ? mat(c) : c);

/** How a live part moves (room/rareFindLife3d.ts reads it from userData). Periods in seconds, amplitudes in units / radians. */
export interface LiveRecipe {
  live: true;
  /** Turns round its own y axis (rad/s). */
  spin?: number;
  /** Floats up and down: [amplitude, cycles per second]. */
  bob?: [number, number];
  /** Leans round z: [radians, cycles per second] (a crown in a breeze). */
  sway?: [number, number];
  /** A heart beat: double pulse per beat, beats per second. */
  beat?: number;
  /** A glint that crosses: [half span in x (units), seconds between crossings]. */
  glint?: [number, number];
  /** Rises from y0 to y0 + span and shrinks away, once per `every` seconds (a ring of light up a bell jar). */
  rise?: [number, number];
  /** The motion stops (and the part rests) while the piece is switched off (use 'toggle'). */
  offStill?: boolean;
  /** MI-14 a drape (the stage curtain): while the piece is ON the part's x scale eases to this (gathered open at its pivot, the outer
   *  edge); OFF = 1 (fallen shut). A state, not a motion: it follows the switch under reduced motion too. */
  gather?: number;
  /** The one-shot of a tap (client only, changes nothing): quarter turn, snap, rock, shake. */
  poke?: 'quarter' | 'snap' | 'rock' | 'shake' | 'squish';
}

/** A live group at (x, y, z) with its motion recipe. */
function live(g: THREE.Object3D, x: number, y: number, z: number, recipe: Omit<LiveRecipe, 'live'>): THREE.Group {
  const l = new THREE.Group();
  l.position.set(x, y, z);
  l.userData = { live: true, ...recipe };
  g.add(l);
  return l;
}

/** A torus standing in the x-y plane (facing +z): rims, rings round a pearl, frame rings. */
function hoop(g: THREE.Object3D, r: number, t: number, c: C, x: number, y: number, z: number, sides = 20, arc = Math.PI * 2): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, t, 5, sides, arc), m(c));
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
}

/** A heart outline (x, y), point down, about 2s wide. */
const heartPts = (s: number): [number, number][] =>
  Array.from({ length: 16 }, (_, i) => {
    const t = (i / 16) * Math.PI * 2;
    return [Math.sin(t) ** 3 * s, ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16) * s] as [number, number];
  });

/** A crescent moon outline (x, y), horns to the right. */
function crescentPts(R: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI / 2 + (i / 10) * Math.PI;
    out.push([Math.cos(a) * R, Math.sin(a) * R]);
  }
  for (let i = 10; i >= 0; i--) {
    const a = Math.PI / 2 + (i / 10) * Math.PI;
    out.push([R * 0.38 + Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.86]);
  }
  return out;
}

/** An arch band (x, y): outer half circle R, inner half circle r, standing on y = 0. */
function archPts(R: number, r: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= 10; i++) out.push([Math.cos((i / 10) * Math.PI) * R, Math.sin((i / 10) * Math.PI) * R]);
  for (let i = 10; i >= 0; i--) out.push([Math.cos((i / 10) * Math.PI) * r, Math.sin((i / 10) * Math.PI) * r]);
  return out;
}

/** A pointed petal (x, y): round at the bottom (y = -s), a point at the top (y = s). */
const petalPts = (s: number): [number, number][] =>
  Array.from({ length: 12 }, (_, i) => {
    const t = (i / 12) * Math.PI * 2;
    const y = Math.cos(t) * s;
    return [Math.sin(t) * s * 0.62 * (1 - Math.max(0, y / s) * 0.55), y] as [number, number];
  });

/** Flat-shaded cut-stone materials (diamond facets read as facets): one per colour, shared. */
const gemMats = new Map<string, THREE.MeshStandardMaterial>();
function gem(c: PaletteName, g: number): THREE.MeshStandardMaterial {
  const key = `${c}:${g}`;
  let out = gemMats.get(key);
  if (!out) {
    out = new THREE.MeshStandardMaterial({ color: hex(c), emissive: new THREE.Color(hex(c)), emissiveIntensity: g, roughness: 0.2, metalness: 0.1, flatShading: true });
    gemMats.set(key, out);
  }
  return out;
}

/** Polished royal bone (warm butter gold, not skeletal grey). */
const royalBone = (): THREE.Material => matLook('butter', { rough: 0.35, metal: 0.3 });
/** Pale mithril. */
const mithril = (): THREE.Material => iron('silver');

/** A fat bone along a -> b with two knobs at each end (royal bones: the harp, the bell jar stand). */
function bone(g: THREE.Object3D, a: [number, number, number], b: [number, number, number], r: number, c: C): void {
  rod(g, a, b, r, c, 6);
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const side = new THREE.Vector3().subVectors(vb, va).normalize().cross(new THREE.Vector3(0, 0, 1)).normalize().multiplyScalar(r * 0.8);
  if (side.lengthSq() === 0) side.set(r * 0.8, 0, 0);
  for (const p of [va, vb]) for (const s of [-1, 1]) dot(g, r * 1.45, c, p.x + side.x * s, p.y + side.y * s, p.z + side.z * s);
}

// ---- 1 MOONVEIL SCREEN (bat, ultra rare): a three-panel folding screen, warm rounded oak with silver studs; the panels are thin
// navy panes with dusk lead lines and a silver crescent in the
// middle one, a dark trim on each foot rail. ----
function moonveilScreen(g: THREE.Group): void {
  const skin = matLook('navy', { opacity: 0.62, rough: 0.8 });
  const stud = mithril();
  const trim = 'dusk';
  const frame = 'oak'; // warm oak: walnut sank into the dark tavern floor (threeValues.test.ts R6)
  const panels: [number, number, number][] = [[-0.6, -0.05, 0.34], [0, 0.07, 0], [0.6, -0.05, -0.34]];
  panels.forEach(([x, z, yaw], i) => {
    const p = new THREE.Group();
    p.position.set(x, 0, z);
    p.rotation.y = yaw;
    g.add(p);
    for (const s of [-1, 1]) bx(p, 0.12, 0.08, 0.26, frame, s * 0.25, 0, 0, 0);
    for (const s of [-1, 1]) rb(p, 0.08, 1.82, 0.09, frame, s * 0.25, 0.06, 0, 0.03);
    bx(p, 0.44, 0.08, 0.09, frame, 0, 0.24, 0, 0);
    bx(p, 0.44, 0.035, 0.1, trim, 0, 0.17, 0, 0);
    bx(p, 0.58, 0.1, 0.1, frame, 0, 1.8, 0, 0);
    // The rounded top arch and its silver finial.
    ex(p, archPts(0.29, 0.2), 0.08, frame, 0, 1.89, -0.04, 0);
    dot(p, 0.05, stud, 0, 2.22, 0);
    // The dark panes keep the silver moon visible.
    bx(p, 0.42, 1.48, 0.02, skin, 0, 0.32, 0, 0);
    rod(p, [-0.17, 0.5, 0.025], [0.12, 1.55, 0.025], 0.009, 'dusk', 4);
    rod(p, [0.16, 0.62, 0.025], [-0.04, 1.25, 0.025], 0.008, 'dusk', 4);
    rod(p, [0.03, 1.12, 0.025], [0.18, 1.66, 0.025], 0.008, 'dusk', 4);
    // Silver studs at the four corners.
    for (const sx of [-1, 1]) for (const y of [0.32, 1.78]) dot(p, 0.032, stud, sx * 0.25, y, 0.05);
    // The crescent cut in the middle panel: the light behind shows through it.
    if (i === 1) ex(p, crescentPts(0.17), 0.012, glow('silver', 1.1), -0.02, 1.36, 0.02, 0.006);
  });
}

// ---- 2 NIGHTPEARL ORRERY (bat, legendary): a fluted column of pale mithril; three thin brass rings with star dots turn round the
// night pearl, big as a fist, deep night blue with a white glint, FLOATING above the column. A piece of the night sky indoors. ----
function nightpearlOrrery(g: THREE.Group): void {
  const mith = mithril();
  cy(g, 0.36, 0.4, 0.1, 'slate', 0, 0, 0, 12);
  ring(g, 0.39, 0.024, glow('gold', 1.0), 0, 0.085, 0, 18);
  cy(g, 0.26, 0.32, 0.14, mith, 0, 0.1, 0, 12);
  cy(g, 0.14, 0.17, 1.08, mith, 0, 0.24, 0, 8);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    rod(g, [Math.cos(a) * 0.165, 0.32, Math.sin(a) * 0.165], [Math.cos(a) * 0.145, 1.26, Math.sin(a) * 0.145], 0.018, 'white', 4);
  }
  cy(g, 0.24, 0.16, 0.14, brass(), 0, 1.32, 0, 12);
  cy(g, 0.11, 0.2, 0.12, mith, 0, 1.46, 0, 10);
  // The pearl floats and turns slowly; its glint rides on it.
  const P = live(g, 0, 1.94, 0, { bob: [0.05, 0.3], spin: 0.5, offStill: true });
  sph(P, 0.26, glow('night', 1.0), 0, 0, 0);
  dot(P, 0.06, glow('white', 1.8), -0.1, 0.1, 0.21);
  dot(P, 0.03, glow('white', 1.8), 0.1, -0.08, 0.22);
  // Three rings round it, each with a star.
  const R = live(g, 0, 1.94, 0, { spin: 0.32, offStill: true });
  const rings: [number, number, number][] = [[0.42, 0.45, 0], [0.37, -0.55, 1.1], [0.32, 1.15, 2.2]];
  for (const [r, tilt, turn] of rings) {
    const tg = new THREE.Group();
    tg.rotation.set(tilt, turn, 0);
    R.add(tg);
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.016, 4, 28), brass());
    t.rotation.x = Math.PI / 2;
    tg.add(t);
    dot(tg, 0.045, glow('butter', 1.6), r, 0, 0);
  }
}

// ---- 3 RINGBEARER'S HAND (skeleton, ultra rare, table-top): a chunky friendly stone hand (mitten-fat fingers) rising from a round
// plinth, the gold grave ring with its green stone on the ring finger, a candle standing in the cupped palm, wax run down the wrist. ----
function ringbearerHand(g: THREE.Group): void {
  const stone = 'silver';
  cy(g, 0.3, 0.33, 0.12, 'slate', 0, 0, 0, 12);
  ring(g, 0.325, 0.02, brushed(), 0, 0.1, 0, 16);
  cy(g, 0.2, 0.25, 0.07, 'slate', 0, 0.12, 0, 12);
  cy(g, 0.12, 0.15, 0.34, stone, 0, 0.18, 0, 10);
  // The palm: a fat slab tipped up a little toward the viewer.
  const H = new THREE.Group();
  H.position.set(0, 0.5, 0);
  H.rotation.x = 0.22;
  g.add(H);
  rb(H, 0.4, 0.16, 0.32, stone, 0, 0, 0, 0.07, 2);
  // Four fingers rising from the back edge, the thumb out to the left.
  const fingers: [number, number][] = [[-0.13, 0.34], [-0.045, 0.4], [0.045, 0.37], [0.13, 0.3]];
  for (const [x, h] of fingers) rb(H, 0.085, h, 0.1, stone, x, 0.1, -0.1, 0.042);
  const thumb = rb(H, 0.09, 0.22, 0.1, stone, -0.2, 0.05, 0.04, 0.043);
  thumb.rotation.z = 0.75;
  // The grave ring on the ring finger: gold band, green stone.
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.022, 6, 14), brushed());
  band.position.set(0.045, 0.3, -0.1);
  band.rotation.x = Math.PI / 2;
  H.add(band);
  disc(H, 0.055, 0.02, brushed(), 0.045, 0.31, -0.038, 8);
  dot(H, 0.04, glow('green', 1.3), 0.045, 0.31, -0.03);
  // The candle in the palm, a drip on the palm edge and down the wrist.
  cy(H, 0.06, 0.066, 0.24, 'cream', 0.02, 0.15, 0.05, 8);
  sph(H, 0.035, 'cream', 0.15, 0.12, 0.13).scale.set(0.8, 1.2, 0.8);
  sph(g, 0.03, 'cream', 0.13, 0.4, 0.06).scale.set(0.7, 1.7, 0.7);
  fire(H, 0.02, 0.39, 0.05, 0.065, 0, 3);
}

// ---- 4 ANCESTOR'S SHRINE (skeleton, legendary, back-wall piece): three stepped slabs of mossy grey stone with an arched niche on top;
// in the niche sits the ancient skull, large, cream and round, with a gold circlet and one gold tooth; cyan flames burn in its eyes,
// fat cream candles of three heights stand on the steps, cyan runes are cut in the lowest step. ----
function ancestorShrine(g: THREE.Group): void {
  rb(g, 1.9, 0.34, 0.92, 'slate', 0, 0, 0, 0.06);
  rb(g, 1.5, 0.34, 0.72, 'slate', 0, 0.34, -0.09, 0.06);
  rb(g, 1.1, 0.34, 0.52, 'slate', 0, 0.68, -0.18, 0.06);
  // Moss on the step edges.
  for (const [x, y, z, w] of [[-0.72, 0.32, 0.38, 0.32], [0.55, 0.32, 0.4, 0.24], [-0.48, 0.66, 0.24, 0.22], [0.36, 1.0, 0.04, 0.2]] as const) bx(g, w, 0.05, 0.16, 'forest', x, y, z, 0);
  // Runes on the lowest step's face (cyan paint: they still read when the flames are out).
  const runes: [number, number][] = [[-0.6, 0.2], [-0.3, -0.25], [0, 0.35], [0.3, -0.15], [0.6, 0.25]];
  for (const [x, tilt] of runes) {
    bx(g, 0.06, 0.15, 0.02, 'cyan', x, 0.1, 0.465, 0).rotation.z = tilt;
    bx(g, 0.1, 0.03, 0.02, 'cyan', x, 0.17, 0.465, 0);
  }
  // The arched niche: two pillars, the arch, a dark back.
  const base = 1.02;
  const nz = -0.22;
  for (const s of [-1, 1]) bx(g, 0.16, 0.77, 0.34, 'slate', s * 0.4, base, nz, 0);
  ex(g, archPts(0.48, 0.32), 0.34, 'slate', 0, base + 0.77, nz - 0.17, 0);
  bx(g, 0.66, 1.03, 0.05, 'dusk', 0, base, nz - 0.15, 0);
  bx(g, 0.66, 0.06, 0.3, 'slate', 0, base, nz, 0);
  // Gold trim along the top step's front edge (legendary).
  bx(g, 1.0, 0.035, 0.03, brass(), 0, 0.98, 0.09, 0);
  // THE ANCIENT SKULL: a big smooth cream dome, jaw, cyan flame eyes, a dusk nose and tooth line with one gold tooth, a gold circlet.
  const sx = 0;
  const sy = base + 0.06;
  const sz = nz + 0.03;
  const r = 0.27;
  sph(g, r, 'cream', sx, sy + r * 1.05, sz).scale.set(1, 0.95, 1);
  rb(g, r * 1.12, r * 0.58, r * 0.95, 'cream', sx, sy, sz + r * 0.2, r * 0.2);
  for (const s of [-1, 1]) dot(g, r * 0.3, glow('cyan', 2.0), sx + s * r * 0.38, sy + r * 0.98, sz + r * 0.9).scale.set(1, 1.15, 0.55);
  dot(g, r * 0.1, 'dusk', sx, sy + r * 0.66, sz + r * 0.95).scale.set(1, 1, 0.5);
  bx(g, r * 0.62, r * 0.1, 0.03, 'dusk', sx, sy + r * 0.3, sz + r * 0.67, 0);
  bx(g, r * 0.12, r * 0.14, 0.035, brass(), sx + r * 0.12, sy + r * 0.27, sz + r * 0.7, 0);
  const circ = new THREE.Mesh(new THREE.TorusGeometry(r * 0.97, 0.028, 4, 14), brass());
  circ.position.set(sx, sy + r * 1.38, sz);
  circ.rotation.x = Math.PI / 2 - 0.12;
  g.add(circ);
  dot(g, 0.045, brass(), sx, sy + r * 1.52, sz + r * 0.92);
  // Fat cream candles of three heights on the steps (their flames are the 'fire' that use switches).
  const candles: [number, number, number, number][] = [[-0.62, 0.68, 0.06, 0.36], [0.64, 0.68, 0.06, 0.24], [0.8, 0.34, 0.27, 0.16]];
  for (const [x, y, z, h] of candles) {
    cy(g, 0.07, 0.075, h, 'cream', x, y, z, 8);
    fire(g, x, y + h, z, 0.065, 0, 3);
  }
}

// ---- 5 GILDED VAULT DOOR (mimic, ultra rare, wall): a round iron vault door in a stone ring: fat rivets, three gold spokes on a hub,
// the gilded lock in the middle as a big heart-shaped padlock with a keyhole that glints; a thin line of gold light leaks from the seam
// at the bottom. It never opens (there is nothing behind it: it must not suggest loot). ----
function gildedVaultDoor(g: THREE.Group): void {
  const cy0 = 0.95;
  const z0 = WALL + 0.02;
  disc(g, 0.86, 0.1, 'slate', 0, cy0, z0 + 0.05, 22);
  hoop(g, 0.83, 0.024, glow('orchid', 1.0), 0, cy0, z0 + 0.1, 28);
  disc(g, 0.66, 0.1, iron('steel'), 0, cy0, z0 + 0.14, 22);
  // Fat rivets round the door and two hinge straps on its left.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    dot(g, 0.045, iron('dusk'), Math.cos(a) * 0.57, cy0 + Math.sin(a) * 0.57, z0 + 0.2);
  }
  for (const dy of [-0.32, 0.32]) rb(g, 0.26, 0.09, 0.06, iron('dusk'), -0.66, cy0 + dy, z0 + 0.17, 0.02);
  // The gold light leaking from the bottom seam.
  hoop(g, 0.675, 0.022, glow('butter', 1.8), 0, cy0, z0 + 0.15, 12, Math.PI * 0.55).rotation.z = Math.PI * 1.225;
  // The spoke wheel (a tap turns it a quarter and it clunks; the door stays shut).
  const W = live(g, 0, cy0, z0 + 0.2, { poke: 'quarter' });
  for (let i = 0; i < 3; i++) {
    const sg = new THREE.Group();
    sg.rotation.z = (i / 3) * Math.PI * 2 + Math.PI / 2;
    W.add(sg);
    rb(sg, 0.08, 0.36, 0.05, brass(), 0, 0.12, 0, 0.025);
    dot(sg, 0.065, brass(), 0, 0.52, 0);
  }
  disc(W, 0.15, 0.06, brass(), 0, 0, 0, 14);
  // The heart padlock: a big gold heart, a steel shackle, a dusk keyhole.
  hoop(g, 0.1, 0.03, iron('steel'), 0, cy0 + 0.16, z0 + 0.29, 10, Math.PI);
  ex(g, heartPts(0.2), 0.06, brass(), 0, cy0 - 0.02, z0 + 0.27, 0.02);
  dot(g, 0.035, iron('dusk'), 0, cy0 + 0.02, z0 + 0.36);
  rb(g, 0.03, 0.07, 0.02, iron('dusk'), 0, cy0 - 0.08, z0 + 0.355, 0.008);
  // The glint that crosses the lock every few seconds.
  const G = live(g, 0, cy0, z0 + 0.38, { glint: [0.18, 4] });
  rb(G, 0.035, 0.24, 0.006, glow('white', 2.2), 0, -0.12, 0, 0.003).rotation.z = 0.55;
}

// ---- 6 GREEDY GUTS (mimic, legendary): a fat gilded piggy bank that is plainly a mimic: round barrel body on stub legs, a curled tail,
// a coin slot on its back that is a row of blunt teeth; a porthole in its side shows the crimson greedy heart beating. Coins at its feet
// are part of the model. Funny first, rich second. LOOK ONLY: it never gives or takes a coin. ----
function greedyGuts(g: THREE.Group): void {
  const gold = brass();
  const y0 = 0.74;
  const body = cyX(g, 0.54, 0.92, gold, 0, y0, 0, 14);
  body.scale.set(1, 1, 0.84);
  for (const s of [-1, 1]) sph(g, 0.54, gold, s * 0.46, y0, 0).scale.set(0.58, 1, 0.84);
  // Barrel hoops round the belly.
  for (const x of [-0.26, 0.26]) {
    const h = hoop(g, 0.55, 0.032, 'orange', x, y0, 0, 16);
    h.rotation.y = Math.PI / 2;
    h.scale.set(0.84, 1, 1); // (local x = world z after the turn)
  }
  // Stub legs.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cy(g, 0.11, 0.13, 0.36, 'orange', sx * 0.4, 0, sz * 0.22, 8);
  // The snout (to +x), nostrils, eyes, ears, the curled tail (to -x).
  cyX(g, 0.19, 0.16, 'orange', 0.84, y0 - 0.04, 0, 12);
  for (const s of [-1, 1]) dot(g, 0.035, 'dusk', 0.925, y0 - 0.04, s * 0.07);
  for (const s of [-1, 1]) {
    dot(g, 0.065, 'white', 0.68, y0 + 0.22, s * 0.25);
    dot(g, 0.035, 'dusk', 0.73, y0 + 0.23, s * 0.27);
    const ear = ex(g, [[-0.09, 0], [0.09, 0], [0, 0.2]], 0.04, 'orange', 0.5, y0 + 0.4, s * 0.2 - 0.02, 0.015);
    ear.rotation.set(0, Math.PI / 2, s * 0.25);
  }
  hoop(g, 0.08, 0.026, 'orange', -0.82, y0 + 0.1, 0, 10, Math.PI * 1.5).rotation.z = Math.PI / 4; // curled, both ends in the body
  // The coin slot = a row of blunt cream teeth on the back (a tap snaps them shut and it gulps).
  rb(g, 0.5, 0.05, 0.1, 'dusk', 0, y0 + 0.5, 0, 0.02);
  const T = live(g, 0, y0 + 0.53, 0, { poke: 'snap' });
  for (let i = 0; i < 6; i++) rb(T, 0.07, 0.09, 0.05, 'cream', -0.19 + i * 0.076, 0, i % 2 ? 0.035 : -0.035, 0.02);
  // The porthole: a glowing gold rim, rose glass, and the greedy heart beating behind it.
  hoop(g, 0.19, 0.045, glow('gold', 1.1), 0, y0, 0.42, 14);
  disc(g, 0.17, 0.02, glass('rose', 0.35), 0, y0, 0.43, 16);
  const H = live(g, 0, y0 - 0.02, 0.36, { beat: 1.0 });
  ex(H, heartPts(0.12), 0.06, glow('crimson', 1.6), 0, 0, -0.03, 0.015);
  // A few coins at its feet.
  for (const [x, z, t] of [[0.62, 0.34, 0.1], [0.74, 0.22, -0.2], [-0.66, 0.36, 0.3], [0.1, 0.42, 0]] as const) {
    const c = cy(g, 0.085, 0.085, 0.024, gold, x, 0.085 * Math.sin(Math.abs(t)), z, 10); // its low edge on the floor
    c.rotation.z = t;
  }
}

// ---- 7 ROYAL BONE HARP (Bone King, rare): a small standing harp: the pillar, the arched neck and the cross bar are fat butter-gold
// royal bones; a crimson seal with the king's gold mark binds them; five pale strings; an oak sound box; a studded stone foot. ----
function royalBoneHarp(g: THREE.Group): void {
  const b = matLook('butter', { rough: 0.8 });
  rb(g, 0.62, 0.14, 0.44, 'slate', 0, 0, 0, 0.05);
  rb(g, 0.64, 0.03, 0.46, iron('steel'), 0, 0.09, 0, 0.012);
  for (const x of [-0.22, 0.22]) dot(g, 0.036, brushed(), x, 0.09, 0.23);
  // Pillar (left), arched neck over the top, sound box (right), cross bar.
  bone(g, [-0.3, 0.2, 0], [-0.3, 1.8, 0], 0.055, b);
  const neck = hoop(g, 0.3, 0.055, b, 0, 1.8, 0, 12, Math.PI);
  neck.rotation.z = 0;
  rb(g, 0.15, 1.66, 0.18, 'oak', 0.3, 0.14, 0, 0.05);
  bone(g, [-0.24, 0.36, 0], [0.22, 0.36, 0], 0.04, b);
  // Five pale strings from the cross bar to the neck.
  for (let i = 0; i < 5; i++) {
    const x = -0.18 + i * 0.09;
    const top = 1.8 + Math.sqrt(Math.max(0, 0.3 ** 2 - x ** 2)) - 0.05;
    rod(g, [x, 0.4, 0], [x, top, 0], 0.009, 'white', 4);
  }
  // The crimson seal with the king's gold mark where the pillar meets the neck.
  disc(g, 0.1, 0.035, 'crimson', -0.3, 1.8, 0.07, 12);
  dot(g, 0.035, brushed(), -0.3, 1.8, 0.1);
  dot(g, 0.06, b, 0.3, 1.82, 0);
}

// ---- 8 THE KING'S HEART BELL JAR (Bone King, legendary; the top piece of the 12): a tall glass bell jar on a stand of gilded royal
// bones bound by the broken crown (its shards as jagged gold points round the glass foot); inside the magenta King's heart hangs in the
// air and beats, each beat sending a ring of light up the glass; plum mist curls at the bottom. ----
function kingsHeartJar(g: THREE.Group): void {
  const b = royalBone();
  cy(g, 0.36, 0.4, 0.12, 'slate', 0, 0, 0, 14);
  ring(g, 0.385, 0.024, glow('gold', 1.0), 0, 0.1, 0, 18);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    bone(g, [Math.cos(a) * 0.27, 0.16, Math.sin(a) * 0.27], [Math.cos(a) * 0.2, 0.56, Math.sin(a) * 0.2], 0.045, b);
  }
  // The broken crown ring and its jagged shards.
  ring(g, 0.34, 0.05, brass(), 0, 0.62, 0, 18);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const h = 0.14 + ((i * 37) % 5) * 0.035;
    const s = cy(g, 0, 0.055, h, brass(), Math.cos(a) * 0.35, 0.62, Math.sin(a) * 0.35, 4);
    s.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
  }
  cy(g, 0.33, 0.33, 0.05, brass(), 0, 0.58, 0, 18);
  // The glass: a tall cylinder and a dome, a brass knob.
  const gl = glass('white', 0.16);
  cy(g, 0.3, 0.3, 1.14, gl, 0, 0.64, 0, 16);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), gl);
  dome.position.set(0, 1.78, 0);
  g.add(dome);
  cy(g, 0.05, 0.07, 0.08, brass(), 0, 2.07, 0, 8);
  sph(g, 0.07, brass(), 0, 2.2, 0);
  // Plum mist curling at the bottom of the jar.
  sph(g, 0.25, glass('plum', 0.45), 0, 0.75, 0).scale.set(1, 0.32, 1);
  // The heart beats and floats; a ring of light rises with each beat.
  const H = live(g, 0, 1.22, 0, { beat: 0.8, bob: [0.035, 0.22] });
  // Keep the bevel inside the sixteen-sided glass even at the 1.16x pulse peak.
  ex(H, heartPts(0.21), 0.1, glow('magenta', 1.7), 0, 0, -0.05, 0.03);
  const Rg = live(g, 0, 0.8, 0, { rise: [0.96, 1.25] });
  ring(Rg, 0.27, 0.012, glow('magenta', 2.0), 0, 0, 0, 24);
}

// ---- 9 JEWEL ROSE WINDOW (mine, ultra rare, wall): a round rose window in a chunky iron frame: five cut rose and orchid jewels as the
// petals round a clear glass heart, leaded lines between them, lit from behind; it throws five soft coloured spots on the floor in front
// of the wall (room/rareFindLife3d.ts, flat decals, no real light). ----
function jewelWindow(g: THREE.Group): void {
  const cy0 = 0.98;
  const z0 = WALL + 0.02;
  disc(g, 0.84, 0.06, 'slate', 0, cy0, z0 + 0.03, 22);
  rb(g, 1.0, 0.1, 0.2, 'slate', 0, cy0 - 0.92, z0 + 0.1, 0.03);
  disc(g, 0.7, 0.02, 'dusk', 0, cy0, z0 + 0.07, 20);
  const lead = iron('dusk');
  hoop(g, 0.72, 0.07, lead, 0, cy0, z0 + 0.1, 26);
  hoop(g, 0.22, 0.035, lead, 0, cy0, z0 + 0.12, 16);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + (i / 5) * Math.PI * 2;
    const p = ex(g, petalPts(0.2), 0.05, gem(i % 2 ? 'orchid' : 'rose', 1.1), Math.cos(a) * 0.46, cy0 + Math.sin(a) * 0.46, z0 + 0.085, 0.018);
    p.rotation.z = a - Math.PI / 2;
    const b = a + Math.PI / 5;
    rod(g, [Math.cos(b) * 0.24, cy0 + Math.sin(b) * 0.24, z0 + 0.12], [Math.cos(b) * 0.7, cy0 + Math.sin(b) * 0.7, z0 + 0.12], 0.02, lead, 4);
  }
  disc(g, 0.2, 0.03, matLook('sky', { opacity: 0.75, glow: 0.8, rough: 0.2 }), 0, cy0, z0 + 0.1, 16);
}

// ---- 10 PROSPECTOR'S LUCKY PAN (mine, rare, table-top): a tilted copper gold-pan on a little three-leg stone stand, wet gravel in it and
// three fat gold nuggets on top that catch the light (a glint crosses them now and then); a tiny pick leans on the rim. ----
function prospectorPan(g: THREE.Group): void {
  cy(g, 0.24, 0.28, 0.08, 'slate', 0, 0, 0, 10);
  ring(g, 0.265, 0.02, iron('steel'), 0, 0.065, 0, 14);
  for (const x of [-0.13, 0.13]) dot(g, 0.03, brushed(), x, 0.06, 0.23);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    rod(g, [Math.cos(a) * 0.19, 0.08, Math.sin(a) * 0.19], [Math.cos(a) * 0.11, 0.5, Math.sin(a) * 0.11], 0.03, 'slate', 6);
  }
  cy(g, 0.15, 0.13, 0.06, 'slate', 0, 0.48, 0, 10);
  // The pan rocks once on a tap (the nuggets clink).
  const copper = matLook('orange', { rough: 0.6, metal: 0.4 });
  const P = live(g, 0, 0.56, 0, { poke: 'rock' });
  P.rotation.x = 0.38;
  cy(P, 0.34, 0.2, 0.1, copper, 0, 0, 0, 16);
  ring(P, 0.345, 0.024, copper, 0, 0.1, 0, 18);
  cy(P, 0.3, 0.3, 0.02, 'sand', 0, 0.095, 0, 14);
  for (const [x, z] of [[-0.18, 0.08], [0.14, -0.12], [0.2, 0.14], [-0.06, -0.2]] as const) dot(P, 0.035, 'slate', x, 0.12, z);
  for (const [x, z, r] of [[-0.06, 0.05, 0.085], [0.1, -0.02, 0.07], [0.02, -0.14, 0.06]] as const) {
    const n = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), brushed());
    n.position.set(x, 0.14, z);
    n.scale.set(1.2, 0.8, 1);
    P.add(n);
  }
  // The tiny pick leaning on the stand.
  rod(g, [0.36, 0.02, 0.1], [0.26, 0.62, 0.18], 0.018, 'oak', 5);
  const head = rb(g, 0.2, 0.04, 0.04, iron('steel'), 0.26, 0.6, 0.18, 0.015);
  head.rotation.z = -0.3;
  // The glint across the nuggets.
  const G = live(g, 0, 0.78, 0.12, { glint: [0.14, 3.5] });
  rb(G, 0.025, 0.16, 0.006, glow('white', 2.2), 0, -0.08, 0, 0.003).rotation.z = 0.6;
}

// ---- 11 DIAMOND PRISM (mine, ultra rare): a slim pale-stone pedestal, a mithril claw holding one large cut diamond (white crown, cyan
// pavilion, flat facets) that turns slowly; on the floor a small fan of rainbow bars turns with it (room/rareFindLife3d.ts). ----
function diamondPrism(g: THREE.Group): void {
  rb(g, 0.5, 0.12, 0.5, 'sand', 0, 0, 0, 0.05);
  rb(g, 0.53, 0.03, 0.53, glow('orchid', 0.9), 0, 0.07, 0, 0.012);
  rb(g, 0.42, 0.1, 0.42, 'cream', 0, 0.12, 0, 0.04);
  cy(g, 0.12, 0.15, 1.26, 'sand', 0, 0.22, 0, 8);
  cy(g, 0.2, 0.13, 0.12, 'cream', 0, 1.48, 0, 10);
  const mith = mithril();
  cy(g, 0.12, 0.08, 0.08, mith, 0, 1.6, 0, 10);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    rod(g, [Math.cos(a) * 0.1, 1.66, Math.sin(a) * 0.1], [Math.cos(a) * 0.22, 1.88, Math.sin(a) * 0.22], 0.022, mith, 5);
    dot(g, 0.035, mith, Math.cos(a) * 0.22, 1.89, Math.sin(a) * 0.22);
  }
  // The diamond: a white crown with its flat table, a long cyan pavilion; it turns (a tap on Toggle stops it).
  const D = live(g, 0, 2.04, 0, { spin: 0.55, offStill: true });
  cy(D, 0.22, 0.38, 0.17, gem('white', 0.9), 0, 0.04, 0, 8);
  cy(D, 0.38, 0.02, 0.42, gem('cyan', 0.9), 0, -0.38, 0, 8);
}

// ---- 12 GOLDEN OAK (trees, legendary): a young oak in a carved clay pot with an amber band, grown from the golden acorn: a fat warm-brown
// trunk and three round clumps of GOLD leaves, a few acorns hanging as small glowing lanterns; now and then a gold leaf falls
// (room/rareFindLife3d.ts) and a gold glow pool lies under it. A tap shakes the crown (look only: it never drops an item). ----
function goldenOak(g: THREE.Group): void {
  cy(g, 0.32, 0.22, 0.42, 'clay', 0, 0, 0, 12);
  cy(g, 0.305, 0.3, 0.1, glow('orange', 0.7), 0, 0.2, 0, 12);
  cy(g, 0.36, 0.34, 0.08, 'clay', 0, 0.42, 0, 12);
  ring(g, 0.36, 0.02, brass(), 0, 0.46, 0, 16);
  cy(g, 0.31, 0.31, 0.02, 'walnut', 0, 0.495, 0, 12);
  cy(g, 0.09, 0.15, 0.63, 'oak', 0, 0.5, 0, 8);
  rod(g, [0, 0.83, 0], [-0.24, 1.18, 0.05], 0.055, 'oak', 6);
  rod(g, [0, 0.93, 0], [0.24, 1.28, -0.05], 0.055, 'oak', 6);
  // The crown (a light breeze sways it; a tap shakes it).
  const leaf = matLook('gold', { rough: 0.7, glow: 0.18 });
  const leaf2 = matLook('butter', { rough: 0.7, glow: 0.18 });
  const Cr = live(g, 0, 1.08, 0, { sway: [0.02, 0.18], poke: 'shake' });
  // One broad dome of gold leaves (a real oak crown, wider than tall) with three lit-side lumps.
  sph(Cr, 0.48, leaf, 0, 0.5, 0).scale.set(1, 0.8, 0.96);
  sph(Cr, 0.3, leaf2, -0.16, 0.76, 0.14);
  sph(Cr, 0.25, leaf2, 0.2, 0.42, 0.22);
  sph(Cr, 0.26, leaf2, 0.08, 0.9, -0.1);
  // Hanging acorn lanterns.
  for (const [x, y, z] of [[-0.3, 0.2, 0.24], [0.32, 0.24, 0.16], [-0.05, 0.2, 0.36]] as const) dot(Cr, 0.055, glow('butter', 1.6), x, y, z).scale.set(0.9, 1.2, 0.9);
}

/** The 12 pieces by furniture type id (registered in models.ts HAND_MADE). */
export const RARE_FIND_MODELS: Record<string, Build> = {
  moonveil_screen: moonveilScreen,
  nightpearl_orrery: nightpearlOrrery,
  ringbearer_hand: ringbearerHand,
  ancestor_shrine: ancestorShrine,
  gilded_vault_door: gildedVaultDoor,
  greedy_guts: greedyGuts,
  royal_bone_harp: royalBoneHarp,
  kings_heart_jar: kingsHeartJar,
  jewel_window: jewelWindow,
  prospector_pan: prospectorPan,
  diamond_prism: diamondPrism,
  golden_oak: goldenOak,
};
