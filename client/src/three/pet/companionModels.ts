// L2c THE CARNIVAL PETS (original, code-made; L14c: legendary, cosmetic, tiny): three small companions that follow you. Blocky with
// rounded edges like the dolls (owner 30 Nov), each with one GLOWING part and a slow ring of gold legendary sparks, so a rare pet LOOKS
// rare (owner 7 Dec). Built facing +z, feet (or hover point) at y = 0; the moving parts are named so companion3d.ts can pose them.
//  - Ember mouse: a round orange mouse whose long tail ends in a glowing coal; it scurries on the floor.
//  - Lantern moth: a fluffy cream moth with a lit lantern belly and four butter wings with gold eye spots; it flutters at shoulder height.
//  - Pocket dragon: a lime dragon the size of a cat's head, gold horns and belly, pine wings; it hovers low and beats its wings.
//  - The earned pets (kiwi, fox, star ray, sky serpent) come from files: filePets.ts.
import * as THREE from 'three';
import { ball, box, cyl, mat, matLook } from '../kit.ts';

export type CompanionKind = 'walk' | 'flutter' | 'hover';

export interface CompanionParts {
  root: THREE.Group;
  /** Bobs and tilts (the whole pet but its sparks and shadow). */
  body: THREE.Group;
  /** Flap round their local z (moth, dragon); the mouse has none. */
  wingsL: THREE.Group[];
  wingsR: THREE.Group[];
  /** Waves round y (mouse, dragon). */
  tail: THREE.Group | null;
  /** The legendary sparks: turned round y as a ring. */
  sparks: THREE.Group;
  kind: CompanionKind;
  /** The height the body floats at above the trail point (0 = on the floor). */
  hover: number;
  /** Turns per second of the wings (flappers) or steps (the mouse) at full speed. */
  beat: number;
  /** A pet from a file: true until its model is in (filePets.ts loadPet). */
  late?: boolean;
  /** A pet from a file: gives its shapes and pictures back to the graphics memory (it is gone after that). */
  free?: () => void;
  /** A pet from a file moves its own way (turn = how hard it turns left, about -1..1). */
  pose?: (moving: number, t: number, still: boolean, turn: number) => void;
  /** Its own size, when the model is not made for COMPANION_SCALE. */
  scale?: number;
  /** A big flyer hovers beside you as the camera sees you, never hidden behind your head: how far it lags and how far to the side it keeps. */
  gap?: number;
  side?: number;
}

/** Whole-pet scale: still small next to the 1.7-unit doll, big enough to read as a creature at play zoom. */
export const COMPANION_SCALE = 1.3;

function group(parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

/** Four small embers that drift round slowly (the legendary mark; 28 Dec: were gold diamonds, a game sticker). */
function sparkRing(parent: THREE.Object3D, r: number, y: number): THREE.Group {
  const g = group(parent, 0, y, 0);
  const geo = new THREE.IcosahedronGeometry(0.018, 0);
  const m = mat('orange', 1.1);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const s = new THREE.Mesh(geo, m);
    s.position.set(Math.cos(a) * r * (1 - (i % 3) * 0.12), (i % 2) * 0.12 + (i % 3) * 0.04, Math.sin(a) * r);
    s.scale.setScalar(i % 2 ? 0.75 : 1.15);
    g.add(s);
  }
  return g;
}

/** Two bead eyes with a white glint (top-left light). */
function eyes(parent: THREE.Object3D, x: number, y: number, z: number, r: number): void {
  for (const s of [-1, 1]) {
    ball(parent, r, 'ink', s * x, y, z, 1);
    ball(parent, r * 0.38, 'white', s * x - r * 0.3, y + r * 0.35, z + r * 0.7, 0);
  }
}

function emberMouse(): CompanionParts {
  const root = new THREE.Group();
  const body = group(root);
  box(body, 0.3, 0.22, 0.36, 'orange', 0, 0.02, 0, 0.1); // round bean body
  box(body, 0.22, 0.06, 0.26, 'cream', 0, 0.015, 0.02, 0.03); // pale belly under it
  box(body, 0.24, 0.2, 0.2, 'orange', 0, 0.1, 0.2, 0.09); // head
  box(body, 0.1, 0.08, 0.08, 'cream', 0, 0.12, 0.31, 0.035); // muzzle
  ball(body, 0.028, 'rose', 0, 0.165, 0.35, 1); // nose
  for (const s of [-1, 1]) {
    cyl(body, 0.075, 0.075, 0.025, 'orange', s * 0.1, 0.28, 0.18, 12).rotation.x = Math.PI / 2; // round ears
    cyl(body, 0.05, 0.05, 0.03, 'rose', s * 0.1, 0.28, 0.19, 12).rotation.x = Math.PI / 2;
    box(body, 0.06, 0.04, 0.07, 'rust', s * 0.09, 0, 0.14, 0.015); // front paws
    box(body, 0.07, 0.04, 0.08, 'rust', s * 0.1, 0, -0.12, 0.015); // hind paws
  }
  eyes(body, 0.06, 0.18, 0.29, 0.026);
  // The long tail curls up behind and ends in a glowing coal.
  const tail = group(body, 0, 0.1, -0.17);
  const seg = cyl(tail, 0.022, 0.03, 0.3, 'rust', 0, 0, -0.12, 8);
  seg.rotation.x = -Math.PI / 2.6;
  const coal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 1), matLook('orange', { glow: 1.6 }));
  coal.position.set(0, 0.2, -0.26);
  tail.add(coal);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 1), matLook('butter', { glow: 2 }));
  core.position.copy(coal.position);
  tail.add(core);
  const sparks = sparkRing(root, 0.34, 0.3);
  return { root, body, wingsL: [], wingsR: [], tail, sparks, kind: 'walk', hover: 0, beat: 9 };
}

/** A flat wing panel hinged at the body (x = 0 of its group), pointing out along +x on the right side. */
function wing(parent: THREE.Object3D, side: 1 | -1, w: number, d: number, y: number, z: number, color: 'butter' | 'pine', spot: 'gold' | 'lime', tilt = 0): THREE.Group {
  const g = group(parent, side * 0.06, y, z);
  const panel = box(g, w, 0.02, d, matLook(color, { glow: color === 'butter' ? 0.25 : 0 }), side * (w / 2), 0, 0, 0.01);
  panel.rotation.y = side * tilt;
  box(g, w * 0.32, 0.025, d * 0.32, matLook(spot, { glow: 0.9 }), side * (w * 0.62), 0.003, 0, 0.01);
  return g;
}

function lanternMoth(): CompanionParts {
  const root = new THREE.Group();
  const body = group(root);
  box(body, 0.16, 0.16, 0.18, 'cream', 0, 0.02, 0.08, 0.07); // fluffy thorax
  box(body, 0.13, 0.13, 0.2, matLook('butter', { glow: 1.1 }), 0, 0.03, -0.09, 0.06); // the lantern belly glows
  box(body, 0.14, 0.04, 0.03, 'gold', 0, 0.035, -0.05, 0.012); // belly bands
  box(body, 0.14, 0.04, 0.03, 'gold', 0, 0.035, -0.13, 0.012);
  box(body, 0.14, 0.13, 0.12, 'cream', 0, 0.04, 0.2, 0.06); // head
  eyes(body, 0.045, 0.12, 0.26, 0.03);
  // Feathery antennae.
  for (const s of [-1, 1]) {
    const a = box(body, 0.02, 0.16, 0.02, 'oak', s * 0.04, 0.15, 0.24, 0.008);
    a.rotation.z = -s * 0.45;
    a.rotation.x = 0.35;
    box(body, 0.05, 0.05, 0.02, 'sand', s * 0.09, 0.27, 0.28, 0.015);
  }
  const wingsL = [wing(body, -1, 0.3, 0.22, 0.12, 0.08, 'butter', 'gold', 0.15), wing(body, -1, 0.22, 0.16, 0.1, -0.08, 'butter', 'gold', -0.2)];
  const wingsR = [wing(body, 1, 0.3, 0.22, 0.12, 0.08, 'butter', 'gold', 0.15), wing(body, 1, 0.22, 0.16, 0.1, -0.08, 'butter', 'gold', -0.2)];
  const sparks = sparkRing(root, 0.36, 0.05);
  return { root, body, wingsL, wingsR, tail: null, sparks, kind: 'flutter', hover: 0.8, beat: 2.2 };
}

function pocketDragon(): CompanionParts {
  const root = new THREE.Group();
  const body = group(root);
  box(body, 0.24, 0.22, 0.3, 'lime', 0, 0, 0, 0.09); // round body
  box(body, 0.16, 0.14, 0.04, matLook('gold', { glow: 0.3 }), 0, 0.03, 0.14, 0.03); // gold belly plate
  box(body, 0.24, 0.2, 0.22, 'lime', 0, 0.16, 0.16, 0.09); // big head
  box(body, 0.16, 0.08, 0.1, 'green', 0, 0.17, 0.3, 0.035); // snout
  for (const s of [-1, 1]) {
    ball(body, 0.014, 'forest', s * 0.035, 0.22, 0.35, 0); // nostrils
    const horn = cyl(body, 0.005, 0.03, 0.12, matLook('gold', { metal: 0.3, rough: 0.45, glow: 0.2 }), s * 0.07, 0.33, 0.12, 6);
    horn.rotation.x = -0.5;
    horn.rotation.z = -s * 0.25;
    box(body, 0.05, 0.06, 0.06, 'green', s * 0.08, -0.04, 0.08, 0.02); // little legs tucked under
  }
  eyes(body, 0.07, 0.24, 0.26, 0.032);
  // Back spines.
  for (let i = 0; i < 3; i++) box(body, 0.03, 0.05, 0.05, 'pine', 0, 0.21 - i * 0.03, -0.02 - i * 0.08, 0.012);
  const tail = group(body, 0, 0.04, -0.15);
  const t1 = box(tail, 0.1, 0.08, 0.2, 'lime', 0, 0, -0.08, 0.035);
  t1.rotation.x = 0.25;
  const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), matLook('gold', { glow: 0.8 }));
  tip.position.set(0, -0.05, -0.2);
  tip.scale.set(0.6, 1, 1.2);
  tail.add(tip);
  const wingsL = [wing(body, -1, 0.26, 0.2, 0.2, -0.02, 'pine', 'lime', 0.3)];
  const wingsR = [wing(body, 1, 0.26, 0.2, 0.2, -0.02, 'pine', 'lime', 0.3)];
  const sparks = sparkRing(root, 0.38, 0.1);
  return { root, body, wingsL, wingsR, tail, sparks, kind: 'hover', hover: 0.45, beat: 3.4 };
}

/** A pet from a file (filePets.ts): empty until its model is in. `scale` undoes COMPANION_SCALE for a model that has its true size. */
function filePet(kind: CompanionKind, hover: number, ring: number, trueSize: boolean): CompanionParts {
  const root = new THREE.Group();
  const body = group(root);
  return { root, body, wingsL: [], wingsR: [], tail: null, sparks: sparkRing(root, ring, 0.3), kind, hover, beat: 0, late: true, ...(trueSize ? { scale: 1 } : {}) };
}

const MAKE: Readonly<Record<string, () => CompanionParts>> = {
  pet_ember_mouse: emberMouse,
  pet_lantern_moth: lanternMoth,
  pet_pocket_dragon: pocketDragon,
  pet_kiwi: () => filePet('walk', 0, 0.34, false),
  pet_fox: () => filePet('walk', 0, 0.55, true),
  pet_star_ray: () => ({ ...filePet('hover', 0.85, 0.72, true), gap: 0.75, side: 1.05 }),
  pet_sky_serpent: () => ({ ...filePet('hover', 0.4, 0.5, true), gap: 0.7, side: 0.95 }),
};
/** The pet ids this file draws (config COMPANION_PET_IDS). */
export const COMPANION_MODELS: readonly string[] = Object.keys(MAKE);

/** The model of a follower pet; null for an id this file does not draw. */
export function buildCompanion(id: string): CompanionParts | null {
  const p = MAKE[id]?.();
  if (!p) return null;
  p.root.name = `companion:${id}`;
  p.root.scale.setScalar(p.scale ?? COMPANION_SCALE); // read at play zoom (the first look at 1.0 was a speck beside the doll)
  return p;
}

/**
 * Poses a pet: `moving` 0..1 (how fast it goes), t the clock in seconds, `still` = reduced motion (no flap, bob or spark spin).
 * Wings flap, the mouse scurries (a small hop per step), the tail sways, the sparks turn.
 */
export function poseCompanion(p: CompanionParts, moving: number, t: number, still: boolean, turn = 0): void {
  const k = still ? 0 : 1;
  if (p.pose) {
    p.pose(moving, t, still, turn);
  } else if (p.kind === 'walk') {
    const step = Math.abs(Math.sin(t * p.beat)) * 0.035 * moving * k;
    p.body.position.y = step;
    p.body.rotation.x = -0.06 * moving;
  } else {
    p.body.position.y = p.hover + Math.sin(t * (p.kind === 'flutter' ? 2.1 : 1.6)) * 0.06 * k;
    p.body.rotation.x = 0.12 * moving;
  }
  // The moth: quick big beats, its body dips as the wings go up and weaves a little, as a real one does.
  const flapSpeed = p.kind === 'flutter' ? 27 : 10;
  if (p.kind === 'flutter') {
    p.body.position.y += Math.cos(t * flapSpeed) * 0.022 * k;
    p.body.position.x = (Math.sin(t * 1.9) * 0.05 + Math.sin(t * 4.3) * 0.02) * k;
  }
  const flap = still ? 0.25 : Math.sin(t * flapSpeed) * (p.kind === 'flutter' ? 0.75 : 0.55) + 0.15;
  for (const w of p.wingsL) w.rotation.z = -flap; // the left wing points along -x: a negative turn lifts it
  for (const w of p.wingsR) w.rotation.z = flap;
  if (p.tail) p.tail.rotation.y = Math.sin(t * (p.kind === 'walk' ? 3 : 2)) * (0.25 + 0.2 * moving) * k;
  p.sparks.rotation.y = t * 0.35 * k;
  p.sparks.position.y = (p.kind === 'walk' ? 0.3 : p.hover + (p.scale ? 0.35 : 0.05)) + Math.sin(t * 1.3) * 0.03 * k;
}
