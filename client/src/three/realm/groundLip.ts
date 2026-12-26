// GROUND BLOCKS (26 Dec, owner: where you build it must stay blocks): how the kinds of ground meet on buildable land. Snow, grass, path, sand
// and heath each fill whole cells of the block grid, with straight edges and a small soft bevel; the cell itself decides, never the point.
// Colour and light only: no triangles, nothing to edit, a dug or placed block simply redraws its own cell. The mesher (realmMeshCore.ts
// groundMark) tells which neighbours lie over a top face; realmChunks.ts pastes this text. Places where nobody builds (beach, woods, town)
// do not use this file: they keep their round shapes (fx/groundPaint.ts).
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { kindColors } from './realmLooks.ts';
import { PATH_BEND, PATH_HALF } from '../fx/groundPaint.ts';
import { LAY_GRASS, LAY_MOSS } from './realmMeshCore.ts';

/** The plain middle of the ground tile (238 of 255, linear): a colour written in the shader must match a drawn one. */
const PLAIN = new THREE.Color('rgb(238,238,238)').r;

const glsl = (c: readonly number[]): string => `vec3(${c.map((v) => v.toFixed(4)).join(', ')})`;
const pal = (a: PaletteName, b: PaletteName, t: number, k = 1): string => glsl(new THREE.Color(hex(a)).lerp(new THREE.Color(hex(b)), t).toArray().map((v) => v * k));
const turf = (kind: string): string => glsl(kindColors(kind).top.map((v) => v * PLAIN));

/** Needs GROUND_PAINT_GLSL and the uniforms uPathA, uPathB, uThaw before it. */
export const GROUND_LIP_GLSL = `
/** Below 0 = the trodden path runs over the cell with middle c. */
float pathAt(vec2 c) { return min(windD(c, uPathA, ${PATH_BEND.toFixed(2)}), windD(c, uPathB, ${PATH_BEND.toFixed(2)})) - ${PATH_HALF.toFixed(2)}; }
/** Is that cell under the winter's blanket? Round the arrival point and beside the path most of it has melted. Never on the path. */
bool snowAt(vec2 c) {
  float path = pathAt(c);
  if (path < 0.0) return false;
  float thaw = uThaw.w > 0.0 ? 1.0 - smoothstep(uThaw.z, uThaw.w, distance(c, uThaw.xy)) : 0.0;
  return gNoise(c * 0.23 + 41.0) * 0.65 + gNoise(c * 0.7 + 5.0) * 0.35 + 0.13 * thaw + 0.10 * (1.0 - smoothstep(0.05, 1.75, path)) < 0.65;
}
/** The small soft bevel of a block edge, e blocks away on the side o. */
vec3 bevel(vec2 e, vec2 o) {
  vec2 q = 1.0 - clamp(e / 0.1, 0.0, 1.0);
  q *= q;
  return vec3(o.x * q.x, 0.0, o.y * q.y);
}
vec3 turfColour(int lay) { return lay == ${LAY_GRASS} ? ${turf('grass')} : lay == ${LAY_MOSS} ? ${turf('t:moss')} : ${turf('t:heath')}; }
/** Distance to the sides (bits of m, order AROUND in realmMeshCore.ts) where a higher kind of ground lies. */
float layD(int m, vec2 c) {
  return min(min((m & 2) != 0 ? c.y : 9.0, (m & 8) != 0 ? c.x : 9.0), min((m & 16) != 0 ? 1.0 - c.x : 9.0, (m & 64) != 0 ? 1.0 - c.y : 9.0));
}
/** Trodden earth with round stones in it (each inside its own cell), \`e\` blocks from the edge of what lies beside it. \`lean\` gets the stones' rounding. */
vec3 earthPaint(vec2 p, float e, inout vec3 lean) {
  vec3 earth = mix(${pal('tan', 'slate', 0.2, 0.74)}, ${pal('sand', 'steel', 0.25, 0.76)}, smoothstep(0.0, 0.2, e));
  earth *= 0.92 + 0.12 * smoothstep(0.42, 0.58, gNoise(p * 1.6 + 31.0)) + 0.07 * step(0.72, gNoise(p * 6.0));
  for (int i = 0; i < 2; i++) {
    float s = i == 0 ? 1.0 : 0.5;
    vec2 q = p / s + float(i) * 17.0;
    vec2 c = floor(q);
    float h = gHash(c + 3.0);
    if (h < (i == 0 ? 0.5 : 0.66)) continue;
    vec2 o = fract(q) - 0.5 - (vec2(gHash(c + 11.0), gHash(c + 23.0)) - 0.5) * 0.4;
    float a = gHash(c + 37.0) * 3.1416;
    o = vec2(o.x * cos(a) + o.y * sin(a), (o.y * cos(a) - o.x * sin(a)) * 1.35);
    float r = 0.17 + 0.12 * gHash(c + 51.0);
    float l = length(o) / r;
    earth *= 1.0 - 0.34 * smoothstep(1.35, 0.95, l);
    float on = smoothstep(1.0, 0.9, l);
    earth = mix(earth, ${pal('steel', 'silver', 0.45, 0.92)} * (0.9 + 0.25 * gHash(c + 71.0)), on);
    vec2 w = vec2(o.x * cos(a) - o.y * sin(a), o.y * cos(a) + o.x * sin(a)) / r;
    lean += vec3(w.x, 0.0, w.y) * on * l * 0.55;
  }
  return earth * (1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.12, e)));
}
/** How far turf or snow hangs down over the side of a block. */
#define HEM 0.3
`;
