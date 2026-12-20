// MINE LANTERN 20 DEC (artist): the low-poly models of the lantern ring's pieces (the RT5 puzzle pocket and the Lantern Hollow):
// a MINERS' LANTERN (a square iron cage on a foot, brass cap, ring handle; LIT = glowing butter panes and a warm pool, UNLIT = cold
// dusk glass with a pale glint and the same cage, so it still reads as a lantern) and a MINERS' CHEST (oak planks, iron straps, a gold
// lock plate; LOCKED = a big padlock hangs on it, OPEN = the lid thrown back, a dark inside with a few glowing finds). Original designs.
// Each model is ONE merged geometry with vertex colours in two groups: group 0 lit by the scene (flat shaded), group 1 unlit (always
// bright: the glow). One InstancedMesh per kind, so at most 2 draw calls a kind. Draws only: no rules, no state.
import * as THREE from 'three';
import type { MineBlockId, PaletteName } from '@pixel-hotel/shared';
import { rampShade } from '../core/ramps.ts';
import { hex } from '../kit.ts';

/** The ring's kinds drawn as models (every other node kind stays a rock / crystal, caveNodes.ts). */
const PROPS: ReadonlySet<string> = new Set(['lantern_dark', 'lantern_lit', 'hollow_chest']);

export const isPocketProp = (kind: string): boolean => PROPS.has(kind);

/** Model heights (world units), for effects on the top and the crack overlay. */
export const POCKET_PROP_H = { lantern: 0.86, chest: 0.6 } as const;

interface Part {
  geo: THREE.BufferGeometry;
  colour: PaletteName;
  /** true = drawn unlit (glows). */
  glow?: boolean;
}

/** One part, placed: a geometry moved so its bottom sits at y (box helpers), its colour. */
function boxPart(w: number, h: number, d: number, x: number, y: number, z: number, colour: PaletteName, glow = false): Part {
  return { geo: new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), colour, glow };
}

/**
 * Flat per-face colour (Endesga ramps only): faces looking up one step lighter, faces looking down one step darker (the scene's
 * light does the sides). Glow parts keep one flat colour (they are unlit).
 */
function paint(geo: THREE.BufferGeometry, colour: PaletteName, glow: boolean): THREE.BufferGeometry {
  const flat = geo.index ? geo.toNonIndexed() : geo;
  flat.computeVertexNormals();
  const pos = flat.attributes.position as THREE.BufferAttribute;
  const nor = flat.attributes.normal as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const base = new THREE.Color(hex(colour));
  const up = new THREE.Color(rampShade(hex(colour), 0.5));
  const down = new THREE.Color(rampShade(hex(colour), -0.5));
  for (let f = 0; f < pos.count / 3; f++) {
    let ny = 0;
    for (let v = 0; v < 3; v++) {
      ny += nor.getY(f * 3 + v);
    }
    const c = glow ? base : ny > 1.6 ? up : ny < -1.2 ? down : base;
    for (let v = 0; v < 3; v++) c.toArray(col, (f * 3 + v) * 3);
  }
  flat.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return flat;
}

/** Merges the parts into one geometry: lit parts first (group 0), glow parts after (group 1). */
function build(parts: Part[]): THREE.BufferGeometry {
  const painted = [...parts.filter((p) => !p.glow), ...parts.filter((p) => p.glow)].map((p) => ({ g: paint(p.geo, p.colour, !!p.glow), glow: !!p.glow }));
  const n = painted.reduce((a, p) => a + p.g.attributes.position!.count, 0);
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  let at = 0;
  let litCount = 0;
  for (const p of painted) {
    const count = p.g.attributes.position!.count;
    pos.set((p.g.attributes.position as THREE.BufferAttribute).array as Float32Array, at * 3);
    nor.set((p.g.attributes.normal as THREE.BufferAttribute).array as Float32Array, at * 3);
    col.set((p.g.attributes.color as THREE.BufferAttribute).array as Float32Array, at * 3);
    at += count;
    if (!p.glow) litCount += count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.addGroup(0, litCount, 0);
  // Group 1 always exists (the material array has two entries); an empty group draws nothing.
  out.addGroup(litCount, n - litCount, 1);
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

/** The miners' lantern: foot, cage (4 posts, two rims), panes, brass cap with knob, ring handle. Bottom at y 0, about 0.86 tall. */
function lanternGeometry(lit: boolean): THREE.BufferGeometry {
  const iron: PaletteName = 'slate';
  const parts: Part[] = [
    boxPart(0.42, 0.06, 0.42, 0, 0, 0, 'dusk'),
    boxPart(0.36, 0.05, 0.36, 0, 0.06, 0, iron),
    boxPart(0.37, 0.05, 0.37, 0, 0.5, 0, iron),
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(boxPart(0.06, 0.4, 0.06, sx * 0.155, 0.1, sz * 0.155, 'steel'));
  // The panes (inside the cage, a hair smaller than the rims so the posts and rims frame them).
  if (lit) {
    parts.push(boxPart(0.27, 0.4, 0.27, 0, 0.1, 0, 'butter', true));
    // The flame's heart showing a little brighter through the front and left panes (the camera's side).
    parts.push(boxPart(0.1, 0.17, 0.02, -0.02, 0.2, 0.137, 'white', true));
    parts.push(boxPart(0.02, 0.17, 0.1, -0.137, 0.2, 0.02, 'white', true));
  } else {
    // Cold glass, drawn unlit (look 20 Dec: lit by the dark cave it went black and read as a box): the dusk blue holds its own colour.
    parts.push(boxPart(0.27, 0.4, 0.27, 0, 0.1, 0, 'dusk', true));
    // A cold candle stub showing at the top of the glass, and a pale glint on every pane (the camera turns), toward its left edge.
    parts.push(boxPart(0.09, 0.05, 0.09, 0, 0.5, 0, 'cream'));
    for (const [x, z, w, d] of [[-0.07, 0.137, 0.03, 0.02], [0.07, -0.137, 0.03, 0.02], [-0.137, -0.07, 0.02, 0.03], [0.137, 0.07, 0.02, 0.03]] as const) {
      parts.push(boxPart(w, 0.22, d, x, 0.2, z, 'silver', true));
    }
  }
  // The cap: a four-sided brass roof, squared to the cage, a knob, then the ring handle standing up.
  parts.push({ geo: new THREE.ConeGeometry(0.27, 0.17, 4, 1).rotateY(Math.PI / 4).translate(0, 0.55 + 0.085, 0), colour: 'tan' });
  parts.push(boxPart(0.08, 0.06, 0.08, 0, 0.71, 0, 'oak'));
  parts.push({ geo: new THREE.TorusGeometry(0.075, 0.022, 4, 8, Math.PI).translate(0, 0.77, 0), colour: iron });
  return build(parts);
}

/** The miners' chest: oak body with a dark foot, round lid, two iron straps, a gold lock plate; locked = padlock, open = lid back + finds. */
function chestGeometry(open: boolean): THREE.BufferGeometry {
  const W = 0.72;
  const D = 0.46;
  const H = 0.32;
  const parts: Part[] = [
    boxPart(W, H, D, 0, 0, 0, 'oak'),
    boxPart(W + 0.03, 0.05, D + 0.03, 0, 0, 0, 'walnut'),
    // Plank seams across the front (one dark line between two boards).
    boxPart(W - 0.02, 0.02, 0.01, 0, 0.17, D / 2 + 0.003, 'walnut'),
  ];
  // The lid: half a log of oak on its flat side, hinged at the back top edge; open = thrown back past upright.
  const lidParts: Part[] = [
    { geo: new THREE.CylinderGeometry(D / 2, D / 2, W, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), colour: 'oak' },
    // The lid's flat underside (a walnut board: the open lid shows wood, not a hole).
    boxPart(W, 0.02, D, 0, 0, 0, 'walnut'),
  ];
  for (const sx of [-0.22, 0.22]) {
    // Iron straps: down the front of the body, over the lid.
    parts.push(boxPart(0.07, H, 0.02, sx, 0, D / 2 + 0.005, 'slate'));
    lidParts.push({ geo: new THREE.CylinderGeometry(D / 2 + 0.012, D / 2 + 0.012, 0.07, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(sx, 0, 0), colour: 'slate' });
  }
  for (const p of lidParts) {
    // The half cylinder lies along x with its flat side down; move it onto the body, turning it on the back hinge when open.
    const g = p.geo;
    if (open) g.translate(0, 0, D / 2).rotateX(-1.95).translate(0, 0, -D / 2);
    g.translate(0, H, 0);
    parts.push(p);
  }
  // The lock plate (gold) with a dark keyhole, on the front under the lid's lip.
  parts.push(boxPart(0.15, 0.15, 0.03, 0, H - 0.17, D / 2 + 0.01, 'gold'));
  parts.push(boxPart(0.03, 0.06, 0.01, 0, H - 0.13, D / 2 + 0.027, 'outline'));
  if (open) {
    // The dark inside (unlit ink: the scene light made it read as oak) and a few finds catching the lantern light (glow): a crystal, a gold nugget, a copper lump.
    parts.push(boxPart(W - 0.08, 0.01, D - 0.08, 0, H + 0.002, 0, 'ink', true));
    parts.push({ geo: new THREE.OctahedronGeometry(0.07, 0).scale(0.8, 1.3, 0.8).translate(-0.15, H + 0.05, 0.02), colour: 'cyan', glow: true });
    parts.push({ geo: new THREE.DodecahedronGeometry(0.055, 0).translate(0.04, H + 0.03, -0.05), colour: 'gold', glow: true });
    parts.push({ geo: new THREE.DodecahedronGeometry(0.06, 0).translate(0.17, H + 0.03, 0.05), colour: 'orange' });
  } else {
    // A big padlock: steel shackle through the plate, gold body hanging below it (a clear 'locked').
    parts.push({ geo: new THREE.TorusGeometry(0.05, 0.016, 4, 8, Math.PI).translate(0, H - 0.1, D / 2 + 0.05), colour: 'steel' });
    parts.push(boxPart(0.13, 0.11, 0.05, 0, H - 0.22, D / 2 + 0.05, 'gold'));
    parts.push(boxPart(0.025, 0.04, 0.01, 0, H - 0.19, D / 2 + 0.077, 'outline'));
  }
  return build(parts);
}

const geos = new Map<string, THREE.BufferGeometry>();

/** The cached model of a ring piece; `open` picks the open chest (ignored for lanterns). */
export function pocketGeometry(kind: MineBlockId, open = false): THREE.BufferGeometry {
  const key = kind === 'hollow_chest' ? `${kind}:${open}` : kind;
  let g = geos.get(key);
  if (g) return g;
  g = kind === 'hollow_chest' ? chestGeometry(open) : lanternGeometry(kind === 'lantern_lit');
  geos.set(key, g);
  return g;
}

/** The two materials (lit, glow) of a ring piece; shared by kind. */
const mats = new Map<string, THREE.Material[]>();
export function pocketMaterials(kind: MineBlockId): THREE.Material[] {
  let m = mats.get(kind);
  if (m) return m;
  m = [
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 }),
    new THREE.MeshBasicMaterial({ vertexColors: true }),
  ];
  mats.set(kind, m);
  return m;
}

/** The model height of a ring piece. */
export const pocketPropH = (kind: string): number => (kind === 'hollow_chest' ? POCKET_PROP_H.chest : POCKET_PROP_H.lantern);
