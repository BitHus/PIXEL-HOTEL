// GEM BLOCKS 19 DEC: the SHIMMER of a rare+ gem block (gemLooks.ts): a 3-texel light band sweeps diagonally (top-left to bottom-right) over
// every face of the look's shared material, then rests; the prism changes the band colour every sweep (colour play). Pixel-crisp (the band
// steps whole texels of the 32 face). Cost: one small fragment addition on the look's existing material, no extra draw call, texture or
// triangle; every gem material shares ONE shader program (customProgramCacheKey). Reduced motion parks the band off the face.
import * as THREE from 'three';
import type { Rank } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import type { BlockLook } from './blockLooks.ts';
import { BAND_OFF, GEM_INNER_GLOW, shimmerBand, shimmerColor, shimmerSpec, type ShimmerSpec } from './gemLooks.ts';

const RANK_OF: Readonly<Record<BlockLook['rarity'], Rank>> = { none: 'common', sheen: 'rare', twinkle: 'ultra_rare', radiant: 'legendary' };

interface Shimmering {
  spec: ShimmerSpec;
  phase: number;
  pos: { value: number };
  col: { value: THREE.Color };
}

const live: Shimmering[] = [];

/** The band, added to the emissive light after the emissive map; 0 off the band. Light texels catch more of it (a reflection). */
const BAND_GLSL = `
#include <emissivemap_fragment>
#ifdef USE_MAP
  vec2 gemQ = floor(vMapUv * 32.0);
  float gemD = gemQ.x + (31.0 - gemQ.y) - uGemPos;
  float gemB = (gemD >= 0.0 && gemD < 2.0) ? 1.0 : ((gemD >= -1.0 && gemD < 3.0) ? 0.4 : 0.0);
  float gemL = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  totalEmissiveRadiance += uGemCol * gemB * (0.35 + 0.65 * gemL);
#endif
`;

/** Gives a look material the shimmer band when its look shimmers (no-op otherwise). `seed` spreads the phases of different looks. */
export function addGemShimmer(m: THREE.MeshStandardMaterial, look: BlockLook, seed = 0): void {
  if (!look.gem) return;
  if (look.glow === 0 && m.map) {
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
  m.customProgramCacheKey = () => 'gem-shimmer-1';
  live.push(s);
}

const tmp = new THREE.Color();

/** Moves every shimmer band to time t (s); reduced = parked off. Cheap: two uniform writes per gem look. */
export function updateGemShimmer(t: number, reduced: boolean): void {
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
