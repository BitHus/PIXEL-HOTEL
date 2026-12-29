// The mine's rock shapes (25 DEC, owner's look round: the flat plane round the cave with loose stripes read as a fault). Boulders for the
// rock mass, stacked rounded stones for the cave wall and the small things that lie on the rock. All shading is baked into vertex colours as
// plain brightness, so one geometry serves every depth band (the material's colour is the band's stone). Draws only.
import * as THREE from 'three';
import { cellHash, type RockPropKind } from './mineLayout.ts';
import { dripstone, prism, rubble } from './caveShapes3d.ts';

/** One ring of a stone: height and half width (unit cell). */
type Ring = [y: number, half: number];

/** Outline of a ring: eight points, round for a boulder, a chamfered square for a wall stone (flat faces for timber and ore). */
const ROUND = Array.from({ length: 7 }, (_, i) => [Math.cos((i / 7) * Math.PI * 2 + 0.3), Math.sin((i / 7) * Math.PI * 2 + 0.3)] as const);
const SQUARE = [[1, -0.66], [1, 0.66], [0.66, 1], [-0.66, 1], [-1, 0.66], [-1, -0.66], [-0.66, -1], [0.66, -1]] as const;

/** Adds one closed stone (rings from the foot up, then a top that bulges a little) to the arrays. `shade` = brightness per ring. */
function stone(pos: number[], col: number[], outline: readonly (readonly [number, number])[], rings: Ring[], shade: number[], top: number, salt: number, rough: number, capped = true): void {
  const pts = rings.map(([y, half], k) =>
    outline.map(([x, z], i) => {
      const j = 1 + (cellHash(salt * 31 + k * 8 + i, 91) - 0.5) * rough;
      return [x * half * j, k === 0 ? y : y + (cellHash(salt * 31 + k * 8 + i, 92) - 0.5) * rough * 0.18, z * half * j] as const;
    }),
  );
  const tri = (a: readonly number[], b: readonly number[], c: readonly number[], sa: number, sb: number, sc: number): void => {
    pos.push(...a, ...b, ...c);
    for (const s of [sa, sb, sc]) col.push(s, s, s);
  };
  for (let k = 0; k + 1 < pts.length; k++) {
    for (let i = 0; i < outline.length; i++) {
      const n = (i + 1) % outline.length;
      tri(pts[k]![i]!, pts[k + 1]![n]!, pts[k]![n]!, shade[k]!, shade[k + 1]!, shade[k]!);
      tri(pts[k]![i]!, pts[k + 1]![i]!, pts[k + 1]![n]!, shade[k]!, shade[k + 1]!, shade[k + 1]!);
    }
  }
  const last = pts[pts.length - 1]!;
  const mid = [0, rings[rings.length - 1]![0] + 0.04, 0];
  if (capped) for (let i = 0; i < outline.length; i++) tri(last[i]!, mid, last[(i + 1) % outline.length]!, top, top, top);
}

function build(pos: number[], col: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** A round boulder: 1 wide, 1 tall, base at y 0; dark at its foot, light on top. 35 triangles. */
export function boulderGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  stone(pos, col, ROUND, [[0, 0.45], [0.6, 0.52], [0.98, 0.27]], [0.4, 0.82, 1.18], 1.16, 5, 0.24);
  return build(pos, col);
}

/** A piece of cave wall: two rounded stones, one on the other, on a cell. Base at y 0, top at y 1. 72 triangles. */
export function wallStoneGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  stone(pos, col, SQUARE, [[0, 0.49], [0.3, 0.53], [0.56, 0.44]], [0.55, 0.92, 1.14], 1.14, 11, 0.09, false); // its top lies under the second stone
  stone(pos, col, SQUARE, [[0.5, 0.45], [0.8, 0.52], [0.97, 0.4]], [0.62, 1.0, 1.26], 1.2, 17, 0.14);
  return build(pos, col);
}

type Part = [geo: THREE.BufferGeometry, colour: string, glow: number];

/** A box turned about z (then moved): a beam, a plank, a rail. */
const beam = (w: number, h: number, d: number, x: number, y: number, z: number, lean = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).rotateZ(lean).translate(x, y, z);

/** A thing on top of a boulder (base at y 0, heights in ROCK_PROP_H), vertex colours with aGlow (what shines by itself). */
export function rockPropGeometry(kind: RockPropKind, stoneHex: string, accent: string, wood: string): THREE.BufferGeometry {
  const parts: Part[] = [];
  const lit = `#${new THREE.Color(wood).multiplyScalar(1.45).getHexString()}`;
  if (kind === 'spire') {
    // 29 DEC: a grown cluster of dripstones in a breath of the band's stone; round normals, so mineMap3d.ts draws it with the wet material.
    const g = dripstone('spire').clone();
    const own = g.attributes.color!;
    const host = new THREE.Color(stoneHex).lerp(new THREE.Color('#ffffff'), 0.62);
    for (let i = 0; i < own.count; i++) own.setXYZ(i, own.getX(i) * host.r, own.getY(i) * host.g, own.getZ(i) * host.b);
    g.setAttribute('aGlow', new THREE.Float32BufferAttribute(new Float32Array(own.count), 1));
    return g;
  } else if (kind === 'beams') {
    // An old shoring frame, half fallen: two posts, the cap slid down on one side, a plank against it.
    parts.push([beam(0.17, 1.35, 0.17, -0.45, 0.62, 0, 0.06), wood, 0]);
    parts.push([beam(0.17, 1.0, 0.17, 0.46, 0.45, 0, -0.2), wood, 0]);
    parts.push([beam(1.35, 0.17, 0.2, 0.02, 1.15, 0, -0.24), lit, 0]);
    parts.push([beam(0.12, 0.95, 0.09, 0.05, 0.38, 0.22, 0.85), lit, 0]);
  } else if (kind === 'cart') {
    // A tipped cart on the end of its old rails.
    const tip = 0.38;
    const turn = (p: THREE.BufferGeometry): THREE.BufferGeometry => p.rotateZ(tip).translate(0.08, 0.14, 0);
    parts.push([turn(beam(0.74, 0.36, 0.52, 0, 0.28, 0)), lit, 0]);
    parts.push([turn(beam(0.8, 0.07, 0.58, 0, 0.47, 0)), '#5a6988', 0]);
    parts.push([turn(beam(0.62, 0.02, 0.4, 0, 0.51, 0)), '#3e2731', 0]);
    for (const [x, z] of [[-0.24, 0.29], [0.24, 0.29], [-0.24, -0.29], [0.24, -0.29]] as const) parts.push([turn(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 6).rotateX(Math.PI / 2).translate(x, 0.1, z)), '#8b9bb4', 0]);
    for (const z of [-0.24, 0.24]) parts.push([beam(1.5, 0.055, 0.055, -0.25, 0.08, z, 0.08), '#8b9bb4', 0]);
    for (const x of [-0.85, -0.45, -0.05]) parts.push([beam(0.13, 0.06, 0.72, x, 0.02, 0, 0.08), wood, 0]);
  } else if (kind === 'crystal') {
    parts.push([rubble([[0, -0.02, 0.25], [0.2, 0.08, 0.17], [-0.19, 0.06, 0.17]], new THREE.Color(stoneHex), 4), '', 0]);
    // Six-sided crystals out of one foot: the accent, deep where they leave the stone and pale at the point.
    const a = new THREE.Color(accent);
    const [deep, mid, tip] = [a.clone().lerp(new THREE.Color('#181425'), 0.55), a.clone().lerp(new THREE.Color('#8b9bb4'), 0.18), a.clone().lerp(new THREE.Color('#ffffff'), 0.68)].map((c) => `#${c.getHexString()}`) as [string, string, string];
    for (const [x, z, h, r, lean, way, seed] of [[0, 0, 0.95, 0.15, 0.1, 0.5, 1], [0.17, 0.08, 0.62, 0.11, 0.5, 0.5, 2], [-0.15, 0.1, 0.5, 0.1, 0.55, 2.5, 3], [0.03, -0.16, 0.38, 0.085, 0.6, 4.7, 4]] as const)
      parts.push([prism({ x, z, y: 0.06, h: h - 0.06, r, lean, way, deep, mid, tip, seed }), '', 0.3]);
  } else {
    parts.push([new THREE.ConeGeometry(0.3, 0.24, 5, 1, true).translate(0, 0.1, 0), stoneHex, 0]);
    parts.push([beam(0.1, 0.72, 0.1, 0, 0.34, 0), wood, 0]);
    parts.push([new THREE.BoxGeometry(0.2, 0.2, 0.2).translate(0, 0.76, 0), '#feae34', 1.6]);
    parts.push([new THREE.ConeGeometry(0.19, 0.13, 4).rotateY(Math.PI / 4).translate(0, 0.92, 0), wood, 0]);
  }
  const pos: number[] = [];
  const col: number[] = [];
  const glow: number[] = [];
  for (const [g0, colour, shine] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.computeVertexNormals();
    const c = new THREE.Color(colour || '#ffffff');
    const p = g.attributes.position!;
    // The grown shapes (caveShapes3d.ts) bring their own shade.
    const own = colour ? undefined : g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      if (own) c.setRGB(own.getX(i), own.getY(i), own.getZ(i));
      const k = 0.85 + Math.max(0, g.attributes.normal!.getY(i)) * 0.35;
      col.push(c.r * k, c.g * k, c.b * k);
      glow.push(shine);
    }
  }
  const out = build(pos, col);
  out.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 1));
  return out;
}
