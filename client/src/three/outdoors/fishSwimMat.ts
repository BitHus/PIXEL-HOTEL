// THE TAIL SWINGS (28 Dec; the swimming of Codex's fish-motion clips, on our own fish): the merged fish (head to -x) bends sideways, more
// towards the tail and a little later there. A vertex shader does it: one draw call per fish as before. Look only.
import * as THREE from 'three';
import { fishShine, type Shine } from '../fx/fishShine.ts';

/** How a kind swims: beats per second, how wide the tail goes (model units), how far the tail lags behind the head (radians). */
export interface SwimStyle { rate: number; wide: number; lag: number; glide?: boolean }
const STYLES: readonly [RegExp, SwimStyle][] = [
  [/eel|loach/, { rate: 0.8, wide: 0.17, lag: 4.4 }], // the wave runs through the whole body
  [/pike|gar$/, { rate: 0.7, wide: 0.17, lag: 1.5, glide: true }], // lies still, then beats
  [/catfish|sturgeon|barbel|stormwhisker/, { rate: 0.6, wide: 0.16, lag: 1 }],
  [/puffer|bootfish|cask_carp/, { rate: 1.7, wide: 0.115, lag: 0.7 }], // a stiff body: only the tail paddles
  [/swordfish/, { rate: 1, wide: 0.12, lag: 0.8, glide: true }],
  [/perch|bass|minnow|darter|dace|shiner/, { rate: 1.4, wide: 0.13, lag: 1 }],
];
const PLAIN: SwimStyle = { rate: 1, wide: 0.14, lag: 1.15 };
export const swimStyle = (id: string): SwimStyle => STYLES.find(([r]) => r.test(id))?.[1] ?? PLAIN;

/** The beat at time tS: the phase, and how wide it swings now (a pike swings only now and then). */
export function tailBeat(s: SwimStyle, tS: number): { phase: number; wide: number } {
  const phase = tS * s.rate * Math.PI * 2;
  return { phase, wide: s.wide * (s.glide ? 0.09 + 0.91 * (0.5 + 0.5 * Math.cos(phase / 3)) ** 2 : 1) };
}

/** The widest curve of a fish that turns (model units at the tail). */
export const TURN_BEND = 0.16;
/** The curve in a turn: `dyaw` = how far it turns in the next moment (radians); the body lies along the curve it swims. */
export const turnBend = (dyaw: number): number => Math.max(-1, Math.min(1, Math.atan2(Math.sin(dyaw), Math.cos(dyaw)) / 0.5)) * TURN_BEND;

/** How far sideways the shader below can push a point at `x`, at the widest beat in the sharpest turn (model units). Keep the two the same. */
export const swimSide = (s: SwimStyle, x: number): number => Math.max(0, Math.min(1, (x + 0.35) / 1.05)) ** 2 * (s.wide + TURN_BEND);
/** The farthest any point of a fish comes from its middle, seen from above, whatever it does (model units): in this circle it can turn freely. */
export function swimReach(s: SwimStyle, pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): number {
  let r = 0;
  for (let i = 0; i < pos.count; i++) r = Math.max(r, Math.hypot(pos.getX(i), Math.abs(pos.getZ(i)) + swimSide(s, pos.getX(i))));
  return r;
}

const VERTEX = `#include <begin_vertex>
  float along = clamp((transformed.x + 0.35) / 1.05, 0.0, 1.0);
  transformed.z += along * along * (uSwim.y * sin(uSwim.x - uSwim.z * along) + uSwim.w);`;

export interface SwimMat { mat: THREE.MeshBasicMaterial; swim: THREE.Vector4 }
/** Self-lit fish (vertex colours, and its own picture) with its own beat: swim = phase, width, lag, turn bend. All of one rank share one shader program. */
export function swimMat(map: THREE.Texture | null = null, rank: Shine = 'common'): SwimMat {
  const swim = new THREE.Vector4();
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, map });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSwim = { value: swim };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uSwim;').replace('#include <begin_vertex>', VERTEX);
  };
  mat.customProgramCacheKey = () => 'fish-swim1';
  return { mat: fishShine(mat, rank), swim };
}
