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
        `#include <begin_vertex>\n  ${SEED_GLSL}\n  float fxL = fract(uFxTime * (0.32 + fxSeed * 0.18) + fxSeed * 7.0);\n  transformed.y += fxL * 0.62;\n  transformed.x += sin(fxL * 7.0 + fxSeed * 40.0) * 0.045;\n  transformed.z += cos(fxL * 5.0 + fxSeed * 23.0) * 0.03;\n  vLife = sin(fxL * 3.14159) * uFxMotion;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLife;')
      .replace('#include <opaque_fragment>', 'diffuseColor.a = clamp(vLife * 1.3, 0.0, 1.0);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'dollEmber1';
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

/** Where the moth wings hinge (model space z, behind the shoulders) and how far they fold back (radians, at the tips). */
export const WING_HINGE_Z = -0.3;
export const WING_FOLD = 0.26;
/** EI-A2 r4 MOTH WINGS (rim.ts 'wing' kind): every wing vertex turns round a vertical hinge behind the spine, each side the other
 *  way and the TIPS more than the roots (a soft bend, not a door on a hinge), so the wings slowly fold back and open a little
 *  past rest (before skinning: the cape bone still carries them); reduced motion = still, open. The wings also light themselves a
 *  little (a lantern moth) but keep their lit shading, so their curve and flutes read. */
export function addWingFold(sh: { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string }): void {
  sh.uniforms.uFxTime = fxTime;
  sh.uniforms.uFxMotion = fxMotion;
  const hz = WING_HINGE_Z.toFixed(3);
  // a slow breath: mostly open, a gentle close, a small over-opening (-0.4 .. 1 of the fold)
  const ang = `float wingP = sin(uFxTime * 1.3);\n  float wingA = sign(position.x) * uFxMotion * ${WING_FOLD.toFixed(3)} * (0.3 + 0.7 * wingP) * (0.35 + 0.65 * smoothstep(0.0, 0.6, abs(position.x)));\n  float wingC = cos(wingA);\n  float wingS = sin(wingA);`;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float uFxTime;\nuniform float uFxMotion;')
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n  ${ang}\n  objectNormal = vec3(objectNormal.x * wingC + objectNormal.z * wingS, objectNormal.y, -objectNormal.x * wingS + objectNormal.z * wingC);`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\n  float wingZ = transformed.z - (${hz});\n  transformed = vec3(transformed.x * wingC + wingZ * wingS, transformed.y, -transformed.x * wingS + wingZ * wingC + (${hz}));`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * 0.34;\n#include <opaque_fragment>');
}

/** The new material kinds (glints, embers); 'sheen' is built in rim.ts on the rimmed metal. */
export const FX_MATS = { spark: sparkMat(), ember: emberMat() } as const;
