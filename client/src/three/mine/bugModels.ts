// THE MINE'S INSECTS in 3D (29 Dec), after the owner's sheet 'meshy-agent-insecten.png': one low, faceted model per insect, its parts merged into a
// few vertex-coloured meshes (body, glow, legs, wings). Every leg, feeler and body ring hangs on its own bone (one skin, no extra draw calls): the legs
// step with the distance walked (fx/insectGait.ts), so a standing foot stays where it is, and every kind moves as its own sort does. The same model runs on the cave floor (mineBugs3d.ts) and sits in the Bug Jar
// (room/showcase3d.ts). No marks on the wings: plain bands. Built facing +z, standing on y = 0, about half a cell long.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BugId } from '@pixel-hotel/shared';
import { footAt, smooth, Walk } from '../fx/insectGait.ts';

type V = readonly [number, number, number];
interface Part { geo: THREE.BufferGeometry; c: string; to?: string; bone?: number }
/** The groups of a model: what glows by itself, what walks, what flaps. */
type Slot = 'body' | 'glow' | 'legs' | 'wingL' | 'wingR';
/** leg: swings round its hip. ring: a piece of a soft body (`step` = it walks on feet of its own). hind: a cricket's jumping leg. feeler, stalk and shell: what
 *  hangs on the body. */
interface Joint { role: 'leg' | 'ring' | 'hind' | 'feeler' | 'stalk' | 'shell'; at: V; side: number; phase: number; reach: number; step?: boolean }
/** Bone 0 stands on the floor, bone 1 is the trunk (it bobs and leans); the joints come after those. */
const TRUNK = 1;
type Out = Record<Slot, Part[]> & { joints: Joint[] };
const hang = (o: Out, j: Joint, slot: Slot, parts: readonly Part[]): number => {
  const bone = o.joints.push(j) + TRUNK;
  o[slot].push(...parts.map((p) => ({ ...p, bone })));
  return bone;
};
const feeler = (o: Out, s: number, root: V, parts: readonly Part[]): number => hang(o, { role: 'feeler', at: root, side: s, phase: 0, reach: 0 }, 'body', parts);

const matBody = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.62, metalness: 0.05 });
const matShell = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.3, metalness: 0.35 });
const matGlow = new THREE.MeshBasicMaterial({ vertexColors: true });
const matWing = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, side: THREE.DoubleSide });
export const BUG_MATERIALS: readonly THREE.Material[] = [matBody, matShell, matGlow, matWing];

const at = (g: THREE.BufferGeometry, p: V, r: V = [0, 0, 0]): THREE.BufferGeometry =>
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(1, 1, 1)));
/** A cut egg: rx, ry, rz. */
const egg = (s: V, p: V, c: string, to?: string, r?: V, d = 1): Part => ({ geo: at(new THREE.IcosahedronGeometry(1, d).scale(...s), p, r), c, ...(to ? { to } : {}) });
/** A crystal or a horn: a six-sided point. */
const point = (w: number, h: number, p: V, r: V, c: string, to?: string, n = 5): Part => {
  const g = mergeGeometries([new THREE.ConeGeometry(w, h * 0.45, n).translate(0, h * 0.775, 0), new THREE.CylinderGeometry(w, w * 0.8, h * 0.55, n).translate(0, h * 0.275, 0)])!;
  return { geo: at(g, p, r), c, ...(to ? { to } : {}) };
};
/** A stick from a to b. */
const stick = (a: V, b: V, r0: number, r1: number, c: string, n = 5): Part => {
  const va = new THREE.Vector3(...a);
  const d = new THREE.Vector3(...b).sub(va);
  const g = new THREE.CylinderGeometry(r1, r0, d.length(), n).translate(0, d.length() / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a);
  return { geo: g, c };
};
/** A leg in two pieces: hip, knee, foot. */
const leg = (hip: V, knee: V, foot: V, r: number, c: string): Part[] => [stick(hip, knee, r, r * 0.85, c), stick(knee, foot, r * 0.85, r * 0.45, c)];
const EYE = '#181425';
const eyes = (x: number, y: number, z: number, r: number): Part[] => [-1, 1].flatMap((s) => [egg([r, r, r], [s * x, y, z], EYE), egg([r * 0.32, r * 0.32, r * 0.32], [s * x * 1.05, y + r * 0.45, z + r * 0.75], '#ffffff', undefined, undefined, 0)]);
/** Pairs of legs along the body (`zs` from the front). Six legs walk in tripods, three and three; `wave` = one pair after the other, from the back to the front. */
function sixLegs(o: Out, c: string, wide: number, y: number, zs: readonly number[], r = 0.022, reach = 0.13, wave = 0): void {
  zs.forEach((z, i) => {
    for (const s of [-1, 1]) {
      const fan = (i - (zs.length - 1) / 2) * -0.07;
      const phase = wave ? i * wave + (s > 0 ? 0.5 : 0) : ((i + (s > 0 ? 1 : 0)) % 2) * 0.5;
      hang(o, { role: 'leg', at: [s * wide * 0.6, y, z], side: s, phase, reach: wide * 0.4 + reach }, 'legs', leg([s * wide * 0.6, y, z], [s * (wide + reach * 0.45), y + 0.035, z + fan], [s * (wide + reach), 0, z + fan * 1.7], r, c));
    }
  });
}

type Make = (o: Out) => void;
const DARK = '#3a4153';
const DARK_LIT = '#59627a';

/** A beetle with two shining wing cases and a seam; `glow` = the cases give light. */
const beetle = (shell: string, shellLit: string, glow: boolean, horns: string | null): Make => (o) => {
  const legs = glow ? DARK : '#4a3b3f';
  o.body.push(egg([0.135, 0.09, 0.17], [0, 0.11, -0.03], legs), egg([0.115, 0.085, 0.075], [0, 0.125, 0.125], horns ? shell : DARK, horns ? shellLit : DARK_LIT), egg([0.075, 0.06, 0.06], [0, 0.105, 0.2], legs, glow ? DARK_LIT : '#6b5557'), ...eyes(0.055, 0.125, 0.225, 0.024));
  for (const s of [-1, 1]) (glow ? o.glow : o.body).push(egg([0.082, 0.1, 0.165], [s * 0.066, 0.155, -0.055], shell, shellLit, [0, 0, s * -0.22]));
  o.body.push(stick([0, 0.262, 0.03], [0, 0.2, -0.2], 0.012, 0.01, legs));
  if (horns) for (const s of [-1, 1]) o.body.push(stick([s * 0.045, 0.14, 0.23], [s * 0.1, 0.21, 0.28], 0.026, 0.022, shell), stick([s * 0.1, 0.21, 0.28], [s * 0.055, 0.29, 0.31], 0.022, 0.006, shellLit));
  else for (const s of [-1, 1]) feeler(o, s, [s * 0.04, 0.14, 0.24], [stick([s * 0.04, 0.14, 0.24], [s * 0.1, 0.23, 0.3], 0.011, 0.01, DARK_LIT), egg([0.02, 0.02, 0.028], [s * 0.1, 0.235, 0.31], DARK_LIT)]);
  sixLegs(o, legs, 0.13, 0.085, [0.12, 0, -0.12]);
};

const MAKE: Record<BugId, Make> = {
  glow_beetle: beetle('#1fa9b4', '#7ff2ee', true, null),
  golden_scarab: beetle('#c98a1e', '#ffdf6b', false, '#ffdf6b'),
  // Six plates, each over the next, like a small stone roll.
  stone_woodlouse: (o) => {
    for (let i = 0; i < 7; i++) {
      const k = Math.sin(((i + 0.8) / 7.6) * Math.PI);
      o.body.push(egg([0.08 + 0.09 * k, 0.05 + 0.1 * k, 0.062], [0, 0.055 + 0.035 * k, 0.19 - i * 0.066], i % 2 ? '#67616b' : '#7b757e', '#a39ca3', [-0.35, 0, 0]));
    }
    o.body.push(egg([0.062, 0.05, 0.045], [0, 0.07, 0.235], '#514c58', '#6d6673'), ...eyes(0.042, 0.085, 0.262, 0.02));
    for (const s of [-1, 1]) feeler(o, s, [s * 0.03, 0.085, 0.265], leg([s * 0.03, 0.085, 0.265], [s * 0.085, 0.12, 0.31], [s * 0.12, 0.06, 0.34], 0.011, '#7b757e'));
    sixLegs(o, '#514c58', 0.12, 0.05, [0.15, 0.075, 0, -0.075, -0.15], 0.016, 0.075, 0.18);
  },
  mushroom_caterpillar: (o) => {
    // Each ring walks on its own feet: the wave starts at the tail and runs to the head, the caps ride along.
    const ring = Array.from({ length: 7 }, (_, i) => o.joints.push({ role: 'ring', at: [0, 0, 0.205 - i * 0.075], side: 0, phase: i * 0.15, reach: 0.1, step: true }) + TRUNK);
    const on = (i: number, slot: Slot, ...parts: Part[]): void => void o[slot].push(...parts.map((p) => ({ ...p, bone: ring[i]! })));
    for (let i = 0; i < 6; i++) on(i + 1, 'body', egg([0.088, 0.082, 0.062], [Math.sin(i * 1.1) * 0.022, 0.09, 0.13 - i * 0.075], i % 2 ? '#d9c7a4' : '#ecdcbb', '#f8efd8'));
    on(0, 'body', egg([0.1, 0.095, 0.085], [0, 0.105, 0.21], '#f1e3c6', '#fdf6e4'), ...eyes(0.062, 0.115, 0.28, 0.027));
    const cap = (i: number, x: number, y: number, z: number, k: number): void => {
      on(i, 'body', stick([x, y - 0.03, z], [x, y + 0.09 * k, z], 0.034 * k, 0.026 * k, '#f3e6cc'));
      on(i, 'body', { geo: at(new THREE.SphereGeometry(0.115 * k, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1), [x, y + 0.075 * k, z]), c: '#a8322d', to: '#dd5a44' });
      for (const [a, e] of [[0.3, 0.75], [2.4, 0.7], [4.3, 0.8], [1.2, 0.2]] as const) on(i, 'body', egg([0.02 * k, 0.012 * k, 0.02 * k], [x + Math.cos(a) * e * 0.105 * k, y + (0.075 + 0.086 * Math.sqrt(1 - e * e)) * k, z + Math.sin(a) * e * 0.105 * k], '#fff4dc', undefined, undefined, 0));
    };
    cap(3, 0, 0.155, 0.0, 1.15);
    cap(5, 0.05, 0.14, -0.17, 0.62);
    cap(1, -0.055, 0.14, 0.125, 0.55);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) on(i + 1, 'legs', stick([s * 0.05, 0.05, 0.13 - i * 0.075], [s * 0.06, 0, 0.13 - i * 0.075], 0.02, 0.013, '#9a7f63'));
  },
  ember_firefly: (o) => {
    o.body.push(egg([0.06, 0.055, 0.1], [0, 0.11, 0.05], '#4b3a3c', '#6a5150'), egg([0.065, 0.055, 0.045], [0, 0.12, 0.15], '#55403f', '#785a57'), ...eyes(0.05, 0.13, 0.18, 0.028));
    o.glow.push(egg([0.066, 0.06, 0.1], [0, 0.1, -0.1], '#ffc95e', '#fff3c0'));
    for (const s of [-1, 1]) {
      feeler(o, s, [s * 0.025, 0.16, 0.17], [stick([s * 0.025, 0.16, 0.17], [s * 0.08, 0.24, 0.23], 0.009, 0.008, '#4b3a3c'), stick([s * 0.08, 0.24, 0.23], [s * 0.15, 0.26, 0.27], 0.008, 0.005, '#4b3a3c')]);
      const w = o[s < 0 ? 'wingL' : 'wingR'];
      w.push(egg([0.06, 0.02, 0.15], [s * 0.06, 0.0, -0.12], '#7c2f35', '#b4534f', [0, s * -0.28, 0]), egg([0.055, 0.006, 0.14], [s * 0.115, -0.012, -0.11], '#e8dcc0', '#fff8e6', [0, s * -0.6, 0]));
    }
    sixLegs(o, '#4b3a3c', 0.055, 0.08, [0.12, 0.06, 0], 0.013, 0.085);
  },
  moon_moth: (o) => {
    o.body.push(egg([0.055, 0.055, 0.14], [0, 0.1, -0.05], '#d8cdb8', '#f2eadb'), egg([0.075, 0.07, 0.07], [0, 0.115, 0.07], '#f2eadb', '#ffffff'), egg([0.05, 0.047, 0.042], [0, 0.125, 0.145], '#e9dfcb', '#ffffff'), ...eyes(0.035, 0.135, 0.172, 0.022));
    for (const s of [-1, 1]) {
      // Feathered feelers.
      feeler(o, s, [s * 0.018, 0.165, 0.155], [stick([s * 0.018, 0.165, 0.155], [s * 0.1, 0.25, 0.21], 0.008, 0.005, '#cdbd9d'), egg([0.028, 0.007, 0.062], [s * 0.072, 0.218, 0.188], '#e6d9bd', '#fbf3e2', [-0.8, s * 0.95, 0])]);
      const w = o[s < 0 ? 'wingL' : 'wingR'];
      const pane = (pts: readonly (readonly [number, number])[], c: string, y: number): void => {
        const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(s * x, -z)));
        w.push({ geo: at(new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: false }), [0, y, 0], [-Math.PI / 2, 0, 0]), c });
      };
      // The pale edge, and the blue-grey band inside it.
      pane([[0.02, 0.1], [0.17, 0.17], [0.31, 0.16], [0.33, 0.08], [0.25, -0.03], [0.13, -0.04], [0.02, 0]], '#efe6d3', 0.0);
      pane([[0.05, 0.085], [0.17, 0.135], [0.275, 0.13], [0.285, 0.075], [0.22, 0.0], [0.13, -0.012], [0.05, 0.02]], '#a9b4cd', 0.006);
      pane([[0.02, 0.01], [0.14, -0.03], [0.23, -0.07], [0.21, -0.17], [0.13, -0.3], [0.085, -0.19], [0.02, -0.08]], '#e4dac6', -0.008);
      pane([[0.05, -0.02], [0.13, -0.05], [0.19, -0.085], [0.17, -0.155], [0.115, -0.2], [0.075, -0.13]], '#8f9dbb', -0.002);
    }
    sixLegs(o, '#cdbd9d', 0.05, 0.07, [0.1, 0.05, 0], 0.011, 0.06);
  },
  cave_spider: (o) => {
    const F = '#8d8791';
    const L = '#cfc9d0';
    o.body.push(egg([0.13, 0.12, 0.14], [0, 0.17, -0.1], F, L), egg([0.095, 0.08, 0.09], [0, 0.135, 0.09], '#7d7782', '#bdb6bf'));
    // A shaggy back: short tufts lying down.
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const e = 0.25 + (i / 14) * 0.6;
      o.body.push(point(0.026, 0.085, [Math.cos(a) * e * 0.12, 0.17 + 0.11 * Math.sqrt(1 - e * e), -0.1 + Math.sin(a) * e * 0.13], [Math.sin(a) * e * 1.3 - 0.5, 0, -Math.cos(a) * e * 1.3], i % 3 ? '#b8b1ba' : L, undefined, 4));
    }
    o.body.push(...eyes(0.028, 0.15, 0.168, 0.024), ...eyes(0.068, 0.165, 0.145, 0.016));
    for (const s of [-1, 1]) o.body.push(egg([0.022, 0.035, 0.02], [s * 0.028, 0.085, 0.17], '#5b5561'));
    [0.13, 0.07, 0.0, -0.07].forEach((z, i) => {
      for (const s of [-1, 1]) {
        const fan = [0.16, 0.06, -0.06, -0.17][i]!;
        // Two sets of four, the legs of a set a hair after each other.
        hang(o, { role: 'leg', at: [s * 0.06, 0.13, z], side: s, phase: ((i + (s > 0 ? 1 : 0)) % 2) * 0.5 + i * 0.03, reach: 0.22 }, 'legs', [stick([s * 0.06, 0.13, z], [s * 0.19, 0.22, z + fan * 0.6], 0.028, 0.03, '#b8b1ba'), stick([s * 0.19, 0.22, z + fan * 0.6], [s * 0.26, 0.09, z + fan], 0.03, 0.024, F), stick([s * 0.26, 0.09, z + fan], [s * 0.28, 0, z + fan * 1.15], 0.022, 0.012, '#4d4854')]);
      }
    });
  },
  crystal_snail: (o) => {
    const S = '#b3a58f';
    const L = '#d9ccb4';
    o.body.push(egg([0.09, 0.045, 0.27], [0, 0.04, -0.02], '#978a77', S), egg([0.075, 0.075, 0.09], [0, 0.09, 0.17], S, L), egg([0.066, 0.066, 0.06], [0, 0.15, 0.235], S, L));
    for (const s of [-1, 1]) hang(o, { role: 'stalk', at: [s * 0.028, 0.17, 0.24], side: s, phase: 0, reach: 0 }, 'body', [stick([s * 0.028, 0.17, 0.24], [s * 0.05, 0.29, 0.27], 0.014, 0.011, S), egg([0.024, 0.024, 0.024], [s * 0.05, 0.3, 0.272], EYE)]);
    // The shell: a wound stone and the crystals grown out of it.
    const shell = hang(o, { role: 'shell', at: [0, 0.07, -0.04], side: 0, phase: 0, reach: 0 }, 'body', [egg([0.105, 0.135, 0.135], [0, 0.18, -0.06], '#5d2f7d', '#9b62c4')]);
    for (const s of [-1, 1]) o.body.push({ geo: at(new THREE.TorusGeometry(0.062, 0.022, 4, 9), [s * 0.092, 0.18, -0.06], [0, Math.PI / 2, 0]), c: '#8a50b4', to: '#c79be6', bone: shell }, { ...egg([0.02, 0.026, 0.026], [s * 0.105, 0.18, -0.06], '#d9b8f0'), bone: shell });
    for (const [x, y, z, h, rx, rz] of [[0, 0.27, -0.06, 0.2, -0.1, 0], [0.06, 0.25, -0.02, 0.14, 0.2, -0.5], [-0.065, 0.25, -0.03, 0.15, 0.1, 0.55], [0.02, 0.24, -0.15, 0.16, -0.75, -0.15], [-0.04, 0.22, -0.17, 0.11, -1.15, 0.35]] as const) o.glow.push({ ...point(0.042, h, [x, y, z], [rx, 0.4, rz], '#8b45c0', '#e2c2ff', 6), bone: shell });
  },
  frost_cricket: (o) => {
    const B = '#7287ab';
    const L = '#b4c6e0';
    o.body.push(egg([0.07, 0.07, 0.19], [0, 0.15, -0.06], '#5e7196', B), egg([0.075, 0.08, 0.075], [0, 0.17, 0.12], B, L), egg([0.066, 0.07, 0.058], [0, 0.165, 0.2], B, L), ...eyes(0.055, 0.185, 0.225, 0.028));
    for (const s of [-1, 1]) {
      o.body.push(egg([0.03, 0.05, 0.19], [s * 0.05, 0.19, -0.08], '#8fa5c8', '#d2e0f2', [0.08, 0, s * -0.4]));
      feeler(o, s, [s * 0.03, 0.225, 0.22], [stick([s * 0.03, 0.225, 0.22], [s * 0.07, 0.38, 0.2], 0.009, 0.007, '#5e7196'), stick([s * 0.07, 0.38, 0.2], [s * 0.12, 0.45, 0.08], 0.007, 0.004, '#5e7196')]);
      // The big hind legs: knees high over the back.
      hang(o, { role: 'hind', at: [s * 0.07, 0.12, -0.05], side: s, phase: 0, reach: 0 }, 'legs', [stick([s * 0.07, 0.12, -0.05], [s * 0.125, 0.27, -0.16], 0.036, 0.022, B), stick([s * 0.125, 0.27, -0.16], [s * 0.15, 0.03, -0.27], 0.02, 0.013, L), stick([s * 0.15, 0.03, -0.27], [s * 0.155, 0, -0.2], 0.014, 0.01, '#5e7196')]);
    }
    for (const [z, h, r] of [[0.03, 0.09, 0.1], [-0.04, 0.15, -0.15], [-0.11, 0.19, -0.35], [-0.18, 0.12, -0.7]] as const) o.glow.push(point(0.03, h, [0, 0.215, z], [r, 0.3, 0], '#4fb4e6', '#e4faff', 5));
    sixLegs(o, '#5e7196', 0.055, 0.11, [0.15, 0.06], 0.016, 0.1);
  },
  lantern_worm: (o) => {
    // It lies in a soft S, its head up; round lamps along the back.
    for (let i = 0; i < 9; i++) {
      const k = i / 8;
      const w = 0.085 * (1 - k * 0.55);
      const x = Math.sin(k * 4.2) * 0.085;
      const y = w * 0.95 + Math.max(0, 0.32 - k) * 0.42;
      const z = 0.2 - k * 0.5;
      const ring = hang(o, { role: 'ring', at: [x, 0, z], side: 0, phase: i * 0.14, reach: k }, 'body', [egg([w, w * 0.96, 0.052], [x, y, z], i % 2 ? '#46536f' : '#556385', '#7f8fb2')]);
      if (i > 0 && i < 8) o.glow.push({ ...egg([w * 0.52, w * 0.4, 0.034], [x, y + w * 0.8, z], '#2fc8ee', '#d2fbff'), bone: ring });
      if (i === 0) o.body.push(...[egg([0.09, 0.085, 0.075], [0, 0.23, 0.245], '#556385', '#8a9abf'), ...eyes(0.06, 0.245, 0.29, 0.022), stick([0, 0.2, 0.31], [0, 0.18, 0.345], 0.026, 0.008, '#39445c')].map((p) => ({ ...p, bone: ring })));
    }
  },
};

/** Which insects shine like metal. */
const SHELL: ReadonlySet<BugId> = new Set(['golden_scarab']);
/** Where the wings hinge. */
const HINGE: Partial<Record<BugId, V>> = { moon_moth: [0.02, 0.135, 0.05], ember_firefly: [0.02, 0.165, 0.11] };

/** One merged geometry, each part painted: `c` below to `to` on top, a little darker underneath. */
function merge(parts: readonly Part[]): THREE.BufferGeometry {
  const list = parts.map(({ geo, c, to, bone = TRUNK }) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.computeVertexNormals();
    const p = g.attributes.position!;
    const n = g.attributes.normal!;
    const a = new THREE.Color(c);
    const b = new THREE.Color(to ?? c);
    const col = new Float32Array(p.count * 3);
    const mix = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      mix.copy(a).lerp(b, Math.max(0, n.getY(i)) ** 1.2).multiplyScalar(0.9 + 0.1 * n.getY(i));
      mix.toArray(col, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(p.count * 4).map((_, i) => (i % 4 ? 0 : bone)), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(p.count * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
    return g;
  });
  return mergeGeometries(list)!;
}

interface Shape { geo: Partial<Record<Slot, THREE.BufferGeometry>>; joints: readonly Joint[] }
const built = new Map<BugId, Shape>();
function shapeOf(id: BugId): Shape {
  let g = built.get(id);
  if (!g) {
    const o: Out = { body: [], glow: [], legs: [], wingL: [], wingR: [], joints: [] };
    MAKE[id](o);
    g = { geo: {}, joints: o.joints };
    for (const slot of ['body', 'glow', 'legs', 'wingL', 'wingR'] as const) if (o[slot].length) g.geo[slot] = merge(o[slot]);
    built.set(id, g);
  }
  return g;
}

/** How a kind walks: how far a foot swings from back to front (model units) and the most steps per second. */
const GAIT: Partial<Record<BugId, { swing: number; hz?: number }>> = {
  glow_beetle: { swing: 0.17 }, golden_scarab: { swing: 0.18, hz: 5.5 }, stone_woodlouse: { swing: 0.085 }, mushroom_caterpillar: { swing: 0.055 }, cave_spider: { swing: 0.24, hz: 5 },
  ember_firefly: { swing: 0.07 }, moon_moth: { swing: 0.06 }, frost_cricket: { swing: 0.1 },
};
const LIFT = 0.42;

export interface BugPose {
  /** Clock (s). */
  t: number;
  /** How far it went over the floor since the last pose (world units, turning on the spot included): its legs follow this. */
  dist: number;
  /** 0 = sits with its wings folded, 1 = in the air. */
  air: number;
  /** A cricket's leap: 0 = takes off, 1 = lands; missing = on the floor. */
  leap?: number;
  /** 0 = out .. 1 = down in its hole: it comes up head first. */
  under?: number;
  /** In the net: the legs kick. */
  kick?: boolean;
}
export interface BugModel {
  root: THREE.Group;
  pose(p: BugPose): void;
  /** Gives back what this one insect made (its shape is shared and stays). */
  free(): void;
}

/** An insect model. `still` = reduced motion: it only walks. */
export function bugModel(id: BugId, seed = 0, still = false): BugModel {
  const { geo, joints } = shapeOf(id);
  const root = new THREE.Group();
  /** Leans, heaves and squashes as a whole; the root stays where the rule has the insect. */
  const all = new THREE.Group();
  root.add(all);
  const floor = new THREE.Bone();
  const trunk = new THREE.Bone();
  const bones = joints.map((j) => {
    const b = new THREE.Bone();
    b.position.set(...j.at);
    (j.role === 'leg' || j.role === 'hind' || j.role === 'ring' ? floor : trunk).add(b);
    return b;
  });
  floor.add(trunk);
  all.add(floor);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton([floor, trunk, ...bones]);
  const skin = (slot: Slot, m: THREE.Material): void => {
    if (!geo[slot]) return;
    const mesh = new THREE.SkinnedMesh(geo[slot], m);
    mesh.castShadow = slot === 'body';
    mesh.frustumCulled = false; // a handful a floor, and hidden when its cell is dark
    mesh.bind(skeleton, new THREE.Matrix4());
    all.add(mesh);
  };
  // The firefly's lamp goes up and down by itself.
  const lamp = id === 'ember_firefly' ? matGlow.clone() : null;
  skin('body', SHELL.has(id) ? matShell : matBody);
  skin('glow', lamp ?? matGlow);
  skin('legs', matBody);
  const hinge = HINGE[id];
  const wings = ([['wingL', -1], ['wingR', 1]] as const).flatMap(([slot, s]) => {
    if (!geo[slot] || !hinge) return [];
    const mesh = new THREE.Mesh(geo[slot], matWing);
    mesh.position.set(s * hinge[0], hinge[1], hinge[2]);
    trunk.add(mesh);
    return [{ mesh, s }];
  });
  const gait = GAIT[id];
  const walk = gait ? new Walk(gait.swing, gait.hz) : null;
  const ph = seed * 1.7;
  const soft = id === 'crystal_snail' || id === 'lantern_worm';
  let last: number | null = null;
  let gone = 0;

  return {
    root,
    free() {
      skeleton.dispose();
      lamp?.dispose();
    },
    pose({ t, dist, air, leap, under = 0, kick = false }) {
      const dt = last === null ? 0 : Math.min(0.1, Math.max(0, t - last));
      last = t;
      const way = dist / (root.scale.x || 1);
      const ground = leap === undefined && air < 0.5;
      if (ground) gone += way;
      walk?.step(ground ? way : 0, dt);
      const go = walk?.go ?? 0;
      const swing = gait?.swing ?? 0;
      const alive = still ? 0 : 1;
      const breath = Math.sin(t * 2.2 + ph) * alive;
      const cycle = (walk?.phase ?? 0) * Math.PI * 2;

      all.position.set(0, 0, 0);
      all.rotation.set(0, 0, 0);
      all.scale.set(1, 1, 1);
      trunk.position.set(0, 0, 0);
      trunk.rotation.set(0, 0, 0);
      trunk.scale.set(1 - breath * 0.008, 1 + breath * 0.018, 1);

      if (ground && walk) {
        // Six legs: the trunk sways a little to the set of three that stands, and hardly goes up and down.
        trunk.position.y = Math.abs(Math.sin(cycle)) * 0.006 * go;
        trunk.rotation.y = Math.sin(cycle) * 0.035 * go;
        if (id === 'cave_spider') {
          trunk.position.y -= 0.022 * go; // it runs low and stands up when it stops
          trunk.rotation.y = 0;
        }
      }
      joints.forEach((j, i) => {
        const b = bones[i]!;
        b.position.set(...j.at);
        b.rotation.set(0, 0, 0);
        b.scale.set(1, 1, 1);
        const f = walk ? footAt(walk.phase + j.phase, walk.duty) : { z: 0, up: 0 };
        switch (j.role) {
          case 'leg': {
            if (kick) b.rotation.set(0, Math.sin(t * 26 + i * 2.1) * 0.35 * alive, j.side * -0.35);
            else {
              const tuck = Math.max(air, leap === undefined ? 0 : Math.sin(Math.PI * Math.min(1, leap * 1.1)));
              // Round the hip: + on the left is forward on the right.
              b.rotation.y = -j.side * Math.asin(Math.max(-0.9, Math.min(0.9, (f.z * swing) / j.reach))) * go * (1 - tuck);
              b.rotation.z = j.side * (f.up * LIFT * go * (1 - tuck) - 0.55 * tuck);
              // A spider that waits feels with a front leg now and then.
              if (id === 'cave_spider' && i === (seed % 2)) b.rotation.z += j.side * Math.max(0, Math.sin(t * 9)) * 0.3 * smooth(Math.sin(t * 0.7 + ph) * 6 - 4.6) * (1 - go) * alive;
            }
            break;
          }
          case 'ring':
            if (j.step) {
              b.position.z += f.z * swing * go;
              b.position.y += f.up * 0.035 * go;
              // The head looks round while it stands.
              if (i === 0) b.rotation.y = Math.sin(t * 0.8 + ph) * 0.3 * (1 - go) * alive;
            } else {
              // The worm: a slow squeeze runs along it, the front end looks about.
              const w = Math.sin(t * 2.1 - j.phase * 9 + ph) * alive;
              b.position.x += w * 0.014 * (0.4 + j.reach) + Math.sin(t * 0.9 + ph) * 0.05 * Math.max(0, 1 - j.reach * 3.2) * alive;
              b.scale.set(1 + w * 0.05, 1 + w * 0.05, 1);
            }
            break;
          case 'hind':
            // Folded; kicks out at the take-off, trails in the air, folds for the landing.
            b.rotation.x = leap === undefined ? (kick ? Math.sin(t * 20 + j.side) * 0.4 * alive : 0) : 1.15 * smooth(leap / 0.1) * (1 - smooth((leap - 0.55) / 0.4));
            break;
          case 'feeler': {
            // They feel the floor ahead by turns; quicker on the way.
            const busy = Math.sin(t * (2.1 + j.side * 0.3) + ph + j.side) * 0.16 + Math.sin(t * 7 + j.side * 1.4) * 0.07 * smooth(Math.sin(t * 0.8 + ph) * 3);
            b.rotation.set(busy * alive * (1 - 0.6 * air) + 0.15 * go, j.side * 0.1 * Math.sin(t * 1.3 + ph) * alive, 0);
            break;
          }
          case 'stalk':
            b.rotation.set(Math.sin(t * 0.9 + j.side * 1.1 + ph) * 0.16 * alive, 0, Math.sin(t * 0.63 + j.side * 2 + ph) * 0.18 * alive);
            b.scale.y = 1 - 0.38 * smooth(Math.sin(t * 0.5 + ph + j.side * 0.25) * 8 - 6.9) * alive; // pulls an eye in now and then
            break;
          case 'shell':
            b.rotation.set(Math.sin(gone * 42) * 0.035, 0, Math.sin(gone * 21 + 0.6) * 0.06);
            break;
        }
      });
      if (id === 'crystal_snail') {
        // It glides on a wave under its foot: longer, shorter, never a step.
        const wave = Math.sin(gone * 42);
        trunk.scale.set(1 - wave * 0.015, 1 - wave * 0.02, 1 + wave * 0.045);
      }
      if (soft || under > 0) {
        all.rotation.x = -0.75 * under;
        all.position.z = -0.1 * under;
      }

      if (leap !== undefined) {
        // One leap: nose up off the floor, over, down; it gives on landing (the squash eases out in `after`).
        all.rotation.x = -0.5 * smooth(leap / 0.12) + 0.85 * smooth((leap - 0.2) / 0.7) - 0.35 * smooth((leap - 0.9) / 0.1);
      }
      const rest = 1 - air;
      if (id === 'moon_moth' && wings.length) {
        // Big slow wings: the body drops as they go up and lifts as they come down, and the line is never straight. It sits with its wings flat and
        // slowly lifts them.
        const beat = t * 4.6 * Math.PI * 2 + ph;
        const flap = (0.3 + 0.85 * Math.sin(beat)) * air + rest * (0.06 + 0.42 * smooth(Math.sin(t * 0.9 + ph) * 1.4) * alive);
        for (const { mesh, s } of wings) mesh.rotation.set(0, -s * 0.12 * Math.cos(beat) * air, s * flap);
        all.position.set((Math.sin(t * 3.7 + ph) * 0.11 + Math.sin(t * 6.1) * 0.04) * air * alive, (Math.cos(beat) * 0.045 + Math.sin(t * 2.9 + ph) * 0.1 + Math.sin(t * 5.3) * 0.04) * air * alive, Math.cos(t * 4.3 + ph) * 0.08 * air * alive);
        all.rotation.set((-0.15 + Math.cos(beat) * 0.1) * air, Math.sin(t * 3.7 + ph + 0.6) * 0.35 * air * alive, Math.sin(t * 3.1 + ph) * 0.16 * air * alive);
      } else if (id === 'ember_firefly' && wings.length) {
        // It hangs under its open cases, tail down, and swings up in a J with its lamp lit; sitting, the lamp breathes.
        const u = t / 2.9 + ph - Math.floor(t / 2.9 + ph);
        const lit = smooth((u - 0.3) / 0.08) * (1 - smooth((u - 0.55) / 0.25));
        const j = u < 0.3 ? -smooth(u / 0.3) : u < 0.62 ? 2 * smooth((u - 0.3) / 0.32) - 1 : 1 - smooth((u - 0.62) / 0.38);
        for (const { mesh, s } of wings) mesh.rotation.set(0, s * -0.5 * air, s * (0.75 + 0.3 * Math.sin(t * 11 * Math.PI * 2)) * air);
        all.position.y = j * 0.13 * air * alive;
        all.rotation.x = (-0.55 - 0.15 * j) * air;
        lamp!.color.setScalar(still ? 1 : (0.42 + 0.85 * lit) * air + rest * (0.8 + 0.25 * Math.sin(t * 1.6 + ph)));
      }
    },
  };
}
