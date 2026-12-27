// PEARL SHELL (27 Dec, sheet schedel-parel): the rare find as ONE small net: a scallop standing open, sea blue inside, with a real pearl in it.
// One block = 1 unit, its foot on y 0. On the land (realm/wildFinds3d.ts) and placed in a room (blocks/findModels3d.ts) it is drawn with
// finishMaterialLean(), so the pearl is the polished pearl of shine.ts; the bag picture (`icon`) carries that shine in its colours instead.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Craft, type Tone } from './craft.ts';
import { sheet } from './preciousCraft.ts';

const LOBES = 7;
const COLS = LOBES * 3;
/** Out over the outside, round the rim, in over the inside: [share of the radius, height as a share of it]. */
const RIM = [[0, 0], [0.7, 0.07], [1, 0.33], [0.9, 0.4], [0.6, 0.17], [0, 0.1]] as const;
/** The three skins of a valve: its first and last row, its tone, how bright a rib and a groove are. */
const SKINS: readonly (readonly [number, number, Tone, number, number])[] = [[0, 2, 'shell', 1, 0.76], [2, 3, 'shellPale', 1.06, 0.98], [3, 5, 'seaBlue', 1.08, 0.72]];

/** The bag picture has 32 pixels and 64 colours: a stronger pink and a deeper blue keep shell and pearl apart. */
const ICON_TONE: Partial<Record<Tone, Tone>> = { shell: 'rose', shellPale: 'rosePink', seaBlue: 'woad' };

function valve(R: number, put: THREE.Matrix4, icon: boolean): { geo: THREE.BufferGeometry; tone: Tone }[] {
  const v = new THREE.Vector3();
  return SKINS.map(([a, b, own, rib, groove]) => [a, b, (icon && ICON_TONE[own]) || own, rib, groove] as const).map(([a, b, tone, rib, groove]) => ({
    tone,
    geo: sheet((i, j) => {
      const [r, h] = RIM[a + j]!;
      const t = (-i / COLS) * Math.PI * 2 - Math.PI / 2 + Math.PI / COLS;
      const k = R * r * (i % 3 === 2 ? 0.88 : 1);
      return v.set(Math.cos(t) * k, h * R, Math.sin(t) * k).applyMatrix4(put).toArray();
    }, COLS, b - a, tone, true, (i) => (i % 3 === 2 ? groove : rib)),
  }));
}

/** The light of a pearl in its corner colours (the bag picture has no shine of its own). */
function pearlColours(g: THREE.BufferGeometry): void {
  const n = g.attributes.normal!;
  const c = g.attributes.color!;
  const l = new THREE.Vector3(-0.5, 0.72, 0.48).normalize();
  const [dark, mid, pale, out, at] = [new THREE.Color('#7f93c4'), new THREE.Color('#d9d3e2'), new THREE.Color('#ffffff'), new THREE.Color(), new THREE.Vector3()];
  for (let i = 0; i < n.count; i++) {
    const s = at.fromBufferAttribute(n, i).dot(l);
    out.copy(dark).lerp(mid, THREE.MathUtils.smoothstep(s, -0.5, 0.35)).lerp(pale, THREE.MathUtils.smoothstep(s, 0.35, 0.9));
    c.setXYZ(i, out.r, out.g, out.b);
  }
}

const made = new Map<boolean, THREE.BufferGeometry>();
export function pearlShellGeo(icon = false): THREE.BufferGeometry {
  const old = made.get(icon);
  if (old) return old;
  const [low, up, tilt] = [0.34, 0.33, 1.33];
  const below = new THREE.Matrix4().makeTranslation(0, 0, 0.08);
  const above = new THREE.Matrix4().makeTranslation(0, low * 0.3, 0.08 - low * 0.86).multiply(new THREE.Matrix4().makeRotationX(tilt)).multiply(new THREE.Matrix4().makeTranslation(0, -up * 0.33, -up));
  const [r, sides] = icon ? [0.19, 28] : [0.155, 11];
  const rows = Math.round(sides * 0.62);
  const ball = sheet((i, j) => { const [a, b] = [(-i / sides) * Math.PI * 2, (j / rows) * Math.PI]; return [Math.cos(a) * Math.sin(b) * r, 0.04 + r - Math.cos(b) * r, 0.12 + Math.sin(a) * Math.sin(b) * r]; }, sides, rows, 'pearl', true);
  const parts = [...valve(low, below, icon), ...valve(up, above, icon), { geo: ball, tone: 'pearl' as Tone }];
  let out: THREE.BufferGeometry;
  if (icon) {
    pearlColours(ball);
    out = mergeGeometries(parts.map((p) => p.geo), false);
  } else {
    const c = new Craft(0.05);
    for (const p of parts) c.shape(p.geo, p.tone);
    const g = new THREE.Group();
    c.finish(g);
    out = mergeGeometries(g.children.map((m) => (m as THREE.Mesh).geometry), false);
  }
  out.computeBoundingSphere();
  made.set(icon, out);
  return out;
}
