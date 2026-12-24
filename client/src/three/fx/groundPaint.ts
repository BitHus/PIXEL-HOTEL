// R22-PLACE GROUND PAINT (22 Dec): the reusable GLSL that turns a flat green floor into a meadow with a dirt path. Colour only (no texture, no
// geometry, no extra draw call): paste GROUND_PAINT_GLSL before main() of any lit material and call it on diffuseColor with the world xz:
//   vec3 meadowTone(vec2 p)                    a multiply on grass: deep, plain and sunny drifts with a crisp toon edge, a touch richer
//   float windD(vec2 p, vec4 seg, float bend)  distance to a path from seg.xy to seg.zw that WINDS (its two ends stay put)
//   vec3 dirtPath(vec3 ground, vec2 p, float d)  trodden earth over `ground`: a ragged grassy edge, a dark rim, wheel-worn middle, stones
//   float dirtK(vec2 p, float d)               how much path there is (0..1), to thin the snow or keep things off it
// Used by the land (realm/realmChunks.ts). Colours are Endesga 32 mixes.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

const v3 = (a: PaletteName, b: PaletteName, t: number): string => {
  const c = new THREE.Color(hex(a)).lerp(new THREE.Color(hex(b)), t);
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
};

/** Half the width of a path (blocks) and how far it swings to the side. */
export const PATH_HALF = 0.85;
export const PATH_BEND = 1.5;

export const GROUND_PAINT_GLSL = `
float gHash(vec2 p) { return fract(sin(dot(p, vec2(39.346, 11.135))) * 43758.5453); }
float gNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float gDrift(vec2 p) { return gNoise(p * 0.16) * 0.7 + gNoise(p * 0.55 + 17.0) * 0.3; }
vec3 meadowTone(vec2 p) {
  float n = gDrift(p);
  vec3 t = vec3(0.72, 0.92, 0.78);
  t *= mix(vec3(1.0), vec3(0.60, 0.81, 0.66), smoothstep(0.53, 0.56, n));
  t *= mix(vec3(1.0), vec3(0.80, 0.90, 0.94), smoothstep(0.64, 0.66, n));
  t *= mix(vec3(1.22, 1.08, 0.95), vec3(1.0), smoothstep(0.35, 0.38, n));
  return t;
}
float windD(vec2 p, vec4 s, float bend) {
  vec2 a = s.xy;
  vec2 d = s.zw - a;
  float l2 = dot(d, d);
  if (l2 < 0.0001) return 99.0;
  float l = sqrt(l2);
  float t = clamp(dot(p - a, d) / l2, 0.0, 1.0);
  vec2 side = vec2(-d.y, d.x) / l;
  float swing = sin(t * l * 0.42 + a.x) * bend * smoothstep(0.0, 0.25, t) * smoothstep(1.0, 0.75, t);
  return length(p - a - d * t - side * swing) * 0.93;
}
float dirtEdge(vec2 p, float d) { return d + (gNoise(p * 1.7) - 0.5) * 0.5 + (gNoise(p * 5.0 + 9.0) - 0.5) * 0.22; }
float dirtK(vec2 p, float d) { return 1.0 - smoothstep(${(PATH_HALF - 0.05).toFixed(2)}, ${(PATH_HALF + 0.02).toFixed(2)}, dirtEdge(p, d)); }
vec3 dirtPath(vec3 ground, vec2 p, float d) {
  if (d > ${(PATH_HALF + 0.6).toFixed(2)}) return ground;
  float e = dirtEdge(p, d);
  float k = 1.0 - smoothstep(${(PATH_HALF - 0.05).toFixed(2)}, ${(PATH_HALF + 0.02).toFixed(2)}, e);
  vec3 earth = mix(${v3('tan', 'slate', 0.2)} * 0.72, ${v3('sand', 'steel', 0.25)} * 0.8, smoothstep(0.62, 0.3, e));
  earth *= 0.93 + 0.14 * step(0.52, gNoise(p * 2.3 + 31.0));
  earth = mix(earth, ${v3('walnut', 'forest', 0.25)}, smoothstep(${(PATH_HALF - 0.2).toFixed(2)}, ${(PATH_HALF - 0.14).toFixed(2)}, e) * 0.55);
  // stones: at most one in every 0.55 block square, more of them along the edge
  vec2 q = p / 0.55;
  vec2 c = floor(q);
  float h = gHash(c + 3.0);
  vec2 o = fract(q) - 0.5 - (vec2(gHash(c + 11.0), gHash(c + 23.0)) - 0.5) * 0.4;
  o.x *= 0.75 + 0.5 * gHash(c + 37.0);
  float r = 0.13 + 0.13 * gHash(c + 51.0);
  float on = step(mix(0.86, 0.62, smoothstep(0.25, 0.7, e)), h);
  float shade = (1.0 - smoothstep(r, r + 0.05, length(o - vec2(0.05, 0.06)))) * on;
  float stone = (1.0 - smoothstep(r - 0.04, r, length(o))) * on;
  earth = mix(earth, ${v3('walnut', 'oak', 0.3)}, shade * 0.6);
  earth = mix(earth, mix(${v3('steel', 'silver', 0.35)}, ${v3('silver', 'cream', 0.4)}, smoothstep(0.02, -0.06, o.x + o.y)), stone);
  // the grass throws a soft shade on the ground beside the path
  vec3 g = ground * mix(1.0, 0.86, 1.0 - smoothstep(${(PATH_HALF + 0.02).toFixed(2)}, ${(PATH_HALF + 0.2).toFixed(2)}, e));
  return mix(g, earth, k);
}
`;
