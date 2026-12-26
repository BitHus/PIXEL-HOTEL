// GROUND LIP (26 Dec, sheet landgrond.png): how one kind of ground lies over the next on the land. Snow on grass, turf on a path or on sand,
// turf over the edge of a step: always the same soft thick lip with round lumps, instead of a flat hard blot. Colour and light only (it leans
// the normal, so sun and evening light it by themselves): no triangles, nothing to edit, a dug or placed block simply redraws its own cell.
// The mesher (realmMeshCore.ts groundMark) tells the shader per top face which neighbours lie over it; realmChunks.ts pastes this text.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { kindColors } from './realmLooks.ts';
import { LAY_GRASS, LAY_HEATH, LAY_MOSS } from './realmMeshCore.ts';

/** Width (blocks) of the rounded edge where snow or turf lies over other ground. */
export const LIP_W = 0.34;
/** The plain middle of the ground tile (238 of 255, linear): a colour written in the shader must match a drawn one. */
const PLAIN = new THREE.Color('rgb(238,238,238)').r;

const glsl = (c: readonly number[]): string => `vec3(${c.map((v) => v.toFixed(4)).join(', ')})`;
const pal = (a: PaletteName, b: PaletteName, t: number, k = 1): string => glsl(new THREE.Color(hex(a)).lerp(new THREE.Color(hex(b)), t).toArray().map((v) => v * k));
const turf = (kind: string): string => glsl(kindColors(kind).top.map((v) => v * PLAIN));

/** Needs GROUND_PAINT_GLSL (gNoise, gHash) before it. */
export const GROUND_LIP_GLSL = `
#define LIP_W ${LIP_W.toFixed(2)}
/** The slope of f over the ground (per block), out of the screen: f must be smooth, p its world place. */
vec2 worldGrad(float f, vec2 p) {
  vec2 a = dFdx(p), b = dFdy(p);
  float det = a.x * b.y - a.y * b.x;
  if (abs(det) < 1e-9) return vec2(0.0);
  float fx = dFdx(f), fy = dFdy(f);
  return vec2(fx * b.y - fy * a.y, fy * a.x - fx * b.x) / det;
}
/** The lean of a lip \`d\` blocks in from its edge; \`o\` = the way out (unit). */
vec3 lipLean(float d, vec2 o) {
  float q = 1.0 - clamp(d / LIP_W, 0.0, 1.0);
  return vec3(o.x, 0.0, o.y) * q * q * step(0.0, d);
}
vec3 turfColour(int lay) { return lay == ${LAY_GRASS} ? ${turf('grass')} : lay == ${LAY_MOSS} ? ${turf('t:moss')} : ${turf('t:heath')}; }
/** Distance to the neighbours (bits of m, order BANK_AROUND in landBank.ts) that lie over this cell; yz = the way in to them. */
vec3 layD(int m, vec2 c) {
  vec3 r = vec3(0.75, 0.0, 0.0);
  for (int i = 0; i < 8; i++) {
    if ((m & (1 << i)) == 0) continue;
    int j = i < 4 ? i : i + 1;
    vec2 at = vec2(float(j % 3) - 1.0, float(j / 3) - 1.0);
    vec2 v = vec2(at.x < -0.5 ? -c.x : at.x > 0.5 ? 1.0 - c.x : 0.0, at.y < -0.5 ? -c.y : at.y > 0.5 ? 1.0 - c.y : 0.0);
    float d = length(v);
    vec3 n = vec3(d, v / max(d, 0.001));
    float h = clamp(0.5 + (r.x - d) / 0.44, 0.0, 1.0); // round in the inner corners
    r = mix(r, n, h) - vec3(0.22 * h * (1.0 - h), 0.0, 0.0);
  }
  return r;
}
/** Trodden earth with round stones in it, \`e\` blocks in from the edge of what lies over it. \`lean\` gets the stones' rounding. */
vec3 earthPaint(vec2 p, float e, inout vec3 lean) {
  vec3 earth = mix(${pal('tan', 'slate', 0.2, 0.74)}, ${pal('sand', 'steel', 0.25, 0.76)}, smoothstep(0.05, 0.5, e));
  earth *= 0.92 + 0.12 * smoothstep(0.42, 0.58, gNoise(p * 1.6 + 31.0)) + 0.07 * step(0.72, gNoise(p * 6.0));
  for (int i = 0; i < 2; i++) {
    float s = i == 0 ? 1.05 : 0.46;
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
  return earth * (1.0 - 0.42 * smoothstep(0.16, 0.0, e));
}
/** The hem of turf or snow over a step: x = blocks in from its lower edge, y = its length here, z = the lean along the wall. */
vec3 hem(float down, float s) {
  float ph = 3.14159 * (s * 1.45 + 0.22 * sin(s * 2.3 + 1.0));
  float l = 0.37 + 0.12 * sqrt(abs(sin(ph))) + 0.05 * gNoise(vec2(s * 0.8, 4.0));
  return vec3(l - down, l, -cos(ph) * sign(sin(ph)) * smoothstep(0.15, 0.4, down) * 0.5);
}
`;
