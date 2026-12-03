// GEM R2/R3 (owner 3 Dec, docs/ART-ONE-WORLD-LOOK.md D8): the currency gem icon is a smooth RENDER of a 3D gem, not pixel art.
// A chunky brilliant: octagonal table (55% of the width), 8 crown facets, a girdle band, a short pavilion to a small flat culet,
// flat-shaded facets, matte (roughness 0.4, no emissive, no glow). Facet colours come from one Endesga ramp (dark, mid, light; the
// currency gem navy / sky / cyan): table mid, the crown facets that face the top-left key light light (<= 20% of the picture), shadow
// facets and the pavilion dark; ONE small white glint chip on the table (<= 3%). R3 adds a SMALL kite (GEM_ICON_SMALL) for 18-24 px and
// a ramp option (the pink gem material). Baked to PNG by the dev page three-gem.html (gemIconBake.ts, e2e/tools/gem-bake.mjs).
import * as THREE from 'three';
import { PALETTE, PALETTE_NAMES, type PaletteName } from '@pixel-hotel/shared';

const hexOf = (n: PaletteName): string => PALETTE[PALETTE_NAMES.indexOf(n)]!;

export interface GemShape {
  table: number;
  crownY: number;
  girdleTop: number;
  girdleBottom: number;
  culetY: number;
  /** 0 = a pointed tip (no culet facets). */
  culetR: number;
  sides: number;
  /** Crown facets that face the key most (light step) and least (shade); pavilion facets toward the key side (mid step). */
  lit: number;
  shade: number;
  pavLit: number;
  /** Shade crown facets take the dark step (hard split) instead of mid. */
  hardShade: boolean;
}

/** Crown, girdle and pavilion heights of the unit gem (girdle radius 1); screen width : height comes out near 1 : 0.9. */
export const GEM_ICON_SHAPE: GemShape = {
  table: 0.55, crownY: 0.5, girdleTop: 0.08, girdleBottom: -0.08, culetY: -1.12, culetR: 0.15, sides: 8, lit: 2, shade: 3, pavLit: 5, hardShade: false,
};

/**
 * GEM R3 SMALL (critic: at 18-24 px the brilliant reads as a cyan lens): a 6-sided kite with a pointed tip, a taller pavilion and fewer,
 * bigger facets in a hard light / mid / dark split, so the diamond outline survives at price-tag and chip size (ui/icons/gem-small*.png).
 */
export const GEM_ICON_SMALL: GemShape = {
  table: 0.48, crownY: 0.42, girdleTop: 0.06, girdleBottom: -0.06, culetY: -1.45, culetR: 0, sides: 6, lit: 2, shade: 2, pavLit: 4, hardShade: true, // pavLit 4 of 6: the tip stays lighter than NIGHT / INK (critic r3)
};

/** Endesga steps dark, mid, light. */
export type GemRamp = readonly [PaletteName, PaletteName, PaletteName];
export const GEM_BLUE: GemRamp = ['navy', 'sky', 'cyan'];
/** The pink gem MATERIAL (sprites/icons/gem.png; same ramp as the 25 gem). */
export const GEM_PINK: GemRamp = ['plum', 'orchid', 'rose'];

type Face = 'table' | 'crownLit' | 'crown' | 'crownShade' | 'girdle' | 'pavilion' | 'pavilionLit';

/** Facet -> ramp step (0 dark, 1 mid, 2 light). */
function stepOf(face: Face, hardShade: boolean): 0 | 1 | 2 {
  if (face === 'crownLit') return 2;
  // the big gem keeps its shade crown facets mid (critic r2: the dark girdle edge then runs across the whole gem)
  if (face === 'crownShade') return hardShade ? 0 : 1;
  if (face === 'girdle' || face === 'pavilion') return 0;
  return 1; // table, crown, pavilionLit
}

export interface GemIconOpts {
  shape?: GemShape;
  ramp?: GemRamp;
}

/**
 * The gem geometry (non-indexed, flat normals, vertex colours), turned by `turn` radians about Y. `key` = the direction TO the key light
 * in the same space (used only to pick which crown facets are lit and which are in shade).
 */
export function gemIconGeometry(turn: number, key: THREE.Vector3, opts: GemIconOpts = {}): THREE.BufferGeometry {
  const S = opts.shape ?? GEM_ICON_SHAPE;
  const ramp = opts.ramp ?? GEM_BLUE;
  const N = S.sides;
  const ring = (r: number, y: number): THREE.Vector3[] =>
    Array.from({ length: N }, (_, i) => {
      const a = (i / N) * Math.PI * 2 + turn;
      return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    });
  const table = ring(S.table, S.crownY);
  const gTop = ring(1, S.girdleTop);
  const gBot = ring(1, S.girdleBottom);
  const culet = ring(S.culetR, S.culetY);
  const up = new THREE.Vector3(0, S.crownY, 0);
  const down = new THREE.Vector3(0, S.culetY, 0);
  const faces: { pts: THREE.Vector3[]; kind: 'table' | 'crown' | 'girdle' | 'pavilion' | 'culet' }[] = [];
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    faces.push({ pts: [up, table[i]!, table[j]!], kind: 'table' });
    faces.push({ pts: [table[i]!, gTop[i]!, gTop[j]!, table[j]!], kind: 'crown' });
    faces.push({ pts: [gTop[i]!, gBot[i]!, gBot[j]!, gTop[j]!], kind: 'girdle' });
    if (S.culetR > 0) {
      faces.push({ pts: [gBot[i]!, culet[i]!, culet[j]!, gBot[j]!], kind: 'pavilion' });
      faces.push({ pts: [culet[i]!, down, culet[j]!], kind: 'culet' });
    } else faces.push({ pts: [gBot[i]!, down, gBot[j]!], kind: 'pavilion' });
  }
  const k = key.clone().normalize();
  // rank the crown facets by how much they face the key light: the best `lit` are light, the worst `shade` in shade, the rest mid
  const crownScore = faces.filter((f) => f.kind === 'crown').map((f) => normalOf(f.pts).dot(k)).sort((a, b) => b - a);
  const litCut = crownScore[S.lit - 1]!;
  const shadeCut = crownScore[N - S.shade]!;
  // the pavilion faces down, so it is ranked by the key's SIDE direction only: the `pavLit` facing that side most are mid, the rest dark
  const kh = new THREE.Vector3(k.x, 0, k.z).normalize();
  const pavScore = faces.filter((f) => f.kind === 'pavilion').map((f) => normalOf(f.pts).dot(kh)).sort((a, b) => b - a);
  const pavCut = pavScore[S.pavLit - 1]!; // the underside stays lighter than the NIGHT / INK pills (critic r2)
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  for (const f of faces) {
    const n = normalOf(f.pts);
    const d = n.dot(k);
    let face: Face;
    if (f.kind === 'table') face = 'table';
    else if (f.kind === 'crown') face = d >= litCut - 1e-6 ? 'crownLit' : d <= shadeCut + 1e-6 ? 'crownShade' : 'crown';
    else if (f.kind === 'girdle') face = 'girdle';
    else if (f.kind === 'culet') face = 'pavilion';
    else face = n.dot(kh) >= pavCut - 1e-6 ? 'pavilionLit' : 'pavilion';
    c.set(hexOf(ramp[stepOf(face, S.hardShade)]));
    let pts = f.pts;
    // outward winding (three.js front face = counter-clockwise seen from outside)
    const mid = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    const raw = new THREE.Vector3().subVectors(pts[1]!, pts[0]!).cross(new THREE.Vector3().subVectors(pts[2]!, pts[0]!));
    if (raw.dot(mid) < 0) pts = [...pts].reverse(); // the winding as given points inward: flip it
    for (let t = 1; t < pts.length - 1; t++) {
      for (const v of [pts[0]!, pts[t]!, pts[t + 1]!]) {
        pos.push(v.x, v.y, v.z);
        col.push(c.r, c.g, c.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); // non-indexed = one normal per face: flat facets
  return g;
}

/** Outward unit normal of a planar face (the centre of the gem is the origin). */
function normalOf(pts: THREE.Vector3[]): THREE.Vector3 {
  const n = new THREE.Vector3().subVectors(pts[1]!, pts[0]!).cross(new THREE.Vector3().subVectors(pts[2]!, pts[0]!)).normalize();
  const mid = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
  return n.dot(mid) < 0 ? n.negate() : n;
}

/** The ONE white glint: a small flat chip lying on the table near its top-left edge (unlit, so it stays white). */
export function gemGlint(key: THREE.Vector3, S: GemShape = GEM_ICON_SHAPE): THREE.Mesh {
  // toward the key light, flattened onto the table
  const dir = new THREE.Vector3(key.x, 0, key.z).normalize();
  const side = new THREE.Vector3(-dir.z, 0, dir.x);
  const c = dir.clone().multiplyScalar(S.table * 0.5).setY(S.crownY + 0.004);
  // a short slanted chip; bigger on the small kite so it survives 18 px
  const a = S.hardShade ? 0.15 : 0.11, b = S.hardShade ? 0.07 : 0.045;
  const p = [
    c.clone().addScaledVector(side, -a).addScaledVector(dir, -b),
    c.clone().addScaledVector(side, a).addScaledVector(dir, -b),
    c.clone().addScaledVector(side, a * 0.7).addScaledVector(dir, b),
    c.clone().addScaledVector(side, -a * 0.7).addScaledVector(dir, b),
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([p[0], p[2], p[1], p[0], p[3], p[2]].flatMap((v) => [v!.x, v!.y, v!.z]), 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }));
}

/** One gem as a group (facets + glint), matte. */
export function gemIconModel(turn: number, key: THREE.Vector3, glint = true, opts: GemIconOpts = {}): THREE.Group {
  const grp = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, metalness: 0, specularIntensity: 0.2, flatShading: true });
  grp.add(new THREE.Mesh(gemIconGeometry(turn, key, opts), mat));
  if (glint) grp.add(gemGlint(key, opts.shape));
  return grp;
}
