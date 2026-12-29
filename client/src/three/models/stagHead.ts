// THE STAG on its shield (29 Dec, manager: "the antlers read as sticks, a better face"). The head is one lofted net along a line that comes out of the
// shield, up the neck, over the crown and down the long muzzle, so the face looks at you from the front and from above. The antlers are thick bent beams that
// sweep out and close again at the top, with curved tines. In code: a loft of rings needs no Blender. Looks along +z, its back on the wall plane.
import * as THREE from 'three';
import { Craft } from './craft.ts';
import { lathe, vine } from './preciousCraft.ts';

const WALL = -0.06;
const SIDES = 10;
type Ring = readonly [y: number, z: number, wide: number, deep: number];
type Paint = (ring: number, up: number, side: number) => string;

/** Rings round a bent line in the middle plane, skinned and closed at the end; `paint` = the colour at a ring (up 1 = the top side, side = -1..1). */
function loft(rings: readonly Ring[], paint: Paint): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  const c = new THREE.Color();
  rings.forEach(([y, z, wide, deep], k) => {
    const [a, b] = [rings[Math.max(0, k - 1)]!, rings[Math.min(rings.length - 1, k + 1)]!];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // Square on the line, pointing to the top side of the head.
    const [uy, uz] = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
    for (let i = 0; i < SIDES; i++) {
      const t = (i / SIDES) * Math.PI * 2;
      const [up, side] = [Math.cos(t), Math.sin(t)];
      pos.push(side * wide, y + uy * up * deep, z + uz * up * deep);
      c.set(paint(k, up, side)).toArray(col, col.length);
    }
  });
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < SIDES; i++) {
    const [p, q] = [k * SIDES + i, k * SIDES + ((i + 1) % SIDES)];
    index.push(p, p + SIDES, q, q, p + SIDES, q + SIDES);
  }
  const last = rings.length - 1;
  const [y, z] = rings[last]!;
  pos.push(0, y, z);
  c.set(paint(last, 0, 0)).toArray(col, col.length);
  for (let i = 0; i < SIDES; i++) index.push(last * SIDES + ((i + 1) % SIDES), last * SIDES + i, rings.length * SIDES);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const out = g.toNonIndexed();
  g.dispose();
  return out;
}

const [COAT, DARK, PALE, NOSE] = ['#8f5a38', '#5e3a28', '#d9bd97', '#2a2022'] as const;

export function stagHeadCraft(g: THREE.Group): void {
  const c = new Craft(0);
  // The shield: a dark board with a lighter one on it.
  const shield = (k: number): [number, number][] => [[-0.25, 0.3], [0, 0.35], [0.25, 0.3], [0.27, 0.02], [0.17, -0.24], [0, -0.38], [-0.17, -0.24], [-0.27, 0.02]].map(([x, y]) => [x! * k, y! * k]);
  c.sawn(shield(1), 0.05, 'smokedDark', 0, 0.94, WALL + 0.025, { edge: 0.014 });
  c.sawn(shield(0.8), 0.04, 'honey', 0, 0.94, WALL + 0.055, { edge: 0.012 });
  // The neck with its pale throat, then the head from the crown to the nose.
  c.shape(loft([[0.76, WALL + 0.06, 0.15, 0.17], [0.86, WALL + 0.15, 0.14, 0.15], [0.98, WALL + 0.22, 0.115, 0.12], [1.07, WALL + 0.25, 0.09, 0.09]], (_, up) => (up < -0.5 ? PALE : up < 0.2 ? COAT : DARK)), 'hide');
  c.shape(loft([
    [1.185, WALL + 0.17, 0.03, 0.02], [1.165, WALL + 0.2, 0.085, 0.06], [1.115, WALL + 0.25, 0.122, 0.092], [1.05, WALL + 0.295, 0.124, 0.098], [0.98, WALL + 0.335, 0.094, 0.082],
    [0.9, WALL + 0.38, 0.068, 0.064], [0.835, WALL + 0.415, 0.066, 0.06], [0.79, WALL + 0.437, 0.06, 0.052], [0.768, WALL + 0.448, 0.036, 0.03],
  ], (k, up, side) => {
    if (k >= 7) return up > -0.3 ? NOSE : PALE;
    if (k >= 5 && (up < 0.45 || k === 6)) return PALE;
    if (up < -0.4) return PALE;
    return Math.abs(side) < 0.6 && up > 0 && k > 2 ? DARK : COAT;
  }), 'hide');
  // The wet nose, broad and dark, on the end of the muzzle.
  c.shape(ball(0.05, 0.034, 0.03, NOSE), 'hide', 0, 0.828, WALL + 0.462, [-0.5, 0, 0]);
  for (const s of [-1, 1]) {
    // A dark eye in a pale rim under a heavy brow.
    c.shape(ball(0.036, 0.034, 0.018, '#c9a27a'), 'hide', s * 0.1, 1.04, WALL + 0.365, [-0.5, s * 0.75, 0]);
    c.shape(ball(0.03, 0.029, 0.024, '#17121a'), 'hide', s * 0.104, 1.04, WALL + 0.372, [-0.5, s * 0.75, 0]);
    c.shape(ball(0.008, 0.008, 0.008, '#ffffff'), 'hide', s * 0.108, 1.056, WALL + 0.396);
    // The ear: a hollow leaf that stands out to the side, pale inside.
    c.shape(ear(s), 'hide', s * 0.1, 1.12, WALL + 0.2);
    // The antler: a burr on the crown, one thick beam that sweeps out and closes at the top, tines that bend up from it.
    const bone = { shade: (_: number, j: number) => Math.min(1.08, 0.74 + j * 0.06) };
    lathe(c, [[0.035, -0.02], [0.062, 0], [0.058, 0.025], [0.035, 0.035]], 7, 'boneShade', s * 0.058, 1.18, WALL + 0.19, { rot: [0.1, 0, -s * 0.5] });
    vine(c, [[s * 0.055, 1.17, WALL + 0.19], [s * 0.17, 1.24, WALL + 0.17], [s * 0.34, 1.29, WALL + 0.19], [s * 0.45, 1.41, WALL + 0.23], [s * 0.43, 1.57, WALL + 0.27], [s * 0.34, 1.68, WALL + 0.29]], (t) => 0.05 - t * t * 0.03, 11, 7, 'bone', bone);
    const tine = (r: number, ...pts: [number, number, number][]): void => vine(c, pts.map(([x, y, z]) => [s * x, y, WALL + z] as const), (t) => r * (1 - t * 0.6), 5, 6, 'bone', { shade: (_, j) => 0.72 + j * 0.07 });
    tine(0.036, [0.12, 1.21, 0.18], [0.13, 1.28, 0.28], [0.1, 1.39, 0.33]);
    tine(0.036, [0.27, 1.27, 0.18], [0.24, 1.38, 0.24], [0.26, 1.52, 0.25]);
    tine(0.032, [0.45, 1.41, 0.23], [0.55, 1.46, 0.25], [0.58, 1.58, 0.25]);
  }
  c.finish(g);
}

function coloured(geo: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const c = new THREE.Color(colour);
  geo.deleteAttribute('uv'); // no part of a craft piece has one
  geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geo.attributes.position!.count }, () => [c.r, c.g, c.b]).flat(), 3));
  return geo;
}
const ball = (x: number, y: number, z: number, colour: string): THREE.BufferGeometry => coloured(new THREE.SphereGeometry(1, 7, 5).scale(x, y, z).toNonIndexed(), colour);

/** One ear, its root at 0: two bent halves round a pale hollow, closed behind. */
function ear(s: number): THREE.BufferGeometry {
  type P = [number, number, number];
  const [root, tip, low, high, mid]: [P, P, P, P, P] = [[0, 0, 0], [s * 0.24, 0.05, 0.03], [s * 0.11, -0.055, 0.035], [s * 0.13, 0.085, 0.035], [s * 0.11, 0.015, -0.03]];
  const pos: number[] = [];
  const col: number[] = [];
  const [inside, out] = [new THREE.Color('#c99a7c'), new THREE.Color(COAT)];
  for (const [a, b, d] of [[root, low, mid], [low, tip, mid], [tip, high, mid], [high, root, mid]] as const) for (const back of [false, true]) {
    const flip = (s > 0) === back;
    for (const p of flip ? [a, d, b] : [a, b, d]) { pos.push(p[0], p[1], p[2] - (back ? 0.012 : 0)); (back ? out : inside).toArray(col, col.length); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
