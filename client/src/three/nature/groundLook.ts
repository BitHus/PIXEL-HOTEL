// THE GROUND'S LOOK in the shader (28 Dec): meadow, trodden earth and lying snow, for ground that is only a few flat pieces: the tavern's yard and the
// castle's inner yard. Laid in world size (vNatP), so no triangle, no picture and no repeat. Used by materials of nature/paint3d.ts (vPat, vNatP).

/** Value noise `ySn` (put it before main). */
export const GROUND_NOISE = `
float ySn(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(dot(i, vec2(12.7, 31.1)), dot(i + vec2(1.0, 0.0), vec2(12.7, 31.1)), dot(i + vec2(0.0, 1.0), vec2(12.7, 31.1)), dot(i + 1.0, vec2(12.7, 31.1)))) * 437.58);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }`;

/**
 * THE MEADOW (28 Dec, audit: "one flat green with hard dark green shapes"): everything painted 'grass' gets sunny and deep patches, worn earth with small
 * stones, short blades, clover and daisies, laid in world size like the snow's drifts: no triangle, no picture, no repeat.
 */
export const GRASS_LOOK = `
if (vPat > 8.5 && vPat < 9.5) {
  vec2 q = vNatP.xz;
  float far = clamp(1.0 - length(fwidth(q)) * 9.0, 0.0, 1.0);
  float broad = ySn(q * 0.24 + 3.0) * 0.66 + ySn(q * 0.83 + 21.0) * 0.34;
  float fine = ySn(q * 3.1 + 7.0);
  diffuseColor.rgb *= mix(vec3(0.78, 0.86, 0.74), vec3(1.42, 1.2, 0.8), smoothstep(0.22, 0.76, broad + (fine - 0.5) * 0.16));
  float bare = ySn(q * 0.55 + 40.0) * 0.7 + ySn(q * 1.9 + 11.0) * 0.3;
  float earth = smoothstep(0.68, 0.78, bare + (fine - 0.5) * 0.12);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.17, 0.085) * (0.85 + fine * 0.4), earth * 0.72);
  vec2 g = q * vec2(5.2, 3.4);
  g.x += floor(g.y) * 0.43;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  vec4 r = fract(sin(vec4(dot(id, vec2(12.7, 31.1)), dot(id, vec2(26.9, 18.3)), dot(id, vec2(7.3, 45.7)), dot(id, vec2(39.1, 11.9)))) * 437.58);
  float lean = (r.y - 0.5) * 0.7;
  float w = 0.1 * (0.55 - f.y);
  float blade = smoothstep(0.035, 0.0, min(abs(f.x - lean * f.y), abs(f.x + 0.17 - (lean - 0.5) * f.y)) - w) * step(abs(f.y), 0.36) * step(0.52, r.x);
  diffuseColor.rgb *= 1.0 + blade * (r.z > 0.45 ? 0.42 : -0.3) * (1.0 - earth) * far;
  float bed = smoothstep(0.56, 0.66, ySn(q * 0.42 + 71.0));
  float d = length((f - (r.yz - 0.5) * 0.5) * vec2(0.65, 1.0));
  float bloom = step(0.68, r.w) * bed * (1.0 - earth) * far;
  diffuseColor.rgb = mix(diffuseColor.rgb, r.x > 0.62 ? vec3(0.86, 0.84, 0.74) : r.x > 0.34 ? vec3(0.74, 0.28, 0.42) : vec3(0.12, 0.36, 0.13), bloom * smoothstep(0.15, 0.09, d));
  float stone = step(0.8, r.w) * earth * smoothstep(0.2, 0.13, d) * far;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.39, 0.35) * (0.8 + r.x * 0.5), stone);
}
`;

/** Trodden EARTH ('earth'): damp and dry patches, two cart ruts to every path (they follow uv-less world x, so only for paths that run east), pebbles,
 * and a ragged darker edge is the caller's (a second piece under it). */
export const EARTH_LOOK = `
if (vPat > 9.5) {
  vec2 q = vNatP.xz;
  float fine = ySn(q * 3.4 + 5.0);
  float broad = ySn(q * vec2(0.45, 0.9) + 31.0);
  diffuseColor.rgb *= mix(0.72, 1.24, broad * 0.75 + fine * 0.25);
  float row = q.y + (ySn(vec2(q.x * 0.22, 2.0)) - 0.5) * 0.7;
  float rut = smoothstep(0.16, 0.05, abs(abs(row + 8.3) - 0.42) - 0.03 + (fine - 0.5) * 0.08);
  diffuseColor.rgb *= 1.0 - rut * 0.26;
  vec2 g = q * 3.1;
  g.x += floor(g.y) * 0.37;
  vec2 id = floor(g);
  vec4 r = fract(sin(vec4(dot(id, vec2(12.7, 31.1)), dot(id, vec2(26.9, 18.3)), dot(id, vec2(7.3, 45.7)), dot(id, vec2(39.1, 11.9)))) * 437.58);
  float d = length((fract(g) - 0.5 - (r.yz - 0.5) * 0.5) * vec2(0.8, 1.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.44, 0.41, 0.37) * (0.7 + r.w * 0.6), step(0.8, r.x) * smoothstep(0.2, 0.14, d));
}
`;

/** Lying SNOW ('snow'): long low wind drifts, a cool lee under each. */
export const DRIFT_LOOK = `
if (vPat > 7.5 && vPat < 8.5) {
  vec2 q = vNatP.xz * vec2(0.34, 0.5);
  float d = ySn(q + ySn(q * 0.6) * 1.6) - ySn(q + vec2(0.14, -0.15) + ySn((q + vec2(0.14, -0.15)) * 0.6) * 1.6);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.8, 0.87, 0.98), smoothstep(0.02, 0.12, -d)) * (1.0 + 0.06 * smoothstep(0.02, 0.1, d));
}
`;
