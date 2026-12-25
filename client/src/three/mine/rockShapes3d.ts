// The mine's rock shapes (25 DEC, owner's look round: the flat plane round the cave with loose stripes read as a fault). Boulders for the
// rock mass, stacked rounded stones for the cave wall and the small things that lie on the rock. All shading is baked into vertex colours as
// plain brightness, so one geometry serves every depth band (the material's colour is the band's stone). Draws only.
import * as THREE from 'three';
import { cellHash } from './mineLayout.ts';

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

export type RockPropKind = 'spikes' | 'ore' | 'caps' | 'lamp';

type Part = [geo: THREE.BufferGeometry, colour: string, glow: number];

/** A small thing on top of a boulder (base at y 0, under 0.75 tall), vertex colours with aGlow (what shines by itself). */
export function rockPropGeometry(kind: RockPropKind, stoneHex: string, accent: string, wood: string): THREE.BufferGeometry {
  const parts: Part[] = [];
  if (kind === 'spikes') {
    for (const [x, z, r, h] of [[0, 0, 0.17, 0.62], [0.24, 0.1, 0.11, 0.36], [-0.2, 0.14, 0.09, 0.28]] as const) {
      parts.push([new THREE.ConeGeometry(r, h, 6).translate(x, h / 2, z), stoneHex, 0]);
    }
  } else if (kind === 'ore') {
    for (const [x, z, r, lean] of [[0, 0, 0.15, 0.1], [0.19, 0.07, 0.1, -0.5], [-0.17, 0.1, 0.11, 0.5]] as const) {
      parts.push([new THREE.OctahedronGeometry(r).scale(0.8, 1.7, 0.8).translate(0, r, 0).rotateZ(lean).translate(x, 0, z), accent, 0.5]);
    }
  } else if (kind === 'caps') {
    for (const [x, z, r, h] of [[0, 0, 0.19, 0.24], [0.26, 0.12, 0.11, 0.15], [-0.22, 0.14, 0.13, 0.13]] as const) {
      parts.push([new THREE.CylinderGeometry(r * 0.32, r * 0.42, h, 6).translate(x, h / 2, z), '#ead4aa', 0.1]);
      parts.push([new THREE.SphereGeometry(r, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1).translate(x, h, z), accent, 0.35]);
    }
  } else {
    parts.push([new THREE.BoxGeometry(0.09, 0.44, 0.09).translate(0, 0.22, 0), wood, 0]);
    parts.push([new THREE.BoxGeometry(0.2, 0.2, 0.2).translate(0, 0.53, 0), '#feae34', 1.6]);
    parts.push([new THREE.ConeGeometry(0.19, 0.12, 4).rotateY(Math.PI / 4).translate(0, 0.69, 0), wood, 0]);
  }
  const pos: number[] = [];
  const col: number[] = [];
  const glow: number[] = [];
  for (const [g0, colour, shine] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.computeVertexNormals();
    const c = new THREE.Color(colour);
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      const k = 0.85 + Math.max(0, g.attributes.normal!.getY(i)) * 0.35;
      col.push(c.r * k, c.g * k, c.b * k);
      glow.push(shine);
    }
  }
  const out = build(pos, col);
  out.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 1));
  return out;
}
