// EI-A1 RARITY LADDER ON THE DOLL (owner 7 Dec: "rare things must LOOK rare"; docs/PLAN-EVERYTHING-ITEM.md 5.2).
// ONE rarity language with blocks: the same four words as blocks/blockLooks.ts RARITY (none / sheen / twinkle / radiant).
//   common     none     one colour block + one trim, takes the player's colour; no outline rule
//   rare       sheen    a slow highlight sweeps ONE accent material every 4 s ('sheen' kind); fixed design colours;
//                       at least one part leaves the plain doll's outline by 0.1 unit
//   ultra rare twinkle  2 to 4 star glints that flash ('spark' kind) + one part with its own motion (cape / hem bone);
//                       two parts leave the outline, or one by 0.2
//   legendary  radiant  steady glow + rising embers (at most 12, 'ember' kind) + a shape no other piece has
// All effects live INSIDE the one baked skinned mesh (extra material groups, no new objects): sheen and the glints cost 0 to a
// few triangles, the embers 4 triangles each, and a doll gains at most one draw call per kind it wears. One shared clock
// (fxClock) is set from the doll mesh's onBeforeRender. Reduced motion: the sweep, the flashes and the embers stop; the glow stays.
import * as THREE from 'three';
import { getClothing, type Rank } from '@pixel-hotel/shared';
import type { Look } from '../look3d.ts';
import { BONE_INDEX } from '../rig3d.ts';

export type ClothRarity = 'none' | 'sheen' | 'twinkle' | 'radiant';
/** The SAME table as blocks/blockLooks.ts RARITY (rarityFx.test.ts checks it against real blocks). */
export const CLOTH_RARITY: Readonly<Record<Rank, ClothRarity>> = { common: 'none', rare: 'sheen', ultra_rare: 'twinkle', legendary: 'radiant' };
const ORDER: ClothRarity[] = ['none', 'sheen', 'twinkle', 'radiant'];

/** The effect word of one clothing id (unknown / role-only ids = none). */
export function pieceRarity(id: string | undefined): ClothRarity {
  const rank = id ? getClothing(id)?.rank : undefined;
  return rank ? CLOTH_RARITY[rank] : 'none';
}
/** The strongest effect word a look wears. */
export function lookRarity(L: Pick<Look, 'top' | 'bottoms' | 'hat' | 'outer'> & Partial<Pick<Look, 'back' | 'hand' | 'face' | 'shoesStyle'>>): ClothRarity {
  let best = 0;
  for (const id of [L.top, L.bottoms, L.hat, L.outer, L.back, L.hand, L.face, L.shoesStyle]) best = Math.max(best, ORDER.indexOf(pieceRarity(id)));
  return ORDER[best]!;
}

/** The outline rule per rank (units; a doll is about 1.25 tall, 1 unit ~ 57 px on a phone). */
export const OUTLINE_RULE = {
  /** rare: some part reaches at least this far outside the plain doll's black shape. */
  rare: 0.1,
  /** ultra rare: one part this far out (or two parts by the rare distance). */
  ultra: 0.2,
  /** legendary: the area outside the plain doll's shape is at least this share of the plain doll's area. */
  legendaryArea: 0.3,
} as const;
/** At most this many embers on one doll. */
export const EMBER_MAX = 12;

// ---------- the shared clock ----------
const fxTime = { value: 0 };
const fxMotion = { value: 1 };
let mq: MediaQueryList | null = null;
/** Sets the shared clock once per frame (every doll mesh calls it before it draws; cheap and idempotent). */
export function fxClock(): void {
  fxTime.value = performance.now() / 1000;
  if (!mq && typeof matchMedia === 'function') mq = matchMedia('(prefers-reduced-motion: reduce)');
  fxMotion.value = mq?.matches ? 0 : 1;
}
/** Tests and still bakes (icons): a fixed time, motion on or off. */
export function setFxTime(t: number, motion = true): void {
  fxTime.value = t;
  fxMotion.value = motion ? 1 : 0;
}

// ---------- geometry: glints and embers carry a per-piece SEED in their normal (unit vector, angle = seed) ----------
// The normal is free on these unlit pieces; the bake keeps it a unit vector (rotations only), so the shader reads the angle back.
function seeded(points: number[], seed: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const a = seed * Math.PI * 2;
  const n: number[] = [];
  for (let i = 0; i < points.length / 3; i++) n.push(Math.cos(a), Math.sin(a), 0);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  return g;
}
const geoCache = new Map<string, THREE.BufferGeometry>();
/** A four-point star glint seen from every side (two crossed planes, 16 triangles), size = tip radius. */
export function glintGeo(size: number, seed: number): THREE.BufferGeometry {
  const key = `g${size.toFixed(3)}:${seed.toFixed(3)}`;
  let g = geoCache.get(key);
  if (g) return g;
  const s = size;
  const w = s * 0.22;
  const ring: [number, number][] = [[0, s], [w, w], [s, 0], [w, -w], [0, -s], [-w, -w], [-s, 0], [-w, w]];
  const p: number[] = [];
  for (const plane of [0, 1]) {
    for (let i = 0; i < ring.length; i++) {
      const [x0, y0] = ring[i]!;
      const [x1, y1] = ring[(i + 1) % ring.length]!;
      if (plane === 0) p.push(0, 0, 0, x0, y0, 0, x1, y1, 0);
      else p.push(0, 0, 0, 0, y0, x0, 0, y1, x1);
    }
  }
  geoCache.set(key, (g = seeded(p, seed)));
  return g;
}
/** An ember: a small diamond seen from every side (two crossed planes, 4 triangles). */
export function emberGeo(size: number, seed: number): THREE.BufferGeometry {
  const key = `e${size.toFixed(3)}:${seed.toFixed(3)}`;
  let g = geoCache.get(key);
  if (g) return g;
  const s = size;
  const h = s * 1.5;
  geoCache.set(key, (g = seeded([0, h, 0, -s, 0, 0, s, 0, 0, s, 0, 0, -s, 0, 0, 0, -h * 0.6, 0, 0, h, 0, 0, 0, -s, 0, 0, s, 0, 0, s, 0, 0, -s, 0, -h * 0.6, 0], seed)));
  return g;
}

// ---------- materials ----------
const SEED_GLSL = 'float fxSeed = fract(atan(normal.y, normal.x) / 6.2831853 + 1.0);';

/** The glint material: additive, each star flashes on its own beat (bright white core), faint between flashes. */
function sparkMat(): THREE.Material {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFxTime = fxTime;
    sh.uniforms.uFxMotion = fxMotion;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFxTime;\nuniform float uFxMotion;\nvarying float vFlash;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n  ${SEED_GLSL}\n  float fxW = sin(uFxTime * 2.1 + fxSeed * 37.0);\n  vFlash = mix(0.55, 0.25 + 1.4 * pow(max(0.0, fxW), 10.0), uFxMotion);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFlash;')
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, vec3(1.0), clamp(vFlash - 0.9, 0.0, 0.6));\n  diffuseColor.a = clamp(vFlash, 0.0, 1.0);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'dollSpark1';
  return m;
}

/** THE LIGHT ON THE FLOOR (kind 'ember', on the root bone): a flat disc of additive light that fades to black at its rim, so it shows in the
 *  dark and hardly by day. Its normal points along +z, which no ember's does: the shader keeps it where it is and lets it breathe. */
export function floorGlowGeo(r: number, color: string, sides = 12): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const p: number[] = [];
  const k: number[] = [];
  const put = (a: number, q: number, light: number): void => {
    p.push(Math.sin(a) * q * r, 0, Math.cos(a) * q * r);
    k.push(c.r * light, c.g * light, c.b * light);
  };
  for (let i = 0; i < sides; i++) {
    const [a, b] = [(i / sides) * Math.PI * 2, ((i + 1) / sides) * Math.PI * 2];
    const ring = [[0, 1], [0.38, 0.42], [0.7, 0.1], [1, 0]] as const;
    for (let j = 0; j < 3; j++) {
      const [[q, l], [q2, l2]] = [ring[j]!, ring[j + 1]!];
      if (j) { put(a, q, l); put(b, q2, l2); put(b, q, l); }
      put(a, q, l); put(a, q2, l2); put(b, q2, l2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3));
  return g;
}

/** The ember material: additive sparks that rise from where they sit, drift, glow and fade (none with reduced motion). */
function emberMat(): THREE.Material {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFxTime = fxTime;
    sh.uniforms.uFxMotion = fxMotion;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFxTime;\nuniform float uFxMotion;\nvarying float vLife;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n  ${SEED_GLSL}\n  float fxL = fract(uFxTime * (0.32 + fxSeed * 0.18) + fxSeed * 7.0);\n  float fxUp = 1.0 - step(0.5, normal.z);\n  transformed.y += fxL * 0.62 * fxUp;\n  transformed.x += sin(fxL * 7.0 + fxSeed * 40.0) * 0.045 * fxUp;\n  transformed.z += cos(fxL * 5.0 + fxSeed * 23.0) * 0.03 * fxUp;\n  vLife = mix(0.34 + 0.05 * sin(uFxTime * 1.3) * uFxMotion, sin(fxL * 3.14159) * uFxMotion, fxUp);`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLife;')
      .replace('#include <opaque_fragment>', 'diffuseColor.a = clamp(vLife * 1.3, 0.0, 1.0);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'dollEmber2';
  return m;
}

/** The sheen sweep (added to the rimmed metal material in rim.ts): a warm light band runs up the doll every 4 s. */
export function addSheen(sh: { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string }): void {
  sh.uniforms.uFxTime = fxTime;
  sh.uniforms.uFxMotion = fxMotion;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vSheenP;')
    .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n  vSheenP = transformed;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uFxTime;\nuniform float uFxMotion;\nvarying vec3 vSheenP;')
    .replace(
      '#include <opaque_fragment>',
      'float shK = (vSheenP.y + 0.45 * vSheenP.x) - (fract(uFxTime / 4.0) * 3.2 - 0.6);\n  float shB = exp(-shK * shK / 0.006) * uFxMotion;\n  outgoingLight += vec3(1.0, 0.92, 0.7) * shB * 1.2 + diffuseColor.rgb * 0.12;\n#include <opaque_fragment>',
    );
}

/** How much of a wing is its OWN light instead of the room's (a lantern moth: its colours stay rich under any lamp), and how long one shimmer takes to run root to tip (s). */
export const WING_GLOW = 0.76;
export const WING_SHIMMER_S = 3.2;
/** WINGS 10 DEC (rim.ts 'wing' kind): the wings MOVE on their own bones now (pose3d.ts wingPose; the old shader fold is gone). The
 *  material lights the blades a little from inside with a slow breath, and a pale shimmer band runs out along them every few
 *  seconds; they keep their lit shading, so the facets read. Reduced motion: steady glow, no shimmer. */
export function addWingGlow(sh: { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string }): void {
  sh.uniforms.uFxTime = fxTime;
  sh.uniforms.uFxMotion = fxMotion;
  // vWingS = how far out along the wing (bind pose, before the bones move it): the shimmer runs from the roots to the tips
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying float vWingS;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWingS = abs(position.x);');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uFxTime;\nuniform float uFxMotion;\nvarying float vWingS;')
    .replace(
      '#include <opaque_fragment>',
      `float wgK = vWingS - (fract(uFxTime / ${WING_SHIMMER_S.toFixed(1)}) * 2.0 - 0.4);\n  float wgB = exp(-wgK * wgK / 0.012) * uFxMotion;\n  float wgP = 0.5 + 0.5 * sin(uFxTime * 1.7) * uFxMotion;\n  outgoingLight = mix(outgoingLight, diffuseColor.rgb * (0.86 + 0.14 * wgP), ${WING_GLOW.toFixed(2)}) + vec3(1.0, 0.9, 0.6) * wgB * 0.16;\n#include <opaque_fragment>`,
    );
}

/** A star of the sky cloth: its vertex colour lies above 1 (this plus up to 0.5 = its own beat). */
export const STAR_TINT = 1.2;
/** THE SKY MANTLE (rim.ts 'sky' kind, cloudMantle.ts): cloth, gold, stars and clouds in ONE draw call. What hangs on the cape bone sways at its
 *  hem, what hangs on the hips (the four loose clouds) drifts; the cloth keeps a part of its own light, stars twinkle, gold shines.
 *  Reduced motion: all of it stands still. */
export function addSky(sh: { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string }): void {
  sh.uniforms.uFxTime = fxTime;
  sh.uniforms.uFxMotion = fxMotion;
  // the bind pose: the floor is y 0, the shoulders 0.72
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float uFxTime;\nuniform float uFxMotion;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_SKINNING
  if (skinIndex.x > ${BONE_INDEX.cape - 0.5} && skinIndex.x < ${BONE_INDEX.cape + 0.5}) {
    float skK = clamp((0.72 - position.y) / 0.66, 0.0, 1.0);
    skK *= skK * uFxMotion;
    float skA = atan(position.x, -position.z);
    transformed.x += sin(uFxTime * 1.5 + skA * 2.0) * 0.022 * skK;
    transformed.z += cos(uFxTime * 1.2 + skA * 2.0) * 0.022 * skK;
    transformed.y += (0.5 + 0.5 * sin(uFxTime * 1.9 + skA * 3.0)) * 0.02 * skK;
  } else if (skinIndex.x < ${BONE_INDEX.hips + 0.5}) {
    float skP = step(0.0, position.x) * 2.1 + step(0.9, position.y) * 1.3;
    transformed.y += sin(uFxTime * 0.9 + skP * 2.0) * 0.04 * uFxMotion;
    transformed.x += sin(uFxTime * 0.55 + skP) * 0.045 * uFxMotion;
    transformed.z += cos(uFxTime * 0.45 + skP * 1.7) * 0.05 * uFxMotion;
  }
  #endif`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uFxTime;\nuniform float uFxMotion;')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  float skGold = step(diffuseColor.b * 2.2, diffuseColor.r);\n  roughnessFactor = mix(roughnessFactor, 0.34, skGold);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = 0.4 * skGold;')
    .replace('#include <opaque_fragment>', `float skStar = step(${(STAR_TINT - 0.1).toFixed(2)}, vColor.r);
  float skTw = 0.86 + 0.34 * sin(uFxTime * 2.0 + vColor.r * 60.0) * uFxMotion;
  outgoingLight = mix(outgoingLight, diffuseColor.rgb * (gl_FrontFacing ? 1.0 : 0.55), mix(0.52, 0.12, skGold));
  outgoingLight = mix(outgoingLight, vec3(0.92, 0.98, 1.0) * skTw, skStar);
#include <opaque_fragment>`);
}

/** The new material kinds (glints, embers); 'sheen' is built in rim.ts on the rimmed metal. */
export const FX_MATS = { spark: sparkMat(), ember: emberMat() } as const;
