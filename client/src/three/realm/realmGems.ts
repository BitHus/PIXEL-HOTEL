// JEWEL HEARTS 19 DEC (artist): the GEM GLOW and SHIMMER on the land. The land draws every solid block with ONE atlas material
// (realmChunks.ts), so a gem block cannot get its own material: the glow share of every texel that gives light (a heart, a lamp, a rune, a
// glowing crack) is PACKED by the baker (art-src/blocks/bake.ts) INTO THE ATLAS ALPHA (alpha = 1 - share / 2; every other tile stays 255) and the solid
// material's shader turns it back into emissive light (the texel's own colour x share, breathing with the heart) plus the family's light
// band (gemLooks shimmer: ultra rare timing, each block cell its own phase from its world position). No extra texture, mesh, light or draw
// call; the opaque material ignores the alpha (it is set back to the opacity). Reduced motion: the band parks and the heart stops breathing.
import type * as THREE from 'three';
import { heartPulse } from '../blocks/gemHearts.ts';
import { BAND_FROM, BAND_OFF, BAND_TO, shimmerSpec } from '../blocks/gemLooks.ts';
import { LAMP_SHARE } from '../blocks/faceAtlas.ts';
import { STREAM_RECTS } from '../blocks/faceVariants.ts';
import { ATLAS_INSET, ATLAS_PAIRS, ATLAS_ROWS } from './realmMeshCore.ts';

/** The land shimmer timing: every land gem sweeps like an ultra rare room gem (the jewels' rank). */
export const LAND_SHIMMER = shimmerSpec('ruby', 'ultra_rare');

/** The atlas alpha byte of a texel with glow share k (0 = not a gem texel: 255, solid). */
export function gemAlphaByte(k: number): number {
  return Math.round(255 * (1 - 0.5 * Math.max(0, Math.min(1, k))));
}

/** The glow share the shader reads back from an alpha byte (mirror of the GLSL below). */
export function gemShareOfAlpha(a: number): number {
  return Math.max(0, Math.min(1, (1 - a / 255) * 2));
}

export interface GemUniforms {
  uGemT: { value: number };
  uGemOn: { value: number };
  uGemHeart: { value: number };
}

export function gemUniforms(): GemUniforms {
  return { uGemT: { value: 0 }, uGemOn: { value: 1 }, uGemHeart: { value: 1 } };
}

/** The time uniforms (t in s): the band clock, on / parked, the heart's breath. */
export function updateGemUniforms(u: GemUniforms, t: number, reduced: boolean): void {
  u.uGemT.value = t;
  u.uGemOn.value = reduced ? 0 : 1;
  u.uGemHeart.value = heartPulse(t, 0, reduced);
}

const f = (n: number): string => n.toFixed(4);

/** TIDESTONE (24 Dec): the falling water runs. Light and dark threads slide down over the painted fall, by their place in the WORLD, so a whole
 *  wall is one stream, over every seam and round the corner. A few sums on those faces only; reduced motion: it stands still. */
export const STREAM_FN = `float stHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float stNoise(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q); return mix(mix(stHash(i), stHash(i + vec2(1.0, 0.0)), q.x), mix(stHash(i + vec2(0.0, 1.0)), stHash(i + vec2(1.0, 1.0)), q.x), q.y); }`;
export function streamGlsl(pos: string, time: string, when: string): string {
  return `if (${when}) {
    float stA = ${pos}.x - ${pos}.z;
    float stT = mod(${time}, 600.0);
    float st1 = stNoise(vec2(stA * 9.0, (${pos}.y + stT * 1.5) * 1.1));
    float st2 = stNoise(vec2(stA * 17.0 + 9.0, (${pos}.y + stT * 2.3) * 1.7));
    ${pos === 'vWPos' ? 'stK = 1.0;' : ''}
    diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.3 * smoothstep(0.5, 0.15, st1)), diffuse * vec3(0.75, 0.97, 1.0), 0.55 * smoothstep(0.6, 0.85, st1 * 0.55 + st2 * 0.45));
  }`;
}

/** The GLSL: after map_fragment reads the share and restores the alpha; after emissivemap_fragment adds the glow and the band. */
export const GEM_MAP_GLSL = `#include <map_fragment>
  float gemM = clamp((1.0 - diffuseColor.a / max(opacity, 0.001)) * 2.0, 0.0, 1.0);
  diffuseColor.a = opacity;
  float stK = 0.0;
  ${streamGlsl('vWPos', 'uGemT * uGemOn', STREAM_RECTS.map((r) => `(vMapUv.x > ${r[0].toFixed(6)} && vMapUv.x < ${r[2].toFixed(6)} && vMapUv.y > ${r[1].toFixed(6)} && vMapUv.y < ${r[3].toFixed(6)})`).join(' || '))}`;

export const GEM_EMISSIVE_GLSL = `#include <emissivemap_fragment>
  if (gemM > 0.01) {
    totalEmissiveRadiance += diffuseColor.rgb * (gemM + 0.9 * max(0.0, gemM - ${f(LAMP_SHARE)})) * uGemHeart; // over a lamp's share: a precious block's own light
    vec2 gemT = fract(vMapUv * vec2(${f(2 * ATLAS_PAIRS)}, ${f(ATLAS_ROWS)}));
    vec2 gemQ = (clamp((gemT - ${f(ATLAS_INSET)}) / ${f(1 - 2 * ATLAS_INSET)}, 0.0, 0.999) * 32.0);
    vec3 gemC = floor(vWPos + 0.001);
    float gemP = fract(sin(dot(gemC, vec3(12.9898, 78.233, 37.719))) * 43758.5453) * ${f(LAND_SHIMMER.periodS)};
    float gemU = mod(uGemT + gemP, ${f(LAND_SHIMMER.periodS)});
    float gemPos = gemU < ${f(LAND_SHIMMER.sweepS)} ? ${f(BAND_FROM)} + gemU / ${f(LAND_SHIMMER.sweepS)} * ${f(BAND_TO - BAND_FROM)} : ${f(BAND_OFF)};
    float gemD = gemQ.x + (31.0 - gemQ.y) - gemPos;
    float gemB = smoothstep(3.2, 0.4, abs(gemD - 1.0)) * (1.0 - stK); // a soft band on the painted faces (falling water has its own light)
    float gemL = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    totalEmissiveRadiance += vec3(uGemOn * ${f(LAND_SHIMMER.amp)} * gemB * (0.35 + 0.65 * gemL));
  }`;

/** Adds the gem chunks to a realm material's shader (call inside its onBeforeCompile, after the cut-away added vWPos). */
export function addGemChunks(sh: { uniforms: Record<string, THREE.IUniform>; fragmentShader: string }, u: GemUniforms): void {
  Object.assign(sh.uniforms, u);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uGemT;\nuniform float uGemOn;\nuniform float uGemHeart;\n' + STREAM_FN)
    .replace('#include <map_fragment>', GEM_MAP_GLSL)
    .replace('#include <emissivemap_fragment>', GEM_EMISSIVE_GLSL);
}
