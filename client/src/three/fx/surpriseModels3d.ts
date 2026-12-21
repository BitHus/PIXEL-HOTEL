// SURPRISE LADDER V0: the pouch, chest and geode in four tiers (vault 03 Ontwerp/Verrassingsladder.md 'Dragers'), code-built low poly with flat
// facets, Endesga 32 vertex colours only. The tier reads by SHAPE first (also in grey, also at 360 px):
//   bronze  = one band, plain and squat (flat plank lid / jute sack with a wooden toggle / rough stone with one copper seam);
//   silver  = two bands with rivets (domed lid / belted sack with a buckle / stone with two quartz seams and points);
//   gold    = corner plates, a SHIELD on the front and knobs or a crown on top (wide domed chest / velvet sack with tassels / gold shards);
//   diamond = cut FACETS, clear fake glass (fx/gems3d.ts gemGlassMaterial) over a bright core in a silver frame, rainbow chips; colourless,
//             never one of the five gem outlines. Its star is added by surpriseCarrier3d.ts.
// Every part is merged: at most three meshes (matte, metal, glass) for the body and three for the lid. Feet at y 0, front to +z.
// Budgets (spec, fx included): pouch 220 / 260 / 320 / 380, chest 320 / 380 / 460 / 560, geode 180 / 220 / 260 / 320 (surpriseOpen3d.test.ts).
import * as THREE from 'three';
import type { PaletteName, SurpriseCarrier, SurpriseTier } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { activeQuality } from '../core/qualityStage3d.ts';
import { gemGlassMaterial } from './gems3d.ts';

type P3 = readonly [number, number, number];
type Ring = readonly P3[];
type Layer = 'matte' | 'metal' | 'glass';
/** One colour, or a row of colours the facets take in turn. */
type Tone = PaletteName | readonly PaletteName[];

const CLEAR: Tone = ['white', 'silver', 'white', 'white', 'cyan', 'white', 'silver'];
const CORE: Tone = ['white', 'silver', 'silver', 'white', 'steel'];
const RAINBOW: readonly PaletteName[] = ['rose', 'butter', 'lime', 'cyan', 'orchid'];

// ---- rings: 8 points round Y (x = cos, z = sin), so a loft going UP faces outward ----
const round = (r: number, y: number, o: { turn?: number; n?: number; sz?: number; bump?: readonly number[]; dy?: readonly number[] } = {}): Ring => {
  const n = o.n ?? 8;
  return Array.from({ length: n }, (_, i) => {
    const a = ((i + (o.turn ?? 0)) / n) * Math.PI * 2;
    const k = r * (o.bump?.[i % o.bump.length] ?? 1);
    return [Math.cos(a) * k, y + (o.dy?.[i % o.dy.length] ?? 0), Math.sin(a) * k * (o.sz ?? 1)] as const;
  });
};
/** A rectangle with cut corners (8 points). */
const rect = (w: number, d: number, y: number, c = 0.05): Ring => {
  const x = w / 2, z = d / 2;
  return [[x, y, z - c], [x - c, y, z], [c - x, y, z], [-x, y, z - c], [-x, y, c - z], [c - x, y, -z], [x - c, y, -z], [x, y, c - z]];
};
/** The lid's side profile (front, over the top, back) at x. */
const arch = (x: number, d: number, h: number, grow = 0): Ring => {
  const z = d / 2 + grow, t = h + grow;
  return [[x, 0, z], [x, h * 0.42, z], [x, t * 0.82, z * 0.62], [x, t, z * 0.2], [x, t, -z * 0.2], [x, t * 0.82, -z * 0.62], [x, h * 0.42, -z], [x, 0, -z]];
};

/** The same ring, moved up and a little wider. */
const lift = (ring: Ring, dy: number, k: number): Ring => ring.map(([x, y, z]) => [x * k, y + dy, z * k] as const);

class Maker {
  private readonly out: Record<Layer, { pos: number[]; col: number[] }> = { matte: { pos: [], col: [] }, metal: { pos: [], col: [] }, glass: { pos: [], col: [] } };
  private turnOf = 0;

  poly(pts: Ring, tone: Tone, layer: Layer): void {
    const c = new THREE.Color(hex(typeof tone === 'string' ? tone : tone[this.turnOf++ % tone.length]!));
    const o = this.out[layer];
    for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0]!, pts[i]!, pts[i + 1]!]) {
      o.pos.push(...p);
      o.col.push(c.r, c.g, c.b);
    }
  }
  /** Quads from ring to ring; one tone per band. `top` / `bottom` close the ends. */
  loft(rings: readonly Ring[], tones: readonly Tone[], layer: Layer, top?: Tone, bottom?: Tone): void {
    for (let k = 0; k + 1 < rings.length; k++) {
      const a = rings[k]!, b = rings[k + 1]!;
      for (let i = 0; i < a.length; i++) {
        const j = (i + 1) % a.length;
        this.poly([a[i]!, b[i]!, b[j]!, a[j]!], tones[Math.min(k, tones.length - 1)]!, layer);
      }
    }
    if (top) this.poly([...rings[rings.length - 1]!].reverse(), top, layer);
    if (bottom) this.poly(rings[0]!, bottom, layer);
  }
  /** Cut-stone band: the upper ring stands half a step on. */
  zig(a: Ring, b: Ring, tone: Tone, layer: Layer): void {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      this.poly([a[i]!, b[i]!, a[j]!], tone, layer);
      this.poly([a[j]!, b[i]!, b[j]!], tone, layer);
    }
  }
  /** A plain block (10 triangles, no underside); y is its foot. */
  block(w: number, h: number, d: number, x: number, y: number, z: number, tone: Tone, layer: Layer): void {
    const ring = (yy: number): Ring => [[x + w / 2, yy, z + d / 2], [x - w / 2, yy, z + d / 2], [x - w / 2, yy, z - d / 2], [x + w / 2, yy, z - d / 2]];
    this.loft([ring(y), ring(y + h)], [tone], layer, tone);
  }
  /** A stud on the front (4 triangles). */
  stud(x: number, y: number, z: number, r: number, tone: Tone, layer: Layer = 'metal'): void {
    const c: P3 = [x, y, z + r * 0.8];
    const e: Ring = [[x, y + r, z], [x + r, y, z], [x, y - r, z], [x - r, y, z]];
    for (let i = 0; i < 4; i++) this.poly([e[(i + 1) % 4]!, e[i]!, c], tone, layer);
  }
  /** A plate on the front from an outline (clockwise from the top, seen from the front), bevelled to an inner face. */
  plate(outline: readonly (readonly [number, number])[], x: number, y: number, z: number, s: number, deep: number, tone: Tone, face: Tone): void {
    const at = (k: number, zz: number): Ring => outline.map(([px, py]) => [x + px * s * k, y + py * s * k, zz] as const);
    this.loft([at(1, z), at(1, z + deep * 0.6), at(0.68, z + deep)], [tone], 'metal', face);
  }
  /** A pointed crystal: a 4-sided shaft leaning by (lx, lz), 12 triangles; `sharp` = only the point (4). */
  shard(x: number, y: number, z: number, r: number, h: number, lx: number, lz: number, tone: Tone, layer: Layer, sharp = false): void {
    const ring = (rr: number, k: number): Ring => round(rr, 0, { n: 4 }).map(([px, , pz]) => [x + px + lx * k, y + h * k, z + pz + lz * k] as const);
    const tip: P3 = [x + lx, y + h, z + lz];
    const top = sharp ? ring(r, 0) : ring(r * 0.95, 0.62);
    if (!sharp) this.loft([ring(r, 0), top], [tone], layer);
    for (let i = 0; i < 4; i++) this.poly([top[i]!, tip, top[(i + 1) % 4]!], tone, layer);
  }
  /** A flat strip from a to b lying on the outside of a round body (2 triangles). */
  strip(a: P3, b: P3, w: number, tone: Tone, layer: Layer): void {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const mid = A.clone().add(B).multiplyScalar(0.5).setY(0).normalize();
    const side = B.clone().sub(A).normalize().cross(mid).multiplyScalar(w / 2);
    const p = (v: THREE.Vector3, s: number): P3 => [v.x + side.x * s, v.y + side.y * s, v.z + side.z * s];
    this.poly([p(A, -1), p(A, 1), p(B, 1), p(B, -1)], tone, layer);
  }
  /** The merged meshes, moved by dz. */
  into(parent: THREE.Object3D, dz = 0): void {
    for (const layer of ['matte', 'metal', 'glass'] as const) {
      const { pos, col } = this.out[layer];
      if (pos.length === 0) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.translate(0, 0, dz);
      g.computeVertexNormals();
      if (layer === 'glass') {
        const n = pos.length / 3;
        g.setAttribute('gemLight', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
        g.setAttribute('gemInst', new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 === 2 ? 1 : 0)), 4));
      }
      const mesh = new THREE.Mesh(g, materials()[layer]);
      mesh.name = layer;
      mesh.castShadow = layer !== 'glass';
      mesh.receiveShadow = layer === 'matte';
      if (layer === 'glass') mesh.renderOrder = 1;
      parent.add(mesh);
    }
  }
}

let mats: Record<Layer, THREE.Material> | null = null;
/** Three shared materials for all twelve models (never disposed with a model). */
function materials(): Record<Layer, THREE.Material> {
  if (!mats) {
    const glass = gemGlassMaterial();
    glass.userData.uniforms.uGemStill.value = 1; // no sweep band: it is cut for a small gem; the carrier has its own glint
    mats = {
      matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
      metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.2 }),
      glass,
    };
  }
  (mats.glass as ReturnType<typeof gemGlassMaterial>).userData.uniforms.uGemLow.value = activeQuality()?.tier === 'low' ? 1 : 0;
  return mats;
}

/** Clockwise from the top middle, seen from the front. */
const SHIELD = [[0, 0.8], [0.8, 1], [0.8, 0], [0, -1], [-0.8, 0], [-0.8, 1]] as const;
const LOZENGE = [[0, 1], [0.8, 0], [0, -1], [-0.8, 0]] as const;

export interface CarrierShape {
  /** Where the lid sits: its height and the z of its hinge. */
  top: number;
  hinge: number;
  /** The light slit under the lid (diamond): width and depth. */
  slit: readonly [number, number];
  /** Height of the highest point above the lid's foot (the star floats over it). */
  crown: number;
  /** Where the idle glint sits. */
  glint: P3;
}

// ---------- CHEST ----------
/** A hoop over the domed lid, `w` wide at x. */
function hoop(m: Maker, x: number, w: number, d: number, h: number, tone: Tone): void {
  const l = arch(x - w / 2, d, h, 0.022), r = arch(x + w / 2, d, h, 0.022);
  for (let i = 0; i + 1 < l.length; i++) m.poly([l[i]!, r[i]!, r[i + 1]!, l[i + 1]!], tone, 'metal');
  for (const [ring, flip] of [[l, false], [r, true]] as const) {
    const inner = arch(ring[0]![0], d, h, -0.02);
    for (let i = 0; i + 1 < ring.length; i++) {
      const q: Ring = [inner[i]!, ring[i]!, ring[i + 1]!, inner[i + 1]!];
      m.poly(flip ? [...q].reverse() : q, tone, 'metal');
    }
  }
}

function chest(t: SurpriseTier, body: Maker, lid: Maker): CarrierShape {
  const W = t === 'gold' ? 0.76 : t === 'diamond' ? 0.7 : 0.62;
  const D = 0.44;
  const H = 0.29;
  const f = D / 2;
  if (t === 'diamond') {
    // silver frame: foot, four posts, rim; between them clear panes over a bright core, two cut lozenges on the front
    body.loft([rect(W, D, 0), rect(W, D, 0.055), rect(W - 0.08, D - 0.08, 0.075)], ['steel', 'silver'], 'metal');
    for (const x of [-1, 1]) for (const z of [-1, 1]) body.block(0.08, H - 0.06, 0.08, x * (W / 2 - 0.045), 0.05, z * (f - 0.045), 'silver', 'metal');
    body.loft([rect(W, D, H - 0.05), rect(W, D, H), rect(W - 0.12, D - 0.12, H), rect(W - 0.16, D - 0.16, 0.14)], ['silver', 'white', 'steel'], 'metal', 'white');
    body.loft([rect(W - 0.2, D - 0.2, 0.06, 0.02), rect(W - 0.12, D - 0.12, H - 0.02, 0.02)], [CORE], 'metal');
    body.loft([rect(W - 0.05, D - 0.05, 0.06), rect(W - 0.05, D - 0.05, H - 0.04)], [CLEAR], 'glass');
    for (const x of [-0.17, 0.17]) body.plate(LOZENGE, x, 0.15, f - 0.03, 0.11, 0.06, ['white', 'silver', 'white', 'cyan'], 'white');
    // the lid: one big cut stone in a silver rim, rainbow chips on its crown edge
    lid.loft([rect(W, D, 0), rect(W, D, 0.05), rect(W - 0.09, D - 0.09, 0.06)], ['silver', 'white'], 'metal', undefined, 'steel');
    const g1 = rect(W - 0.05, D - 0.05, 0.05, 0.09), g2 = rect(W - 0.08, D - 0.07, 0.13, 0.1), g3 = rect(W - 0.34, D - 0.26, 0.25, 0.05);
    lid.loft([g1, g2, g3], [CLEAR], 'glass', 'white');
    lid.loft([rect(W - 0.16, D - 0.16, 0.05, 0.05), rect(W - 0.4, D - 0.32, 0.2, 0.03)], [CORE], 'metal', 'white');
    lid.loft([lift(g2, -0.008, 1.012), lift(g2, 0.01, 1.012)], [RAINBOW], 'metal');
    lid.plate(LOZENGE, 0, 0.03, f - 0.01, 0.085, 0.05, 'silver', 'white');
    return { top: H, hinge: -f, slit: [W - 0.08, D - 0.06], crown: 0.25, glint: [W * 0.3, H + 0.12, f + 0.06] };
  }
  const wood: PaletteName = t === 'bronze' ? 'oak' : t === 'silver' ? 'walnut' : 'crimson';
  const dark: PaletteName = t === 'bronze' ? 'walnut' : t === 'silver' ? 'outline' : 'plum';
  const trim: PaletteName = t === 'bronze' ? 'clay' : t === 'silver' ? 'silver' : 'gold';
  const lit: PaletteName = t === 'bronze' ? 'sand' : t === 'silver' ? 'white' : 'butter';
  const w = W - 0.04, d = D - 0.04;
  // foot rail, plank walls, lit rim, a dark well
  body.loft([rect(W, D, 0), rect(W, D, 0.06), rect(w, d, 0.075), rect(w, d, H), rect(w - 0.1, d - 0.1, H), rect(w - 0.14, d - 0.14, 0.12)], [dark, dark, wood, t === 'bronze' ? 'sand' : trim, 'outline'], 'matte', 'outline');
  for (const y of [0.14, 0.215]) for (const [s, len] of [[1, w - 0.1]] as const) body.poly([[-len / 2, y, d / 2 + 0.002], [len / 2, y, d / 2 + 0.002], [len / 2, y + 0.014, d / 2 + 0.002], [-len / 2, y + 0.014, d / 2 + 0.002]].map(([a, b, c]) => [a! * s, b!, c!] as const), dark, 'matte');
  for (const y of [0.14, 0.215]) {
    const z = d / 2 - 0.05, x = w / 2 + 0.002;
    body.poly([[x, y, z], [x, y, -z], [x, y + 0.014, -z], [x, y + 0.014, z]], dark, 'matte');
    body.poly([[-x, y, -z], [-x, y, z], [-x, y + 0.014, z], [-x, y + 0.014, -z]], dark, 'matte');
  }
  if (t === 'bronze') {
    // a flat plank lid and ONE band with a wooden peg
    lid.loft([rect(W, D, 0), rect(W, D, 0.075), rect(W - 0.09, D - 0.09, 0.115)], [wood, 'tan'], 'matte', 'tan', 'outline');
    for (const z of [-0.07, 0.07]) lid.poly([[-w / 2 + 0.05, 0.117, z + 0.008], [w / 2 - 0.05, 0.117, z + 0.008], [w / 2 - 0.05, 0.117, z - 0.008], [-w / 2 + 0.05, 0.117, z - 0.008]], dark, 'matte');
    body.block(0.13, H, 0.03, 0, 0, f, trim, 'metal');
    lid.block(0.13, 0.13, D + 0.03, 0, 0, 0, trim, 'metal');
    lid.block(0.07, 0.1, 0.05, 0, -0.05, f + 0.03, 'walnut', 'matte');
    return { top: H, hinge: -f, slit: [w, d], crown: 0.13, glint: [0.2, H, f] };
  }
  const h = t === 'silver' ? 0.19 : 0.22;
  const e = W / 2;
  lid.loft([arch(-e, D - 0.03, h - 0.015), arch(-e + 0.03, D, h), arch(e - 0.03, D, h), arch(e, D - 0.03, h - 0.015)], [dark, wood, dark], 'matte', dark, dark);
  if (t === 'silver') {
    // iron-bound: TWO bands with rivets and a lock
    for (const x of [-0.18, 0.18]) {
      body.block(0.085, H, 0.03, x, 0, f - 0.005, trim, 'metal');
      hoop(lid, x, 0.085, D, h, trim);
      for (const y of [0.1, 0.21]) body.stud(x, y, f + 0.01, 0.028, lit);
      lid.stud(x, h * 0.25, f + 0.022, 0.028, lit);
    }
    body.plate(LOZENGE, 0, 0.215, f - 0.03, 0.075, 0.04, 'steel', lit);
    return { top: H, hinge: -f, slit: [w, d], crown: h, glint: [0.2, H + 0.05, f + 0.05] };
  }
  // gold: plates on all corners, hoops with knobs at both ends of the lid, the SHIELD on the front
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) body.block(0.13, 0.11, 0.13, x * (e - 0.055), 0, z * (f - 0.055), trim, 'metal');
    body.block(0.13, 0.08, 0.13, x * (e - 0.055), H - 0.08, f - 0.055, trim, 'metal');
    hoop(lid, x * (e - 0.06), 0.11, D, h, trim);
    for (const [rr, y0, y1] of [[0.05, h, h + 0.05], [0.05, h + 0.05, h + 0.1]] as const) {
      const low = y0 === h;
      const a = round(low ? 0.025 : rr, y0, { n: 6 }), b = round(low ? rr : 0.018, y1, { n: 6 });
      lid.loft([a, b].map((r) => r.map(([px, y, pz]) => [px + x * (e - 0.06), y, pz] as const)), [low ? trim : lit], 'metal');
    }
  }
  body.plate(SHIELD, 0, 0.16, f - 0.01, 0.125, 0.05, trim, lit);
  body.stud(0, 0.175, f + 0.038, 0.035, 'crimson');
  lid.block(0.12, 0.07, 0.04, 0, 0, f + 0.01, trim, 'metal');
  return { top: H, hinge: -f, slit: [w, d], crown: h + 0.1, glint: [0.27, H + 0.08, f + 0.06] };
}

// ---------- POUCH ----------
const LUMP = [1.04, 0.97, 1.05, 0.98, 1.03, 0.96, 1.02, 0.98];
function pouch(t: SurpriseTier, body: Maker, lid: Maker): CarrierShape {
  const sz = 0.88;
  if (t === 'diamond') {
    // a clear cut flask: silver foot, a silver NET along its facets, a silver collar and a cut stopper
    const a = round(0.12, 0.05, { sz }), b = round(0.225, 0.15, { turn: 0.5, sz }), c = round(0.2, 0.27, { turn: 1, sz }), n = round(0.09, 0.35, { turn: 1.5, sz });
    body.loft([round(0.15, 0, { sz }), round(0.15, 0.035, { sz }), round(0.1, 0.06, { sz })], ['steel', 'silver'], 'metal');
    body.zig(a, b, CLEAR, 'glass');
    body.zig(b, c, CLEAR, 'glass');
    body.zig(c, n, CLEAR, 'glass');
    body.loft([round(0.08, 0.07, { sz }), round(0.15, 0.16, { sz }), round(0.06, 0.32, { sz })], [CORE], 'metal');
    const grow = ([x, y, z]: P3): P3 => [x * 1.02, y, z * 1.02];
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      body.strip(grow(b[i]!), grow(c[i]!), 0.02, 'silver', 'metal');
      body.strip(grow(c[i]!), grow(b[j]!), 0.02, 'silver', 'metal');
    }
    body.loft([lift(b, -0.008, 1.025), lift(b, 0.01, 1.025)], [RAINBOW], 'metal');
    body.loft([round(0.085, 0.33, { sz }), round(0.115, 0.36, { sz }), round(0.08, 0.385, { sz })], ['silver', 'white'], 'metal', 'slate');
    const s1 = round(0.05, 0, { n: 6 }), s2 = round(0.11, 0.09, { n: 6, turn: 0.5 }), s3 = round(0.055, 0.16, { n: 6, turn: 1 });
    lid.zig(s1, s2, CLEAR, 'metal');
    lid.zig(s2, s3, CLEAR, 'metal');
    lid.poly([...s3].reverse(), 'white', 'metal');
    return { top: 0.385, hinge: -0.1, slit: [0.17, 0.15], crown: 0.16, glint: [0.13, 0.3, 0.2] };
  }
  const cloth: PaletteName = t === 'bronze' ? 'sand' : t === 'silver' ? 'slate' : 'crimson';
  const fold: PaletteName = t === 'bronze' ? 'tan' : t === 'silver' ? 'dusk' : 'plum';
  const lip: PaletteName = t === 'bronze' ? 'cream' : t === 'silver' ? 'silver' : 'gold';
  const cord: PaletteName = t === 'bronze' ? 'walnut' : t === 'silver' ? 'silver' : 'gold';
  const wide = t === 'gold' ? 1.08 : 1;
  const r = (k: number, y: number, turn = 0): Ring => round(k * wide, y, { sz, bump: LUMP, turn });
  const folds: Tone = [cloth, cloth, fold]; // the cloth's soft folds, going round
  // the sack, its dark mouth
  body.loft([r(0.15, 0), r(0.215, 0.07), r(0.21, 0.17), r(0.15, 0.27), r(0.085, 0.32)], [t === 'gold' ? 'gold' : fold, cloth, folds, folds], 'matte', 'outline');
  // the neck and its open ruffle (gold: high peaks like a crown)
  const peak = t === 'gold' ? 0.055 : t === 'silver' ? 0.035 : 0.018;
  const high = t === 'bronze' ? 0.08 : t === 'silver' ? 0.11 : 0.12;
  const rim = round(0.135 * wide, high, { sz, dy: [peak, -peak] });
  lid.loft([round(0.08, 0, { sz }), rim, round(0.05, 0.03, { sz })], [folds, lip], 'matte', 'outline');
  lid.loft([round(0.078, 0.0, { sz }), round(0.108, 0.022, { sz }), round(0.078, 0.045, { sz })], [cord], t === 'bronze' ? 'matte' : 'metal');
  const front = 0.215 * wide * sz;
  if (t === 'bronze') {
    // one hemp cord, its two ends, a wooden toggle, a sewn patch
    body.block(0.11, 0.045, 0.045, 0, 0.27, front - 0.03, 'oak', 'matte');
    body.block(0.022, 0.1, 0.02, -0.03, 0.17, front - 0.01, cord, 'matte');
    body.block(0.022, 0.07, 0.02, 0.035, 0.2, front - 0.015, cord, 'matte');
    return { top: 0.32, hinge: -0.09, slit: [0.17, 0.15], crown: high, glint: [0.13, 0.25, 0.2] };
  }
  if (t === 'silver') {
    // the second band: a belt round the belly with a buckle and rivets
    body.loft([r(0.218, 0.095), r(0.236, 0.1), r(0.234, 0.155), r(0.212, 0.165)], ['silver', 'silver', 'white'], 'metal');
    body.plate(LOZENGE, 0, 0.135, front + 0.005, 0.075, 0.045, 'white', 'slate');
    for (const x of [-0.115, 0.115]) body.stud(x, 0.128, front - 0.005, 0.03, 'white');
    return { top: 0.32, hinge: -0.09, slit: [0.17, 0.15], crown: high + peak, glint: [0.14, 0.3, 0.2] };
  }
  // gold: a velvet sack with a gold foot, the SHIELD, two tassels on the cord, thread points round the belly
  const lowR = r(0.218, 0.075), upR = r(0.222, 0.16);
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    body.poly([lowR[i]!, [(upR[i]![0] + upR[j]![0]) * 0.51, 0.14, (upR[i]![2] + upR[j]![2]) * 0.51], lowR[j]!], 'gold', 'metal');
  }
  body.plate(SHIELD, 0, 0.165, front - 0.005, 0.095, 0.05, 'gold', 'butter');
  for (const s of [-1, 1]) {
    body.block(0.02, 0.09, 0.02, s * 0.13, 0.22, front - 0.06, 'gold', 'metal');
    const at = (rr: number, y: number): Ring => round(rr, y, { n: 5 }).map(([x, yy, z]) => [x + s * 0.145, yy, z + front - 0.04] as const);
    body.loft([at(0.042, 0.13), at(0.028, 0.21), at(0.012, 0.24)], ['butter', 'gold'], 'metal');
  }
  return { top: 0.32, hinge: -0.09, slit: [0.17, 0.15], crown: high + peak, glint: [0.16, 0.3, 0.22] };
}

// ---------- GEODE ----------
const ROCK = [1.06, 0.93, 1.03, 0.97, 1.08, 0.92, 1.0, 0.98];
function geode(t: SurpriseTier, body: Maker, lid: Maker): CarrierShape {
  const sz = 0.92;
  const top = 0.19;
  if (t === 'diamond') {
    // a big clear cut stone held by a silver claw foot; it parts at the girdle
    const lowR = round(0.2, 0.045, { sz }), mid = round(0.29, top - 0.02, { turn: 0.5, sz });
    body.loft([round(0.2, 0, { sz }), round(0.21, 0.05, { sz })], ['silver'], 'metal');
    body.zig(lowR, mid, CLEAR, 'glass');
    body.loft([round(0.18, 0.045, { turn: 0.5, sz }), round(0.235, top - 0.015, { turn: 0.5, sz })], [CORE], 'metal', 'silver');
    for (const [x, z, h, c] of [[-0.09, 0.05, 0.1, 'rose'], [0.08, 0.04, 0.12, 'cyan'], [0, -0.08, 0.14, 'white']] as const) body.shard(x, top - 0.015, z, 0.06, h, 0, 0, ['white', c], 'metal', true);
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) / 4) * Math.PI * 2;
      body.shard(Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22 * sz, 0.05, 0.22, Math.cos(a) * 0.085, Math.sin(a) * 0.085 * sz, 'silver', 'metal', true);
    }
    const g = round(0.29, 0.0, { turn: 0.5, sz }), c = round(0.2, 0.14, { turn: 1, sz }), tbl = round(0.11, 0.2, { turn: 1.5, sz });
    lid.zig(g, c, CLEAR, 'glass');
    lid.zig(c, tbl, CLEAR, 'glass');
    lid.poly([...tbl].reverse(), 'white', 'glass');
    lid.loft([round(0.23, 0.005, { turn: 0.5, sz }), round(0.1, 0.15, { turn: 0.5, sz })], [CORE], 'metal', 'white', 'silver');
    lid.loft([lift(g, 0, 1.02), lift(g, 0.02, 1.02)], [RAINBOW], 'metal');
    return { top, hinge: -0.26, slit: [0.44, 0.38], crown: 0.2, glint: [0.16, top + 0.1, 0.24] };
  }
  const stone: Tone = t === 'bronze' ? ['walnut', 'walnut', 'oak'] : t === 'silver' ? ['steel', 'slate', 'steel'] : ['slate', 'dusk', 'slate'];
  const base: PaletteName = t === 'bronze' ? 'outline' : t === 'silver' ? 'slate' : 'dusk';
  const cap: Tone = t === 'bronze' ? 'oak' : t === 'silver' ? 'silver' : 'steel';
  const seam: PaletteName = t === 'bronze' ? 'clay' : t === 'silver' ? 'white' : 'gold';
  const heart: PaletteName = t === 'bronze' ? 'rust' : t === 'silver' ? 'silver' : 'butter';
  const r = (k: number, y: number, dy?: readonly number[]): Ring => round(k, y, { sz, bump: ROCK, ...(dy ? { dy } : {}) });
  // the crust, the coloured seam between the halves, the hollow with its heart
  body.loft([r(0.17, 0), r(0.27, 0.085, [0.01, -0.015]), r(0.28, 0.16)], [base, stone], 'matte');
  body.loft([r(0.29, 0.155), r(0.285, top), r(0.2, top)], [seam], 'metal', heart);
  lid.loft([r(0.28, 0), r(0.25, 0.1, [0.02, -0.015]), r(0.13, 0.19, [0.01, -0.01])], [stone, stone], 'matte', cap, 'outline');
  const slit = [0.44, 0.38] as const;
  const point: Tone = t === 'bronze' ? 'clay' : t === 'silver' ? ['white', 'silver'] : ['gold', 'butter'];
  for (const [x, z, h] of [[-0.07, 0.04, 0.09], [0.08, 0.01, 0.12], [0, -0.09, 0.08]] as const) body.shard(x, top, z, 0.055, h, 0, 0, point, 'metal', true);
  if (t === 'bronze') {
    return { top, hinge: -0.26, slit, crown: 0.2, glint: [0.16, top, 0.24] };
  }
  if (t === 'silver') {
    // the second seam runs over the top; quartz points stand out of both
    const l1 = r(0.262, 0.085), l2 = r(0.258, 0.12);
    lid.loft([l1, l2], [seam], 'metal');
    for (const [x, z, h, lx, lz] of [[-0.1, 0.2, 0.1, -0.02, 0.05], [0, 0.215, 0.14, 0, 0.05], [0.1, 0.2, 0.08, 0.02, 0.05]] as const) lid.shard(x, 0.03, z, 0.05, h, lx, lz, ['white', 'silver'], 'metal', true);
    for (const [x, z, h] of [[0.04, 0.02, 0.15], [-0.07, 0, 0.1]] as const) lid.shard(x, 0.16, z, 0.05, h, x * 0.6, 0.02, ['white', 'silver'], 'metal', true);
    return { top, hinge: -0.26, slit, crown: 0.3, glint: [0.14, top + 0.08, 0.27] };
  }
  // gold: the SHIELD-cut facet on the front, gold flakes in the crust, a crown of three gold shards
  body.plate(SHIELD, 0, 0.115, 0.262, 0.1, 0.04, 'gold', 'butter');
  for (const [x, y, z] of [[-0.2, 0.08, 0.17], [0.2, 0.1, 0.17]] as const) lid.stud(x, y, z - 0.01, 0.045, 'gold');
  for (const [x, h, lx] of [[0, 0.17, 0], [-0.075, 0.12, -0.05], [0.075, 0.12, 0.05]] as const) lid.shard(x, 0.17, 0, 0.05, h, lx, 0, ['gold', 'butter'], 'metal', x !== 0);
  return { top, hinge: -0.26, slit, crown: 0.34, glint: [0.16, top + 0.08, 0.27] };
}

const MAKE: Record<SurpriseCarrier, (t: SurpriseTier, body: Maker, lid: Maker) => CarrierShape> = { chest, pouch, geode };

/** Builds one carrier into `body` and `lid` (the lid's origin is its hinge: put it at (0, top, hinge)). */
export function buildCarrier(carrier: SurpriseCarrier, tier: SurpriseTier, body: THREE.Object3D, lid: THREE.Object3D): CarrierShape {
  const b = new Maker(), l = new Maker();
  const shape = MAKE[carrier](tier, b, l);
  b.into(body);
  l.into(lid, -shape.hinge);
  return shape;
}

/** The ladder's star: a solid four-point star, 16 triangles, both sides (flat facets, white and silver). */
export function starModel(r: number): THREE.BufferGeometry {
  const rim = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    const k = i % 2 === 0 ? r : r * 0.36;
    return [Math.sin(a) * k, Math.cos(a) * k, 0] as const;
  });
  const pos: number[] = [];
  const col: number[] = [];
  const tone = [new THREE.Color(hex('white')), new THREE.Color(hex('silver'))];
  rim.forEach((p, i) => {
    const q = rim[(i + 1) % 8]!;
    for (const s of [1, -1]) {
      pos.push(...(s > 0 ? q : p), ...(s > 0 ? p : q), 0, 0, s * r * 0.3);
      const c = tone[(i + (s > 0 ? 0 : 1)) % 2]!;
      for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
export const starMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });

/** Icon bake (fx/objectCharms3d.ts): 'chest:gold' closed, 'chest:gold:open' for the sheet. No glint, no glow disc. */
export function carrierIconModel(id: string): THREE.Group | null {
  const [carrier, tier, state] = id.split(':') as [SurpriseCarrier, SurpriseTier, string?];
  if (!MAKE[carrier]) return null;
  const g = new THREE.Group();
  const lid = new THREE.Group();
  const s = buildCarrier(carrier, tier, g, lid);
  lid.position.set(0, s.top, s.hinge);
  if (state === 'open') lid.rotation.x = -1.9;
  g.add(lid);
  if (tier === 'diamond' && state !== 'open') {
    const star = new THREE.Mesh(starModel(0.13), starMaterial);
    star.position.y = s.top + s.crown + 0.13;
    star.rotation.y = Math.PI / 4 + 0.12;
    g.add(star);
  }
  g.rotation.y = 0.6; // the front reads, one side shows
  const out = new THREE.Group(); // the bake sets its own turn on the outer group
  out.add(g);
  return out;
}
