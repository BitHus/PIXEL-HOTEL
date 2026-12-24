// GEM BLOCKS 19 DEC: the SHIMMER of a rare+ gem block (gemLooks.ts): a 3-texel light band sweeps diagonally (top-left to bottom-right) over
// every face of the look's shared material, then rests; the prism changes the band colour every sweep (colour play). Soft-edged, like the painted faces. Cost: one small fragment addition on the look's existing material, no extra draw call, texture or
// triangle; every gem material shares ONE shader program (customProgramCacheKey). Reduced motion parks the band off the face.
import * as THREE from 'three';
import type { Rank } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import type { BlockLook } from './blockLooks.ts';
import { STREAM_FN, streamGlsl } from '../realm/realmGems.ts';
import { BAND_OFF, GEM_INNER_GLOW, shimmerBand, shimmerColor, shimmerSpec, type ShimmerSpec } from './gemLooks.ts';
import { HEART_GLOW, heartPulse } from './gemHearts.ts';

const RANK_OF: Readonly<Record<BlockLook['rarity'], Rank>> = { none: 'common', sheen: 'rare', twinkle: 'ultra_rare', radiant: 'legendary' };

interface Shimmering {
  spec: ShimmerSpec;
  phase: number;
  pos: { value: number };
  col: { value: THREE.Color };
}

const live: Shimmering[] = [];
/** JEWEL HEARTS 19 DEC: the materials whose heart breathes (emissiveIntensity), with their phase. */
const hearts: { m: THREE.MeshStandardMaterial; phase: number }[] = [];

/** The band, added to the emissive light after the emissive map; 0 off the band. Light texels catch more of it (a reflection). */
const BAND_GLSL = `
#include <emissivemap_fragment>
#ifdef USE_MAP
  vec2 gemQ = vMapUv * 32.0;
  float gemD = gemQ.x + (31.0 - gemQ.y) - uGemPos;
  float gemB = smoothstep(3.2, 0.4, abs(gemD - 1.0));
  float gemL = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  totalEmissiveRadiance += uGemCol * gemB * (0.35 + 0.65 * gemL);
#endif
`;

/** Gives a look material the shimmer band when its look shimmers (no-op otherwise). `seed` spreads the phases of different looks. */
export function addGemShimmer(m: THREE.MeshStandardMaterial, look: BlockLook, seed = 0, glowMap?: THREE.Texture): void {
  if (!look.gem) return;
  if (look.heart && glowMap && look.glow === 0) {
    // JEWEL HEARTS 19 DEC: the heart glows in its own colours, a soft halo round it, the rest of the gem its faint inner glow (one baked
    // emissive map, blockTextures heartGlow); it breathes slowly (updateGemShimmer)
    m.emissive = new THREE.Color('#ffffff');
    m.emissiveMap = glowMap;
    m.emissiveIntensity = HEART_GLOW;
    hearts.push({ m, phase: (seed * 0.83) % 3 });
  } else if (look.glow === 0 && m.map) {
    // the inner glow (gemLooks GEM_INNER_GLOW): the face lights itself a little, so the shaded sides stay deep and saturated
    m.emissive = new THREE.Color('#ffffff');
    m.emissiveMap = m.map;
    m.emissiveIntensity = GEM_INNER_GLOW;
  }
  if (look.shimmer === 'none') return;
  const spec = shimmerSpec(look.gem, RANK_OF[look.rarity]);
  const s: Shimmering = { spec, phase: (seed * 1.37) % spec.periodS, pos: { value: BAND_OFF }, col: { value: new THREE.Color(0, 0, 0) } };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uGemPos = s.pos;
    shader.uniforms.uGemCol = s.col;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float uGemPos;\nuniform vec3 uGemCol;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', BAND_GLSL);
  };
  m.customProgramCacheKey = () => 'gem-shimmer-2';
  live.push(s);
}

const streamT = { value: 0 };
/** TIDESTONE in a room: its water runs like on the land (realm/realmGems.ts), over the whole stack, by place in the world. */
export function addStream(m: THREE.MeshStandardMaterial): void {
  const before = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    before.call(m, sh, r);
    sh.uniforms.uStreamT = streamT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStPos;').replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
    vStPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  #else
    vStPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
  #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vStPos;\nuniform float uStreamT;\n${STREAM_FN}`).replace('#include <map_fragment>', `#include <map_fragment>\n  ${streamGlsl('vStPos', 'uStreamT', 'true')}`);
  };
  m.customProgramCacheKey = () => `${key}:stream`;
}

const tmp = new THREE.Color();

/** Moves every shimmer band to time t (s); reduced = parked off. Cheap: two uniform writes per gem look. */
export function updateGemShimmer(t: number, reduced: boolean): void {
  streamT.value = reduced ? 0 : t;
  for (const h of hearts) h.m.emissiveIntensity = heartPulse(t, h.phase, reduced);
  for (const s of live) {
    s.pos.value = shimmerBand(s.spec, t, s.phase, reduced);
    if (s.pos.value === BAND_OFF) continue;
    tmp.set(hex(shimmerColor(s.spec, t, s.phase)));
    s.col.value.copy(tmp).multiplyScalar(s.spec.amp);
  }
}

/** How many looks shimmer (tests, budget). */
export function gemShimmerCount(): number {
  return live.length;
}
