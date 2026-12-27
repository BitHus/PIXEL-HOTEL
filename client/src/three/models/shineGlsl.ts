// The drawing side of models/shine.ts (apart, so that finish.ts can read it without a circle of imports).
/** The numbers of the polished materials, after the eight layers of the finish pattern. */
export const SHINE = { pearl: 8, gold: 9, silver: 10, glass: 11, gem: 12 } as const;

/**
 * lit = the colour with the light of the room on it, col = without, n / v / up = seen from the camera. The highlight always sits at the upper left of
 * the camera, like the light in our pictures. About 45 sums a pixel, only on the polished parts.
 */
export const SHINE_GLSL = `
      vec3 finShine(float kind, vec3 lit, vec3 col, vec3 n, vec3 v, vec3 up) {
        vec3 e = min(lit / max(col, vec3(0.05)), vec3(1.7)); // how much light falls here
        vec3 l = normalize(vec3(-0.45, 0.0, 0.42) + up * 0.7);
        vec3 r = reflect(-v, n);
        float s = dot(n, l);
        float h = max(dot(r, l), 0.0);
        float f = 1.0 - clamp(dot(n, v), 0.0, 1.0);
        float spot = smoothstep(0.93, 0.975, h);
        if (kind == 8.0) {
          // Pearl: a deep soft white, rose towards the light, blue towards the shadow, dark low down with a pale rim under it.
          e *= pow(max(dot(e, vec3(0.333)), 0.05), -0.3); // light goes into it and round it: softer shadows than on wood
          float day = smoothstep(-0.65, 0.5, s);
          vec3 body = mix(vec3(0.25, 0.33, 0.56), vec3(0.74, 0.77, 0.82), day);
          body += vec3(0.16, -0.05, 0.01) * smoothstep(0.0, 0.35, s) * (1.0 - smoothstep(0.35, 0.75, s));
          body += vec3(-0.10, 0.03, 0.15) * smoothstep(-0.7, -0.35, s) * (1.0 - smoothstep(-0.35, 0.05, s));
          body += vec3(0.24, 0.25, 0.28) * f * f * f;
          return e * (col * body + 0.22 * pow(h, 9.0)) + sqrt(e) * 1.4 * spot;
        }
        float ry = dot(r, up);
        if (kind < 10.5) {
          // Gold and silver mirror a bright sky, a dark horizon and a little of the floor.
          float sky = smoothstep(0.15, 0.95, ry);
          float band = smoothstep(-0.55, -0.05, ry) * (1.0 - smoothstep(-0.05, 0.35, ry));
          float ground = smoothstep(-0.4, -1.0, ry);
          vec3 c = lit * (0.86 + 1.15 * sky * sky - 0.48 * band + 0.3 * ground);
          return c + e * mix(col, vec3(1.0), 0.45) * 0.16 * pow(h, 8.0) + sqrt(e) * mix(col, vec3(1.0), 0.6) * 0.7 * spot;
        }
        // Glass and gems: the light goes in at the top left and lights up the far side.
        float out2 = 0.5 - 0.5 * s;
        vec3 g = lit * (0.55 + 1.1 * out2 * out2) + e * mix(col, vec3(1.0), 0.4) * 0.3 * f * f;
        return g + e * (kind == 12.0 ? 0.35 * smoothstep(0.45, 0.85, h) : 0.1 * pow(h, 6.0)) * mix(col, vec3(1.0), 0.5) + sqrt(e) * 0.9 * spot;
      }`;
