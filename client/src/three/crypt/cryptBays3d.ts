// MOBS + WORLD 22 DEC: what stands against the crypt's walls: a plinth and a cornice on every face, buttresses at a rhythm and per kind of
// room its own thing (skull niches, stained lancets, burial shelves, bookcases, arms, casks, a stone spout, roots, royal hangings, candle
// niches). Which face carries what: cryptRooms.wallBays. It sinks with its wall and is gone on a low one; only what is outside the picture is left out. One instanced draw call per kind of piece in view (and one more for the parts that glow). Local space of a piece:
// the wall face is z = 0, z out of the wall, y = 0 the floor, x -0.5 .. 0.5 along the wall; nothing comes further out than 0.24.
// 29 DEC: the pieces themselves are made models now (cryptWalls3d.ts); the shapes of BUILD stand in until that file is in. WITH adds to a made piece what glows or runs.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hex } from '../kit.ts';
import { skullGeo } from '../models/skull.ts';
import { lumpGeo, tubeGeo } from '../mobs/mobKit.ts';
import { fadeToFog, type FadeUniforms } from './cryptGround3d.ts';
import { hungDrop, SIDES } from './cryptLayout.ts';
import type { Bay, BayPiece, RoomKind } from './cryptRooms.ts';
import { cryptWallsIn, wallMaterial, wallPiece } from './cryptWalls3d.ts';

const BAY_CAP = 160;
const TOP = 1.6;

/** Collects painted parts: the lit ones and the glowing ones. */
class Pile {
  readonly lit: THREE.BufferGeometry[] = [];
  readonly glow: THREE.BufferGeometry[] = [];
  private put(g0: THREE.BufferGeometry, color: string, x: number, y: number, z: number, glow = false, rot?: readonly [number, number, number]): void {
    let g = g0;
    if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
    g.translate(x, y, z);
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    const n = g.attributes.position!.count;
    const nr = g.attributes.normal!;
    const a = new Float32Array(n * 3);
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const s = glow ? 1 : 0.86 + 0.2 * nr.getY(i);
      a[i * 3] = c.r * s;
      a[i * 3 + 1] = c.g * s;
      a[i * 3 + 2] = c.b * s;
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    (glow ? this.glow : this.lit).push(g);
  }
  box(w: number, h: number, d: number, color: string, x: number, y: number, z: number, o: { glow?: boolean; rot?: readonly [number, number, number] } = {}): void {
    // The back (against the wall) and the underside are never seen: 8 triangles a box.
    const g = new THREE.BoxGeometry(w, h, d);
    if (!o.rot) g.setIndex([...Array.from(g.index!.array.slice(0, 18)), ...Array.from(g.index!.array.slice(24, 30))]);
    this.put(g, color, x, y, z, o.glow, o.rot);
  }
  lump(w: number, h: number, d: number, color: string, x: number, y: number, z: number, o: { glow?: boolean; seg?: readonly [number, number]; n?: number } = {}): void {
    this.put(lumpGeo(w, h, d, o.n ?? 2.6, ...(o.seg ?? ([7, 4] as const))), color, x, y, z, o.glow);
  }
  tube(p: readonly (readonly [number, number, number])[], r: readonly number[], color: string, sides = 5): void {
    this.put(tubeGeo(p, r, sides), color, 0, 0, 0);
  }
  /** A flat outline in x, y pushed out from z by d. */
  slab(pts: readonly (readonly [number, number])[], d: number, color: string, z: number, glow = false): void {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    this.put(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), color, 0, 0, z, glow);
  }
  /** A round plate facing out of the wall. */
  disc(r: number, d: number, color: string, x: number, y: number, z: number): void {
    this.put(new THREE.CylinderGeometry(r, r, d, 10).rotateX(Math.PI / 2), color, x, y, z);
  }
  /** The shared skull (models/skull.ts); y = the middle of its brain case. */
  skull(x: number, y: number, z: number, s: number, tone?: PaletteName): void {
    this.lit.push(skullGeo('far', 0.1 * s, { bone: tone ? hex(tone) : '#cfc6b4', hollow: hex('outline'), tooth: hex('cream') }).translate(x, y - 0.105 * s, z));
  }
  /** Three candles of uneven height in a pool of wax. */
  candles(x: number, y: number, z: number): void {
    this.lump(0.3, 0.05, 0.16, hex('sand'), x, y + 0.01, z, { seg: [7, 3] });
    for (const [dx, h, r] of [[-0.09, 0.12, 0.032], [0.01, 0.2, 0.04], [0.1, 0.09, 0.03]] as const) {
      this.box(r * 2, h, r * 2, hex('cream'), x + dx, y + h / 2, z, { rot: [0, 0.6, 0] });
      this.lump(0.055, 0.11, 0.055, hex('orange'), x + dx, y + h + 0.05, z, { glow: true, seg: [5, 4] });
      this.lump(0.03, 0.06, 0.035, hex('butter'), x + dx, y + h + 0.04, z + 0.02, { glow: true, seg: [4, 3] });
    }
  }
}

const ROCK = '#7b7580';
const ROCK_LIT = '#96909a';
const ROCK_DARK = '#4e4956';
const HOLE = '#1d1a24';

/** An arched outline, x0..x1, from y0 up to the spring line y1 and a round (or pointed) head of height h. */
function arch(w: number, y0: number, y1: number, h: number, pointed = false): [number, number][] {
  const out: [number, number][] = [[-w / 2, y0], [w / 2, y0], [w / 2, y1]];
  const n = pointed ? 6 : 8;
  for (let i = 1; i < n; i++) {
    const a = (i / n) * Math.PI;
    const x = Math.cos(a) * (w / 2);
    out.push([x, y1 + (pointed ? (1 - Math.abs(x) / (w / 2)) ** 0.62 : Math.sin(a)) * h]);
  }
  out.push([-w / 2, y1]);
  return out;
}

const TRIM = (p: Pile): void => {
  p.box(1, 0.2, 0.07, ROCK, 0, 0.1, 0.035);
  p.box(1, 0.05, 0.1, ROCK_LIT, 0, 0.215, 0.05);
  p.box(1, 0.05, 0.07, ROCK, 0, TOP - 0.11, 0.035);
  p.box(1, 0.09, 0.13, ROCK_LIT, 0, TOP - 0.04, 0.065);
};

const BUILD: Readonly<Record<BayPiece, (p: Pile) => void>> = {
  buttress: (p) => {
    p.box(0.44, 0.3, 0.2, ROCK, 0, 0.15, 0.1);
    p.box(0.38, 0.07, 0.17, ROCK_LIT, 0, 0.335, 0.085);
    p.box(0.3, 0.95, 0.13, ROCK, 0, 0.84, 0.065);
    p.box(0.36, 0.07, 0.17, ROCK_LIT, 0, 1.33, 0.085);
    p.box(0.44, 0.2, 0.21, ROCK, 0, 1.46, 0.105);
  },
  candles: (p) => {
    p.slab(arch(0.52, 0.72, 1.06, 0.22), 0.05, ROCK_LIT, 0);
    p.slab(arch(0.4, 0.76, 1.05, 0.17), 0.01, '#3a2a26', 0.05);
    p.box(0.6, 0.08, 0.2, ROCK, 0, 0.72, 0.1);
    p.box(0.2, 0.1, 0.12, ROCK_DARK, 0, 0.63, 0.06);
    p.candles(0, 0.76, 0.12);
  },
  skulls: (p) => {
    p.slab(arch(0.86, 0.3, 1.02, 0.36), 0.05, ROCK, 0);
    p.slab(arch(0.7, 0.34, 1.0, 0.3), 0.01, HOLE, 0.05);
    for (const y of [0.36, 0.72]) p.box(0.8, 0.06, 0.18, ROCK_LIT, 0, y, 0.09);
    for (const [x, y, s] of [[-0.23, 0.49, 1.05], [0, 0.48, 1], [0.23, 0.49, 1.05], [-0.12, 0.62, 0.9], [-0.2, 0.85, 1.05], [0.05, 0.85, 1.1], [0.25, 0.84, 0.95]] as const) p.skull(x, y, 0.1, s, s > 1 ? 'cream' : 'sand');
    p.tube([[0.09, 0.61, 0.12], [0.3, 0.63, 0.13]], [0.026, 0.026], hex('cream'), 4);
    p.box(0.16, 0.2, 0.09, ROCK_LIT, 0, 1.36, 0.045);
  },
  lancet: (p) => {
    p.slab(arch(0.62, 0.42, 0.98, 0.52, true), 0.06, ROCK_LIT, 0);
    p.slab(arch(0.46, 0.5, 0.98, 0.42, true), 0.01, HOLE, 0.06);
    p.box(0.7, 0.08, 0.16, ROCK, 0, 0.42, 0.08);
    // The glass: leaded panes in three rows with a round sun above.
    const panes: readonly PaletteName[] = ['sky', 'rose', 'cyan', 'gold', 'crimson', 'sky'];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) p.box(0.17, 0.13, 0.014, hex(panes[(r * 2 + c * 3 + r) % 6]!), (c - 0.5) * 0.2, 0.6 + r * 0.155, 0.076, { glow: true });
    p.lump(0.27, 0.27, 0.03, hex('gold'), 0, 1.12, 0.076, { glow: true, seg: [8, 4], n: 2 });
    p.lump(0.13, 0.13, 0.05, hex('butter'), 0, 1.12, 0.08, { glow: true, seg: [6, 3], n: 2 });
  },
  burial: (p) => {
    p.box(0.94, 0.62, 0.05, ROCK_LIT, 0, 0.83, 0.025);
    p.box(0.8, 0.48, 0.012, HOLE, 0, 0.83, 0.054);
    p.box(0.98, 0.09, 0.24, ROCK, 0, 0.55, 0.12);
    // Somebody wrapped in linen, arms crossed, head on a stone.
    p.lump(0.56, 0.16, 0.18, hex('sand'), 0.1, 0.67, 0.13, { seg: [8, 5], n: 2.8 });
    for (const x of [-0.05, 0.08, 0.21]) p.box(0.03, 0.17, 0.19, hex('tan'), x, 0.67, 0.13);
    p.box(0.16, 0.06, 0.17, ROCK_DARK, -0.28, 0.61, 0.13);
    p.lump(0.18, 0.17, 0.17, hex('cream'), -0.27, 0.71, 0.13, { seg: [7, 5] });
    for (const e of [-0.035, 0.035]) p.box(0.04, 0.045, 0.02, hex('outline'), -0.27 + e, 0.72, 0.21);
    p.box(0.3, 0.14, 0.05, ROCK, 0, 1.24, 0.03);
    p.box(0.035, 0.1, 0.02, ROCK_DARK, 0, 1.24, 0.06);
    p.box(0.1, 0.03, 0.02, ROCK_DARK, 0, 1.255, 0.06);
  },
  books: (p) => {
    const wood = hex('walnut');
    for (const s of [-1, 1]) p.box(0.06, 1.4, 0.22, hex('oak'), s * 0.47, 0.7, 0.11);
    p.box(0.9, 1.36, 0.02, hex('outline'), 0, 0.68, 0.01);
    for (const y of [0.06, 0.4, 0.73, 1.06]) p.box(0.9, 0.05, 0.21, wood, 0, y, 0.105);
    p.box(1.0, 0.08, 0.24, hex('oak'), 0, 1.42, 0.12);
    const spines: readonly PaletteName[] = ['crimson', 'navy', 'forest', 'tan', 'plum', 'gold', 'pine', 'rust'];
    [0.085, 0.425, 0.755, 1.085].forEach((y, row) => {
      let x = -0.42;
      let i = row * 3;
      while (x < 0.4) {
        const w = 0.075 + ((i * 7) % 4) * 0.014;
        const h = 0.2 + ((i * 5) % 4) * 0.022;
        // A gap here and there, and one book that leans into it.
        if (i % 7 === 5) x += 0.09;
        else p.box(w - 0.008, h, 0.14, hex(spines[(i * 5 + row) % 8]!), x + w / 2, y + h / 2, 0.1, i % 7 === 4 ? { rot: [0, 0, -0.16] } : {});
        x += w;
        i++;
      }
    });
    p.skull(0.33, 0.55, 0.13, 0.95);
  },
  arms: (p) => {
    p.box(0.84, 0.07, 0.07, hex('oak'), 0, 0.5, 0.05);
    p.box(0.84, 0.07, 0.07, hex('oak'), 0, 1.3, 0.05);
    for (const s of [-1, 1]) {
      p.tube([[s * 0.36, 0.28, 0.1], [s * -0.26, 1.42, 0.1]], [0.022, 0.022], hex('walnut'), 4);
      p.box(0.09, 0.17, 0.03, hex('silver'), s * -0.29, 1.46, 0.1, { rot: [0, 0, s * 0.5] });
    }
    // A round shield over the crossed spears.
    p.disc(0.29, 0.06, hex('steel'), 0, 0.92, 0.13);
    p.disc(0.245, 0.07, hex('crimson'), 0, 0.92, 0.135);
    p.lump(0.16, 0.16, 0.1, hex('silver'), 0, 0.92, 0.18, { seg: [7, 4] });
  },
  casks: (p) => {
    p.box(0.98, 0.07, 0.22, hex('walnut'), 0, 0.09, 0.11);
    for (const [x, y] of [[-0.25, 0.35], [0.25, 0.35], [0, 0.78]] as const) {
      p.disc(0.235, 0.18, hex('oak'), x, y, 0.09);
      p.disc(0.24, 0.05, hex('dusk'), x, y, 0.15);
      p.disc(0.2, 0.012, hex('tan'), x, y, 0.182);
      for (const d of [-0.075, 0.075]) p.box(0.012, 0.34, 0.01, hex('walnut'), x + d, y, 0.19);
      p.box(0.06, 0.06, 0.05, hex('gold'), x, y - 0.1, 0.21);
    }
    p.box(0.94, 0.05, 0.2, hex('walnut'), 0, 1.2, 0.1);
    for (const [x, c] of [[-0.33, 'forest'], [-0.17, 'crimson'], [0.02, 'forest'], [0.2, 'navy'], [0.36, 'forest']] as const) {
      p.box(0.09, 0.16, 0.09, hex(c), x, 1.305, 0.1);
      p.box(0.04, 0.08, 0.04, hex(c), x, 1.42, 0.1);
    }
  },
  spout: (p) => {
    p.box(0.6, 0.6, 0.08, ROCK, 0, 0.98, 0.04);
    p.lump(0.42, 0.4, 0.26, ROCK_LIT, 0, 1.02, 0.08, { seg: [9, 6], n: 2.8 });
    for (const s of [-1, 1]) {
      p.box(0.11, 0.07, 0.05, HOLE, s * 0.095, 1.07, 0.19, { rot: [0, 0, s * 0.3] });
      p.box(0.17, 0.05, 0.08, ROCK, s * 0.1, 1.13, 0.19, { rot: [0, 0, s * 0.3] });
      p.tube([[s * 0.16, 1.16, 0.08], [s * 0.27, 1.3, 0.09]], [0.06, 0.01], ROCK, 5);
    }
    p.box(0.14, 0.1, 0.04, HOLE, 0, 0.92, 0.2);
    p.tube([[0, 0.93, 0.18], [0, 0.88, 0.22], [0, 0.45, 0.235], [0, 0.0, 0.235]], [0.045, 0.045, 0.05, 0.075], '#8fd3e0', 5);
    p.lump(0.3, 0.05, 0.12, '#c8eef2', 0, 0.01, 0.2, { seg: [7, 3] });
    p.lump(0.24, 0.08, 0.08, '#5d8050', -0.2, 1.29, 0.06, { seg: [6, 3] });
  },
  roots: (p) => {
    for (const [x, l, w, b] of [[-0.36, 0.95, 0.05, 0.08], [-0.12, 1.25, 0.065, -0.1], [0.14, 0.8, 0.045, 0.1], [0.35, 1.1, 0.055, -0.06]] as const) {
      p.tube([[x, TOP, 0.07], [x + b, TOP - l * 0.35, 0.1], [x - b * 0.7, TOP - l * 0.7, 0.07], [x + b * 0.4, TOP - l, 0.09]], [w * 1.3, w, w * 0.8, 0.012], hex('walnut'), 5);
    }
    for (const [x, y, s] of [[-0.3, 1.35, 1], [-0.02, 1.2, 1.2], [0.25, 1.38, 1.05], [-0.18, 0.75, 0.8], [0.32, 0.85, 0.9]] as const) {
      p.lump(0.26 * s, 0.16 * s, 0.13, '#4c6b45', x, y, 0.09, { seg: [6, 4] });
      p.lump(0.15 * s, 0.1 * s, 0.1, '#6f9458', x + 0.04, y + 0.03, 0.13, { seg: [5, 3] });
    }
  },
  drape: (p) => {
    p.tube([[-0.42, 1.44, 0.1], [0.42, 1.44, 0.1]], [0.03, 0.03], hex('gold'), 6);
    p.slab([[-0.34, 1.43], [-0.36, 0.42], [-0.18, 0.56], [0, 0.34], [0.18, 0.56], [0.36, 0.42], [0.34, 1.43]], 0.03, '#8f2f3c', 0.07);
    p.slab([[-0.12, 1.43], [-0.12, 0.5], [0, 0.38], [0.12, 0.5], [0.12, 1.43]], 0.012, '#611f2e', 0.1);
    // His crown.
    p.slab([[-0.17, 0.86], [0.17, 0.86], [0.21, 1.14], [0.1, 1.0], [0, 1.2], [-0.1, 1.0], [-0.21, 1.14]], 0.016, hex('gold'), 0.112);
    p.box(0.34, 0.05, 0.02, hex('butter'), 0, 0.88, 0.125);
    for (const s of [-1, 1]) p.lump(0.09, 0.09, 0.09, hex('gold'), s * 0.44, 1.44, 0.1, { seg: [6, 4] });
  },
};

/** What glows or runs on a made piece: candle flames (where its wicks are), coloured glass behind the bars, water. */
const flames = (p: Pile, wicks: readonly THREE.Vector3[]): void => {
  wicks.forEach((w, i) => {
    const s = i ? 1.1 : 1.4;
    p.lump(0.05 * s, 0.11 * s, 0.05 * s, hex('orange'), w.x, w.y + 0.03 * s, w.z, { glow: true, seg: [5, 4] });
    p.lump(0.028 * s, 0.06 * s, 0.03 * s, hex('butter'), w.x, w.y + 0.02 * s, w.z + 0.018 * s, { glow: true, seg: [4, 3] });
  });
};
const WITH: Partial<Record<BayPiece, (p: Pile, wicks: readonly THREE.Vector3[]) => void>> = {
  candles: flames,
  burial: flames,
  lancet: (p) => {
    // Old glass between the lead: warm in the middle, blue and plum beside it.
    const middle: readonly string[] = ['#b0702f', '#d3943f', '#eec06a', '#d3943f'];
    const beside: readonly string[] = ['#28527c', '#3a7096', '#574a80', '#28527c'];
    for (let r = 0; r < 4; r++) for (const c of [-1, 0, 1]) p.box(0.21, 0.18, 0.006, (c ? beside : middle)[r]!, c * 0.21, 0.52 + r * 0.18, 0.01, { glow: true });
  },
  spout: (p) => {
    p.tube([[0, 0.99, 0.2], [0, 0.95, 0.225], [0, 0.45, 0.225], [0, 0, 0.22]], [0.024, 0.028, 0.03, 0.045], '#8fd3e0', 5);
    p.lump(0.3, 0.05, 0.12, '#c8eef2', 0, 0.01, 0.18, { seg: [7, 3] });
  },
};

/** The trim's stone per kind of place. */
const TRIM_TINT: Readonly<Record<RoomKind, readonly [number, number, number]>> = {
  passage: [1, 1, 1], camp: [1, 0.98, 0.94], throne: [0.78, 0.72, 0.78], ossuary: [1.0, 0.86, 0.78], chapel: [1.28, 1.24, 1.22], tomb: [1.02, 1, 1.04], library: [0.92, 0.74, 0.64], guard: [0.92, 0.92, 0.98], flooded: [0.82, 1.0, 0.84], cellar: [1.06, 0.82, 0.72],
};
const TURN = [Math.PI, 0, -Math.PI / 2, Math.PI / 2] as const;

interface Kind {
  meshes: THREE.InstancedMesh[];
  /** How many of them take the light of their place (the rest glows). */
  lit: number;
  n: number;
}

export class CryptBays3d {
  private readonly kinds = new Map<BayPiece | 'trim', Kind>();
  private bays: Bay[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly tint = new THREE.Color();
  private readonly lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  private readonly glow = new THREE.MeshBasicMaterial({ vertexColors: true });

  /** The made pieces' material, once their file is in. */
  private made: THREE.MeshStandardMaterial | null = null;

  constructor(private readonly parent: THREE.Object3D, private readonly dim: FadeUniforms) {
    fadeToFog(this.lit, dim);
    fadeToFog(this.glow, dim);
  }

  /** A piece's meshes, built the first time a floor needs it. */
  private kind(name: BayPiece | 'trim'): Kind {
    let k = this.kinds.get(name);
    if (!k) {
      const p = new Pile();
      const own = name === 'trim' ? null : wallPiece(name);
      if (own) WITH[name as BayPiece]?.(p, own.wicks);
      else (name === 'trim' ? TRIM : BUILD[name])(p);
      const cap = name === 'trim' ? BAY_CAP * 2 : BAY_CAP;
      const meshes = [
        ...(own ? [new THREE.InstancedMesh(own.geo, (this.made ??= wallMaterial(this.dim)), cap)] : []),
        ...(p.lit.length ? [new THREE.InstancedMesh(mergeGeometries(p.lit)!, this.lit, cap)] : []),
        ...(p.glow.length ? [new THREE.InstancedMesh(mergeGeometries(p.glow)!, this.glow, cap)] : []),
      ];
      for (const mesh of meshes) {
        mesh.name = `crypt-bay-${name}`;
        mesh.count = 0;
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.parent.add(mesh);
      }
      this.kinds.set(name, (k = { meshes, lit: meshes.length - (p.glow.length ? 1 : 0), n: 0 }));
    }
    return k;
  }

  setFloor(bays: Bay[]): void {
    this.bays = bays;
    if (cryptWallsIn() && !this.made) for (const [name, k] of this.kinds) if (name !== 'trim') this.drop(name, k); // the plain shapes make room
    for (const k of this.kinds.values()) for (const mesh of k.meshes) mesh.count = 0;
  }

  /** After the cut-away: the faces that show now. `up` = how far up a wall cell stands (0 = low, or not drawn); `lit` = how far a floor cell has come out of the dark. */
  layout(seen: ReadonlySet<number>, cols: number, up: (cell: number) => number, shows: (x: number, z: number) => boolean, lit: (cell: number) => number, tint: readonly [number, number, number]): void {
    for (const k of this.kinds.values()) k.n = 0;
    for (const b of this.bays) {
      const [dc, dr] = SIDES[b.side]!;
      const at = (b.r + dr) * cols + b.c + dc;
      const h = up(b.r * cols + b.c);
      if (h <= 0 || !seen.has(at)) continue;
      const x = b.c + 0.5 + dc * 0.5;
      const z = b.r + 0.5 + dr * 0.5;
      if (!shows(x, z)) continue;
      this.q.setFromAxisAngle(this.up, TURN[b.side]!);
      this.m.compose(this.v.set(x, -hungDrop(h), z), this.q, this.one);
      const k = lit(at);
      const t = TRIM_TINT[b.kind].map((v) => v * k) as [number, number, number];
      const stoneTint = b.piece === 'buttress' || b.piece === 'candles' || b.piece === null;
      this.add('trim', t, tint);
      if (b.piece) this.add(b.piece, stoneTint ? t : [k, k, k], tint);
    }
    for (const k of this.kinds.values()) {
      for (const mesh of k.meshes) {
        mesh.count = k.n;
        mesh.visible = k.n > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private add(name: BayPiece | 'trim', t: readonly [number, number, number], mood: readonly [number, number, number]): void {
    const k = this.kind(name);
    if (k.n >= k.meshes[0]!.instanceMatrix.count) return;
    this.tint.setRGB(t[0] * mood[0], t[1] * mood[1], t[2] * mood[2]);
    for (let i = 0; i < k.lit; i++) k.meshes[i]!.setColorAt(k.n, this.tint);
    for (const mesh of k.meshes) mesh.setMatrixAt(k.n, this.m);
    k.n++;
  }

  private drop(name: BayPiece | 'trim', k: Kind): void {
    for (const mesh of k.meshes) {
      mesh.geometry.dispose();
      mesh.dispose();
      mesh.removeFromParent();
    }
    this.kinds.delete(name);
  }

  dispose(): void {
    for (const [name, k] of this.kinds) this.drop(name, k);
    this.made?.dispose();
    this.lit.dispose();
    this.glow.dispose();
  }
}
