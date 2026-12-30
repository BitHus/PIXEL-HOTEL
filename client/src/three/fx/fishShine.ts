// RARE FISH LOOK RARE (30 Dec, owner): light on the scales themselves, so it shows in the hand, on the wall, in the tank and in the Book, from every side:
// - rare: here and there a scale glints; - ultra rare: a band of sea colours glides over it, with more glints;
// - legendary: a band of gold light glides from nose to tail and its scales twinkle gold.
// The light strengthens the fish's OWN colours (a brown boot stays brown, 30 Dec): it multiplies, only the glints are added.
// A few lines in the fish's own fragment shader: no light, no glow ball, no extra draw call. Look only. Reduced motion: the shine holds still.
import type * as THREE from 'three';
import { getCatchType, type Rank } from '@pixel-hotel/shared';

/** The rank's shine, or a legend's own: gold light would spoil the rainbow and the night sky. */
export type Shine = Rank | 'rainbow' | 'stars';
const OWN: Readonly<Record<string, Shine>> = { rainbow_wrasse: 'rainbow', nightsky_betta: 'stars' };
import { reducedMotion } from '../kit.ts';

/** One clock for every fish (small numbers: a phone's shader counts coarsely). */
const clock = { get value(): number { return reducedMotion() ? 1.7 : (performance.now() / 1000) % 600; } };

const SHINE: Readonly<Record<Exclude<Shine, 'common'>, string>> = {
  rare: 'outgoingLight += vec3(0.85, 0.95, 1.0) * fishGlint(0.86, 1.6) * 0.75;',
  ultra_rare: `vec3 sea = 0.5 + 0.5 * cos(6.2832 * (vFish.x * 0.9 + vFish.y * 1.6 - uShine * 0.16 + vec3(0.0, 0.36, 0.68)));
  float band = fract((vFish.x + vFish.y * 0.35) * 0.42 - uShine * 0.18);
  outgoingLight *= 1.0 + 0.9 * sea * smoothstep(0.36, 0.5, band) * (1.0 - smoothstep(0.5, 0.64, band));
  outgoingLight += mix(vec3(1.0), sea, 0.45) * fishGlint(0.76, 1.9) * 0.8;`,
  legendary: `float band = fract((vFish.x + vFish.y * 0.35) * 0.42 - uShine * 0.22);
  float gold = smoothstep(0.4, 0.5, band) * (1.0 - smoothstep(0.5, 0.6, band));
  outgoingLight = outgoingLight * (1.0 + 0.7 * gold) + vec3(1.0, 0.72, 0.24) * 0.06 * gold;
  outgoingLight += vec3(1.0, 0.88, 0.45) * fishGlint(0.62, 2.3) * 1.05;`,
  // The whole fish runs through the colours, tail to nose; its dark head (no colour of its own) stays dark.
  rainbow: `float hue = max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b);
  float full = smoothstep(0.12, 0.4, hue - min(min(outgoingLight.r, outgoingLight.g), outgoingLight.b));
  vec3 rgb = 0.5 + 0.5 * cos(6.2832 * (vFish.x * 0.75 + uShine * 0.18 + vec3(0.0, 0.67, 0.33)));
  outgoingLight = mix(outgoingLight, outgoingLight * 0.35 + rgb * (0.2 + 0.75 * hue), 0.7 * full);
  outgoingLight += rgb * fishGlint(0.7, 2.6) * 0.8;`,
  // Stars that twinkle, and a slow cloud of light.
  stars: `outgoingLight += vec3(0.42, 0.2, 0.62) * (0.1 + 0.16 * sin(vFish.x * 4.0 - uShine * 0.7));
  outgoingLight += vec3(0.86, 0.94, 1.0) * fishGlint(0.52, 1.5) * 1.3;`,
};
/** One scale = one cell of a slanted grid; each twinkles at its own moment. `few` = how rare a bright one is. */
const GLINT = `varying vec3 vFish;
uniform float uShine;
float fishGlint(float few, float pace) {
  vec2 q = vec2(vFish.x + vFish.y * 0.5, vFish.y - vFish.x * 0.5) * 11.0;
  vec2 cell = floor(q);
  vec2 in01 = abs(fract(q) - 0.5);
  float h = fract(sin(dot(cell, vec2(12.9898, 78.233)) + step(0.0, vFish.z) * 3.7) * 43758.5453);
  float on = step(few, h) * pow(max(0.0, sin(uShine * pace + h * 97.0)), 6.0);
  return on * (1.0 - smoothstep(0.12, 0.5, in01.x + in01.y));
}`;

/** Only a real species shines (the stand-in of a boot does not). */
export function shineRank(id: string): Shine {
  if (OWN[id]) return OWN[id];
  try {
    const t = getCatchType(id);
    return t.kind === 'fish' ? t.rank : 'common';
  } catch {
    return 'common';
  }
}

/** The shine of `rank` on a fish's material, on top of what it already does to its shader. A common fish stays as it is. */
export function fishShine<M extends THREE.Material>(mat: M, rank: Shine): M {
  if (rank === 'common') return mat;
  const before = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, renderer) => {
    before.call(mat, sh, renderer);
    sh.uniforms.uShine = clock;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFish;').replace('#include <begin_vertex>', 'vFish = position;\n#include <begin_vertex>');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${GLINT}`).replace('#include <opaque_fragment>', `${SHINE[rank]}\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `${key}|shine-${rank}`;
  return mat;
}
