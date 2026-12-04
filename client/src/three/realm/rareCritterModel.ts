// WA3 RARE CRITTERS, the look (artist round 1, 4 Dec): the four look-only rare critters of the weather (mist heron, glow frog, silver
// hare, snow fox) as chunky ROUNDED little animals in the soft-bake style of the cat (models/softBake.ts): connected smooth shapes, a big
// head, big ink eyes with ONE white glint on the lit (top-left) side, colour bands painted per triangle (belly, ear insides, socks, spots),
// a baked height shade, ONE merged geometry with vertex colours = ONE draw call (at most one rare critter is out). Front = +z, feet at
// y 0, units = blocks. The glow frog's material lifts its own vertex colours as emissive (rareGlowMat): it glows softly in rain and at
// night. Draw only, no rules. Before: the placeholder boxes in critterPlan.ts CRITTER_MODELS (still the fallback data for tests).
import * as THREE from 'three';
import type { PaletteName, RareCritterKind } from '@pixel-hotel/shared';
import { bean, capsule, heightShade, type Paint, SoftPart, softMat } from '../models/softBake.ts';

type V = readonly number[];
const P = Math.PI;

/** Big ink eyes with one white glint up-left (the cat's recipe, scaled). `at` = the eye centres' x offset, y, z; `r` = eye radius. */
function eyes(s: SoftPart, x: number, y: number, z: number, r: number, turn = 0): void {
  for (const side of [-1, 1]) {
    s.add(bean(r * 0.8, r, r * 0.45, 6, 4), 'ink', [side * x, y, z], [0, side * turn, 0]);
    s.add(bean(r * 0.32, r * 0.32, r * 0.2, 4, 3), 'white', [side * x - r * 0.3, y + r * 0.38, z + r * 0.36]);
  }
}

/** Lit top, shadowed underside: a three-tone paint by the face normal (light from the top-left). */
const lit = (top: PaletteName, mid: PaletteName, under: PaletteName, cut = 0.55): Paint => (_c, n) => (n.y > cut && n.x < 0.35 ? top : n.y < -0.45 ? under : mid);

function glowFrog(): SoftPart {
  // A fat round sky-blue frog, as wide as long, two big eye domes on top, a pale glowing belly and four butter spots on the back.
  const spots: V[] = [[-0.06, 0.17, -0.03], [0.055, 0.175, -0.06], [0.0, 0.18, -0.1], [0.085, 0.15, 0.02]];
  const body: Paint = (c, n) => {
    for (const s of spots) if (Math.hypot(c.x - s[0]!, c.y - s[1]!, c.z - s[2]!) < 0.035) return 'butter';
    if (n.y < -0.2 || (c.z > 0.06 && c.y < 0.08)) return 'butter';
    return n.y > 0.55 && n.x < 0.35 ? 'cyan' : 'sky';
  };
  const s = new SoftPart()
    .add(bean(0.155, 0.1, 0.14, 10, 7), body, [0, 0.1, -0.01])
    .add(bean(0.055, 0.052, 0.05, 7, 5), lit('cyan', 'sky', 'sky', 0.3), [-0.068, 0.175, 0.055])
    .add(bean(0.055, 0.052, 0.05, 7, 5), lit('cyan', 'sky', 'sky', 0.3), [0.068, 0.175, 0.055])
    .add(bean(0.065, 0.045, 0.085, 6, 4), lit('cyan', 'sky', 'navy'), [-0.125, 0.045, -0.04])
    .add(bean(0.065, 0.045, 0.085, 6, 4), lit('cyan', 'sky', 'navy'), [0.125, 0.045, -0.04])
    .add(bean(0.035, 0.02, 0.04, 5, 3), 'cyan', [-0.085, 0.02, 0.1])
    .add(bean(0.035, 0.02, 0.04, 5, 3), 'cyan', [0.085, 0.02, 0.1]);
  eyes(s, 0.072, 0.18, 0.093, 0.034);
  return s;
}

function snowFox(): SoftPart {
  // A round white fox: a short bean body, a BIG round head with a little snout, soft wedge ears with silver insides, stubby silver socks
  // and a huge curled-up tail as fat as the body.
  const fur: Paint = (_c, n) => (n.y < -0.4 ? 'silver' : 'white');
  const s = new SoftPart()
    .add(bean(0.12, 0.11, 0.16, 9, 6, true), fur, [0, 0.155, -0.04])
    .add(bean(0.14, 0.125, 0.125, 10, 6), fur, [0, 0.3, 0.12])
    .add(bean(0.062, 0.045, 0.06, 6, 4), fur, [0, 0.262, 0.225])
    .add(bean(0.022, 0.017, 0.014, 4, 3), 'ink', [0, 0.278, 0.283])
    .add(new THREE.ConeGeometry(0.055, 0.11, 6), (_c, n) => (n.z > 0.4 ? 'silver' : 'white'), [-0.078, 0.425, 0.1], [0, 0, 0.32], [1, 1, 0.55])
    .add(new THREE.ConeGeometry(0.055, 0.11, 6), (_c, n) => (n.z > 0.4 ? 'silver' : 'white'), [0.078, 0.425, 0.1], [0, 0, -0.32], [1, 1, 0.55])
    .add(bean(0.08, 0.08, 0.16, 8, 5, true), (c, n) => (n.y < -0.35 && c.z > -0.3 ? 'silver' : 'white'), [0, 0.24, -0.25], [-0.75, 0, 0]);
  for (const [x, z] of [[-0.065, 0.06], [0.065, 0.06], [-0.07, -0.13], [0.07, -0.13]] as const) s.add(bean(0.038, 0.06, 0.04, 5, 3), (c) => (c.y < 0.045 ? 'silver' : 'white'), [x, 0.06, z]);
  eyes(s, 0.056, 0.315, 0.228, 0.03, 0.25);
  return s;
}

function silverHare(): SoftPart {
  // A plump silver hare sitting up: round body, a big head, long upright ears with rose insides and dark tips, a white muzzle, chest and
  // cotton tail, white front paws.
  const coat: Paint = (c, n) => (n.z > 0.45 && c.y < 0.2 ? 'white' : n.y > 0.6 && n.x < 0.35 ? 'white' : n.y < -0.4 ? 'steel' : 'silver');
  const ear: Paint = (c, n) => (c.y > 0.5 ? 'slate' : n.z > 0.75 && c.y > 0.39 && c.y < 0.49 ? 'rose' : 'silver');
  const s = new SoftPart()
    .add(bean(0.13, 0.13, 0.15, 9, 6), coat, [0, 0.135, -0.03])
    .add(bean(0.068, 0.075, 0.09, 6, 3), lit('silver', 'silver', 'steel'), [-0.1, 0.085, -0.07])
    .add(bean(0.068, 0.075, 0.09, 6, 3), lit('silver', 'silver', 'steel'), [0.1, 0.085, -0.07])
    .add(bean(0.12, 0.11, 0.11, 10, 6), lit('white', 'silver', 'silver', 0.75), [0, 0.28, 0.09])
    .add(bean(0.055, 0.038, 0.04, 6, 3), 'white', [0, 0.246, 0.18])
    .add(bean(0.016, 0.012, 0.01, 4, 3), 'rose', [0, 0.262, 0.217])
    .add(capsule(0.034, 0.13, 6, 1), ear, [-0.048, 0.45, 0.07], [-0.12, 0, 0.16], [1, 1, 0.6])
    .add(capsule(0.034, 0.13, 6, 1), ear, [0.048, 0.45, 0.07], [-0.12, 0, -0.16], [1, 1, 0.6])
    .add(bean(0.048, 0.045, 0.04, 5, 3), 'white', [0, 0.16, -0.185])
    .add(bean(0.032, 0.022, 0.045, 5, 3), 'white', [-0.05, 0.022, 0.1])
    .add(bean(0.032, 0.022, 0.045, 5, 3), 'white', [0.05, 0.022, 0.1]);
  eyes(s, 0.056, 0.297, 0.172, 0.03, 0.3);
  return s;
}

function mistHeron(): SoftPart {
  // A round pale heron, cute not gangly: a fat white body with steel folded wings and a slate tail, a short S neck, a big round head with
  // a dusk crest plume, a gold beak, two slate legs with flat feet.
  const body: Paint = (c, n) => (c.z < -0.14 ? 'slate' : Math.abs(n.x) > 0.45 && n.y > -0.35 && c.z < 0.1 ? 'steel' : n.y < -0.4 ? 'silver' : 'white');
  const s = new SoftPart()
    .add(capsule(0.022, 0.2, 5, 1), 'slate', [-0.04, 0.12, 0])
    .add(capsule(0.022, 0.2, 5, 1), 'slate', [0.04, 0.12, 0])
    .add(bean(0.04, 0.012, 0.055, 5, 3), 'slate', [-0.04, 0.012, 0.02])
    .add(bean(0.04, 0.012, 0.055, 5, 3), 'slate', [0.04, 0.012, 0.02])
    .add(bean(0.115, 0.11, 0.17, 10, 7, true), body, [0, 0.33, -0.02], [0.22, 0, 0])
    .add(capsule(0.042, 0.11, 6, 2), lit('white', 'white', 'silver'), [0, 0.46, 0.1], [0.4, 0, 0])
    .add(bean(0.078, 0.072, 0.082, 10, 6), lit('white', 'white', 'silver', 0.8), [0, 0.585, 0.13])
    .add(new THREE.ConeGeometry(0.022, 0.12, 4), 'slate', [0, 0.625, 0.04], [-2.0, 0, 0])
    .add(new THREE.ConeGeometry(0.024, 0.13, 6), (c) => (c.y < 0.578 ? 'orange' : 'gold'), [0, 0.575, 0.265], [P / 2, 0, 0]);
  eyes(s, 0.052, 0.6, 0.175, 0.024, 0.45);
  return s;
}

const BUILD: Record<RareCritterKind, () => SoftPart> = { glow_frog: glowFrog, snow_fox: snowFox, silver_hare: silverHare, mist_heron: mistHeron };
/** Height (blocks) of each model's top: the baked shade runs from the feet to here. */
export const RARE_MODEL_TOP: Readonly<Record<RareCritterKind, number>> = { glow_frog: 0.23, snow_fox: 0.48, silver_hare: 0.6, mist_heron: 0.7 };

const geos = new Map<RareCritterKind, THREE.BufferGeometry>();
/** The merged geometry of one rare critter (built once, cached; vertex colours, height-shaded). */
export function rareCritterGeometry(kind: RareCritterKind): THREE.BufferGeometry {
  let g = geos.get(kind);
  if (!g) {
    const m = BUILD[kind]().mesh(softMat(), heightShade(0, RARE_MODEL_TOP[kind], 0.72, 1.06));
    g = m.geometry;
    geos.set(kind, g);
  }
  return g;
}

/** Triangles of one rare critter's model. */
export function rareCritterTris(kind: RareCritterKind): number {
  const g = rareCritterGeometry(kind);
  return (g.index ? g.index.count : g.getAttribute('position').count) / 3;
}

let glowMat: THREE.MeshStandardMaterial | null = null;
/**
 * The glow frog's material: the soft vertex-colour look, plus an emissive that is the triangle's OWN colour (cyan skin glows cyan, the
 * butter belly and spots glow warm, the ink eyes stay dark). Its emissiveIntensity is set by the caller (night / rain soft glow).
 */
export function rareGlowMat(): THREE.MeshStandardMaterial {
  if (!glowMat) {
    glowMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.3 });
    glowMat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= diffuseColor.rgb;');
    };
    glowMat.customProgramCacheKey = () => 'rareGlowFrog';
  }
  return glowMat;
}

/** The glow strength now: soft by day in rain, stronger at night (the frog is only out in rain or at night). */
export function rareGlowIntensity(night: boolean, wet: boolean): number {
  return night ? 0.55 : wet ? 0.35 : 0.25;
}
