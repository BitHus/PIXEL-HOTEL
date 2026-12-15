// FISH ICONS R1 (owner 4 Dec: "the fish are still in a different style"): the 12 catch fish (+ the 10 WA4 place / weather / night fish) as BAKED charms in the icon family
// (fx/iconBake.ts, e2e/tools/icon-bake.mjs --set=fish), the same parts as the 3D catch show (game/catchShow3d.ts, SAME-MODEL RULE).
// Family rules (docs/RESEARCH-PIXELLAB-PLAYBOOK.md): one object, 3 tones of ONE ramp (d back + fins, m body, l belly) + ONE accent,
// light top-left, no outline, chunky rounded parts (nothing under 2 px at 32 px). Pose 'face': the fish lies in the picture plane,
// head to the LEFT, nose lifted (roll) so a long fish uses the square. Each species differs by SILHOUETTE first (deep carp, spiky
// perch, long pike snout, whiskered catfish, plated sturgeon, the eel's S, the barbel's crown), colour second.
import * as THREE from 'three';
import { C, co, cy, ext, line, sp, type Part, type Ramp, type Shape } from './charmGeo.ts';

type Dorsal = 'spiky' | 'round' | 'low' | 'back' | 'plates' | 'tiny';
type Tail = 'fork' | 'fan' | 'round' | 'shark';
interface Look {
  /** Body length / height (x / y scale of a 0.6 ball). */
  readonly len: number;
  readonly h: number;
  readonly dorsal: Dorsal;
  readonly tail: Tail;
  readonly snout?: 'pointed' | 'flat';
  /** Whisker pairs (catfish, loach, barbel). */
  readonly whiskers?: number;
  readonly marks?: 'stripes' | 'spots' | 'line' | 'band' | 'moss';
  readonly crown?: boolean;
  /** Whiskers in the light tone (a dark-bodied fish would hide dark ones). */
  readonly lightWhiskers?: boolean;
}

const BODY_Z = 0.42; // body thickness scale (x 0.6)
const R0 = 0.6;

/** z of the body surface at (x, y) (the front side), for marks that sit on the skin. */
function skinZ(o: Look, x: number, y: number): number {
  const a = R0 * o.len;
  const b = R0 * o.h;
  const q = 1 - (x / a) ** 2 - (y / b) ** 2;
  return q > 0 ? R0 * BODY_Z * Math.sqrt(q) : 0;
}

/** A band that hugs the body at x (a thin slice of a slightly bigger copy of the body). */
function bandAt(o: Look, x: number, w: number, c: string): Part {
  const f = Math.sqrt(Math.max(0.05, 1 - (x / (R0 * o.len)) ** 2));
  return { geo: sp(R0), c, p: [x, 0.02, 0], s: [w, o.h * f * 0.97, BODY_Z * f + 0.03] };
}

function fishParts(o: Look, k: Ramp): Part[] {
  const fin = k.a && (o.marks === undefined || o.marks === 'stripes') ? k.a : k.d;
  const a = R0 * o.len;
  const b = R0 * o.h;
  const out: Part[] = [];
  // body: mid tone; belly: light, low and forward; back: a dark ridge so the fish reads dark-backed, light-bellied
  out.push({ geo: sp(R0), c: k.m, s: [o.len, o.h, BODY_Z] });
  out.push({ geo: sp(R0), c: k.l, p: [-0.06 * o.len, -0.28 * b, 0.03], s: [o.len * 0.86, o.h * 0.6, BODY_Z * 0.9] });
  out.push({ geo: sp(R0), c: k.d, p: [0.04 * o.len, 0.42 * b, -0.02], s: [o.len * 0.8, o.h * 0.42, BODY_Z * 0.8] });
  // snout
  if (o.snout === 'pointed') out.push({ geo: co(0.2 * o.h + 0.06, 0.55, 16), c: k.m, p: [-a - 0.12, -0.02, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 0.55] });
  if (o.snout === 'flat') out.push({ geo: sp(R0), c: k.m, p: [-a * 0.72, -0.06, 0], s: [o.len * 0.42, o.h * 0.62, BODY_Z * 1.12] });
  // tail
  const tx = a - 0.12;
  const tail: Record<Tail, [number, number][]> = {
    fork: [[0, 0.08], [0.5, 0.5], [0.36, 0], [0.5, -0.5], [0, -0.08]],
    fan: [[0, 0.1], [0.42, 0.55], [0.6, 0.3], [0.6, -0.3], [0.42, -0.55], [0, -0.1]],
    round: [[0, 0.1], [0.3, 0.36], [0.5, 0.2], [0.5, -0.2], [0.3, -0.36], [0, -0.1]],
    shark: [[0, 0.1], [0.62, 0.62], [0.42, 0.02], [0.36, -0.3], [0, -0.08]],
  };
  out.push({ geo: ext(tail[o.tail], 0.1, 0.04), c: fin, p: [tx, 0, 0] });
  // dorsal fin
  const top = b * 0.86;
  if (o.dorsal === 'spiky') out.push({ geo: ext([[-0.42, 0], [-0.34, 0.34], [-0.2, 0.12], [-0.08, 0.38], [0.06, 0.12], [0.18, 0.32], [0.34, 0]], 0.08, 0.03), c: fin, p: [-0.05, top - 0.04, 0] });
  if (o.dorsal === 'round') out.push({ geo: ext([[-0.4, 0], [-0.22, 0.3], [0.16, 0.3], [0.42, 0]], 0.08, 0.04), c: fin, p: [0, top - 0.04, 0] });
  if (o.dorsal === 'low') out.push({ geo: ext([[-0.3, 0], [-0.1, 0.18], [0.3, 0.12], [0.4, 0]], 0.08, 0.04), c: fin, p: [0.05, top - 0.04, 0] });
  if (o.dorsal === 'tiny') out.push({ geo: ext([[-0.16, 0], [0.02, 0.26], [0.18, 0]], 0.08, 0.04), c: fin, p: [0, top - 0.04, 0] });
  if (o.dorsal === 'back') out.push({ geo: ext([[-0.18, 0], [0.04, 0.3], [0.26, 0]], 0.08, 0.04), c: fin, p: [a * 0.52, top * 0.6, 0] });
  if (o.dorsal === 'plates') {
    for (let i = 0; i < 5; i++) {
      const x = -a * 0.5 + (i * a) / 4;
      const y = b * Math.sqrt(Math.max(0, 1 - (x / a) ** 2));
      out.push({ geo: co(0.1, 0.2, 4), c: k.a ?? k.l, p: [x, y + 0.02, 0], s: [1, 1, 0.8] });
      out.push({ geo: sp(0.07), c: k.a ?? k.l, p: [x, -0.02, skinZ(o, x, -0.02)], s: [1.2, 0.9, 0.6] });
    }
  }
  // belly fin + the near pectoral fin (on the skin, angled back)
  out.push({ geo: ext([[-0.16, 0], [0.18, 0.04], [0.1, -0.22]], 0.06, 0.03), c: fin, p: [0.1 * a, -b * 0.88, 0] });
  const px = -a * 0.3;
  const py = -b * 0.25;
  if (fin === k.a) out.push({ geo: ext([[0, 0.06], [0.3, -0.04], [0.06, -0.16]], 0.05, 0.03), c: fin, p: [px, py, skinZ(o, px, py) + 0.02], r: [0, 0, -0.2] });
  // gill: a dark curved seam behind the head
  const gx = -a * 0.48;
  out.push({ geo: sp(R0), c: k.d, p: [gx, -0.02, 0], s: [0.05, o.h * 0.7 * Math.sqrt(1 - (gx / a) ** 2), BODY_Z * Math.sqrt(1 - (gx / a) ** 2) + 0.025] });
  // marks
  if (o.marks === 'stripes') for (const x of [-0.18, 0.06, 0.3].map((t) => t * o.len)) out.push(bandAt(o, x, 0.1, k.d));
  if (o.marks === 'spots' || o.marks === 'moss') {
    const pts: readonly [number, number][] = [[-0.1, 0.12], [0.12, 0.2], [0.3, 0.06], [0.02, -0.02], [0.22, -0.1]];
    for (const [fx, fy] of pts) {
      const x = fx * a * 1.6;
      const y = fy * b * 1.6;
      out.push({ geo: sp(o.marks === 'moss' ? 0.09 : 0.065), c: k.a ?? k.d, p: [x, y, skinZ(o, x, y)], s: [1.2, 1, 0.6] });
    }
  }
  if (o.marks === 'line' || o.marks === 'band') {
    const y = o.marks === 'line' ? 0.02 : 0.04;
    const z = skinZ(o, 0, y);
    out.push({ geo: sp(R0), c: o.marks === 'line' ? (k.a ?? k.d) : k.d, p: [0.05, y, 0], s: [o.len * 0.85, o.marks === 'line' ? 0.07 : 0.12, z / R0 + 0.03] });
  }
  // eye: a black bead with a white glint (upper-left: the key light)
  const ex = -a * 0.68 - (o.snout === 'flat' ? 0.04 : 0);
  const ey = b * 0.2;
  const ez = Math.max(skinZ(o, ex, ey), o.snout === 'flat' ? 0.14 : 0) + 0.01;
  out.push({ geo: sp(0.1), c: C.black, p: [ex, ey, ez], s: [1, 1, 0.6] });
  out.push({ geo: sp(0.04), c: C.white, p: [ex - 0.03, ey + 0.03, ez + 0.05] });
  // whiskers: thick (2 px) dark barbels drooping from the mouth
  for (let i = 0; i < (o.whiskers ?? 0); i++) {
    const mx = -a - (o.snout === 'flat' ? 0.02 : -0.04);
    const len = 0.42 - i * 0.12;
    out.push(...line(mx + 0.1 + i * 0.12, -0.1 - i * 0.04, mx + 0.22 + i * 0.12, -0.2 - len * 0.95, 0.05, o.lightWhiskers ? k.l : k.d, 0.24));
  }
  // the Old King's crown: a gold band with three points and a jewel (accent)
  if (o.crown) {
    const cx = -a * 0.42;
    const cy0 = b * 0.98;
    out.push({ geo: cy(0.22, 0.2, 0.14, 16), c: C.butter, p: [cx, cy0, 0], s: [1, 1, 0.7] });
    for (const dx of [-0.15, 0, 0.15]) out.push({ geo: co(0.08, 0.2, 4), c: C.butter, p: [cx + dx, cy0 + 0.16, 0], s: [1, 1, 0.7] });
    out.push({ geo: sp(0.06), c: k.a ?? C.red, p: [cx, cy0, 0.17] });
  }
  return out;
}

/** The eel: an S-curved tube (thick, then tapering), a fin ridge along the back, one moon mark (accent), a small round tail. */
function eelParts(k: Ramp): Part[] {
  const pts = [[-1.0, 0.32], [-0.62, 0.42], [-0.25, 0.12], [0.12, -0.24], [0.5, -0.3], [0.86, -0.06]].map(([x, y]) => new THREE.Vector3(x, y, 0));
  const curve = new THREE.CatmullRomCurve3(pts);
  const head = curve.getPoint(0);
  const out: Part[] = [];
  const seg = (u0: number, u1: number, r: number, c: string, dy = 0, dz = 0): void => {
    const sub = new THREE.CatmullRomCurve3(Array.from({ length: 7 }, (_, i) => curve.getPoint(u0 + ((u1 - u0) * i) / 6).add(new THREE.Vector3(0, dy, dz))));
    out.push({ geo: new THREE.TubeGeometry(sub, 24, r, 12, false), c });
    out.push({ geo: sp(r), c, p: [sub.getPoint(1).x, sub.getPoint(1).y, sub.getPoint(1).z] });
  };
  seg(0.0, 0.62, 0.27, k.m);
  seg(0.58, 1.0, 0.19, k.m);
  seg(0.04, 0.8, 0.14, k.l, -0.13, 0.13); // belly
  seg(0.12, 0.98, 0.09, k.d, 0.22, -0.05); // back fin ridge
  out.push({ geo: sp(0.32), c: k.m, p: [head.x - 0.02, head.y, 0], s: [1.25, 0.9, 0.85] });
  out.push({ geo: sp(0.12), c: k.l, p: [head.x - 0.1, head.y - 0.1, 0.1], s: [1.4, 0.7, 0.8] });
  const tail = curve.getPoint(1);
  out.push({ geo: ext([[0, 0.12], [0.3, 0.26], [0.36, 0], [0.3, -0.26], [0, -0.12]], 0.08, 0.04), c: k.d, p: [tail.x, tail.y, 0], r: [0, 0, 0.5] });
  // the moon mark (accent crescent) and the eye
  out.push({ geo: sp(0.11), c: k.a ?? k.l, p: [-0.3, 0.2, 0.22], s: [1, 1, 0.4] });
  out.push({ geo: sp(0.1), c: k.m, p: [-0.26, 0.24, 0.24], s: [0.9, 0.9, 0.4] });
  out.push({ geo: sp(0.1), c: C.black, p: [head.x - 0.14, head.y + 0.08, 0.22], s: [1, 1, 0.6] });
  out.push({ geo: sp(0.035), c: C.white, p: [head.x - 0.17, head.y + 0.11, 0.28] });
  return out;
}

/** id -> silhouette. */
const LOOKS: Readonly<Record<string, Look>> = {
  mudfin: { len: 1.15, h: 0.9, dorsal: 'round', tail: 'round', marks: 'spots' },
  reed_minnow: { len: 1.25, h: 0.62, dorsal: 'tiny', tail: 'fork', marks: 'band' },
  pebble_perch: { len: 1.2, h: 0.86, dorsal: 'spiky', tail: 'fork', marks: 'stripes' },
  silver_dace: { len: 1.3, h: 0.68, dorsal: 'tiny', tail: 'fork', marks: 'line' },
  pond_loach: { len: 1.5, h: 0.56, dorsal: 'back', tail: 'round', whiskers: 2, marks: 'spots' },
  lantern_carp: { len: 1.25, h: 0.98, dorsal: 'round', tail: 'fan' },
  stripe_pike: { len: 1.55, h: 0.6, dorsal: 'back', tail: 'fork', snout: 'pointed', marks: 'stripes' },
  moss_catfish: { len: 1.4, h: 0.72, dorsal: 'low', tail: 'round', snout: 'flat', whiskers: 2, marks: 'moss', lightWhiskers: true },
  copper_trout: { len: 1.4, h: 0.74, dorsal: 'low', tail: 'fork', marks: 'spots' },
  glass_sturgeon: { len: 1.6, h: 0.58, dorsal: 'plates', tail: 'shark', snout: 'pointed', whiskers: 1 },
  old_king_barbel: { len: 1.55, h: 0.74, dorsal: 'round', tail: 'fork', whiskers: 2, crown: true },
  // WA4 place / weather / night fish (fish.json `only`): own silhouettes in the same family
  dune_goby: { len: 1.2, h: 0.72, dorsal: 'round', tail: 'round', snout: 'flat', marks: 'spots' },
  sandglass_carp: { len: 1.2, h: 1.0, dorsal: 'round', tail: 'fan', marks: 'band' },
  bark_chub: { len: 1.2, h: 0.82, dorsal: 'low', tail: 'fork', marks: 'stripes' },
  fernback_trout: { len: 1.45, h: 0.7, dorsal: 'spiky', tail: 'fork', marks: 'moss' },
  grotto_blindfish: { len: 1.35, h: 0.6, dorsal: 'tiny', tail: 'round', snout: 'flat' },
  flint_bass: { len: 1.3, h: 0.9, dorsal: 'spiky', tail: 'fan', marks: 'line' },
  icebell_minnow: { len: 1.2, h: 0.6, dorsal: 'tiny', tail: 'fork', marks: 'line' },
  frostfin_char: { len: 1.45, h: 0.72, dorsal: 'low', tail: 'fork', marks: 'spots' },
  drizzle_darter: { len: 1.4, h: 0.56, dorsal: 'back', tail: 'fork', snout: 'pointed', marks: 'band' },
  glowgill: { len: 1.2, h: 0.88, dorsal: 'round', tail: 'fan', marks: 'spots' },
  // MI-12 NEW WATERS (fish.json `only`): the midday, dusk and dawn fish and a prize per water, own silhouettes in the same family
  sunspot_bream: { len: 1.15, h: 1.0, dorsal: 'round', tail: 'fork', marks: 'spots' },
  ember_shiner: { len: 1.25, h: 0.58, dorsal: 'tiny', tail: 'fork', marks: 'line' },
  mistveil_roach: { len: 1.3, h: 0.8, dorsal: 'low', tail: 'fork', marks: 'band' },
  clover_tench: { len: 1.3, h: 0.82, dorsal: 'round', tail: 'round', whiskers: 1, marks: 'moss' },
  stormwhisker: { len: 1.5, h: 0.7, dorsal: 'low', tail: 'round', snout: 'flat', whiskers: 3, marks: 'stripes', lightWhiskers: true },
  lodestone_gar: { len: 1.65, h: 0.5, dorsal: 'back', tail: 'round', snout: 'pointed', marks: 'band' },
  mirage_koi: { len: 1.3, h: 0.86, dorsal: 'low', tail: 'fan', whiskers: 1, marks: 'spots' },
  northlight_char: { len: 1.5, h: 0.74, dorsal: 'plates', tail: 'fork', marks: 'line' },
};

/** Fish id -> its ramp (d back and fins, m body, l belly, a ONE accent). Colours follow fish.json icon.colors. */
export const FISH_CHARMS: Readonly<Record<string, Ramp>> = {
  mudfin: { d: C.walnut, m: C.oak, l: C.sand },
  reed_minnow: { d: C.forest, m: C.lime, l: C.cream },
  pebble_perch: { d: C.slate, m: C.steel, l: C.silver, a: C.orange },
  silver_dace: { d: C.steel, m: C.silver, l: C.white, a: C.sky },
  pond_loach: { d: C.walnut, m: C.tan, l: C.peach, a: C.oak },
  lantern_carp: { d: C.rust, m: C.orange, l: C.amber, a: C.butter },
  stripe_pike: { d: C.forest, m: C.green, l: C.lime, a: C.butter },
  moss_catfish: { d: C.pine, m: C.forest, l: C.green, a: C.lime },
  copper_trout: { d: C.rust, m: C.clay, l: C.sand, a: C.wine },
  moonscale_eel: { d: C.navy, m: C.sky, l: C.cyan, a: C.white },
  glass_sturgeon: { d: C.sky, m: C.cyan, l: C.white, a: C.silver },
  old_king_barbel: { d: C.rust, m: C.amber, l: C.butter, a: C.red },
  dune_goby: { d: C.oak, m: C.sand, l: C.cream, a: C.tan },
  sandglass_carp: { d: C.oak, m: C.amber, l: C.sand, a: C.butter },
  bark_chub: { d: C.walnut, m: C.oak, l: C.tan, a: C.green },
  fernback_trout: { d: C.forest, m: C.green, l: C.lime, a: C.butter },
  grotto_blindfish: { d: C.steel, m: C.silver, l: C.white, a: C.rose },
  flint_bass: { d: C.dusk, m: C.slate, l: C.steel, a: C.silver },
  icebell_minnow: { d: C.sky, m: C.cyan, l: C.white, a: C.navy },
  frostfin_char: { d: C.navy, m: C.sky, l: C.silver, a: C.white },
  drizzle_darter: { d: C.slate, m: C.steel, l: C.silver, a: C.sky },
  glowgill: { d: C.night, m: C.dusk, l: C.slate, a: C.butter },
};

/** MI-12 NEW WATERS: the 8 new fish ramps, NOT baked yet (no PNG in sprites/icons). The 3D catch show already draws them (fishCharmParts).
 *  BAKE STEP (bake worker): move these rows into FISH_CHARMS above, run node e2e/tools/icon-bake.mjs --live --set=fish --ids=<the 8> <port>,
 *  then add the 8 ids to core/familyIcons.ts FAMILY_ITEM_ICONS (iconCharms3d.test needs a shipped PNG for every FISH_CHARMS row). */
export const FISH_CHARMS_PENDING: Readonly<Record<string, Ramp>> = {
  sunspot_bream: { d: C.amber, m: C.butter, l: C.cream, a: C.orange },
  ember_shiner: { d: C.wine, m: C.red, l: C.orange, a: C.butter },
  mistveil_roach: { d: C.steel, m: C.silver, l: C.white, a: C.orchid },
  clover_tench: { d: C.pine, m: C.forest, l: C.lime, a: C.butter },
  stormwhisker: { d: C.dusk, m: C.slate, l: C.steel, a: C.sky },
  lodestone_gar: { d: C.walnut, m: C.rust, l: C.clay, a: C.steel },
  mirage_koi: { d: C.orange, m: C.white, l: C.cream, a: C.red },
  northlight_char: { d: C.navy, m: C.cyan, l: C.white, a: C.lime },
};

/** Roll of the picture (radians, negative = nose up-left), so a long fish fills the square like the other icons. */
const ROLL = -0.42;

export const fishShapeId = (id: string): string => `fi_${id}`;

export const FISH_SHAPES: Record<string, Shape> = Object.fromEntries([
  ...Object.entries(LOOKS).map(([id, o]) => [fishShapeId(id), { pose: 'face', roll: ROLL, parts: (k: Ramp) => fishParts(o, k) } satisfies Shape]),
  [fishShapeId('moonscale_eel'), { pose: 'face', roll: -0.1, parts: eelParts } satisfies Shape],
]);

/** Parts of a fish for the 3D world (catch show): the bag icon's parts; unknown ids get the mudfin silhouette in their own ramp. */
export function fishCharmParts(id: string, fallback?: Ramp): { parts: Part[]; roll: number } {
  const shape = FISH_SHAPES[fishShapeId(id)] ?? FISH_SHAPES[fishShapeId('mudfin')]!;
  return { parts: shape.parts(FISH_CHARMS[id] ?? FISH_CHARMS_PENDING[id] ?? fallback ?? FISH_CHARMS.mudfin!), roll: shape.roll ?? 0 };
}
