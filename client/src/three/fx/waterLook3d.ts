// WT1 ONE WATER LOOK (owner 7 Dec: "water deserves attention everywhere: make it look beautiful"). Every water surface of the game
// (your land's water chunks, the town's canal and fountain, the lakeside pond, the farm pond, the crypt puddles) uses THIS material:
// - a DEPTH TINT: light see-through teal at the bank, a fuller deep blue in the middle, in soft bands (the cosy block world's steps);
// - a SOFT SHORE: a white foam line that breathes along every bank and a faint second ring that laps in and out;
// - GENTLE MOVEMENT: a slow crossing shimmer, a caustic net of light lines over the shallows and drifting light streaks;
// - SPARKLE: small four-point glints that twinkle on and off at fixed spots (emissive, so they also catch the eye at night);
// - NIGHT: cooler and deeper, pale-blue foam, sparse silver moon glints and a faint glow so the water never turns into a black hole;
// - fountain kinds (falls, a sparkle ring, coins) for the town's fountain.
// All of it is worked out in ONE fragment pass of a MeshStandardMaterial from the world position and a few per-vertex numbers: no
// texture, no reflection or refraction pass, no render target (phone budget: the same draw calls as before). Under reduced motion the
// clock stands still (setCalm): everything is drawn, nothing moves.
// A place hands in only how ITS geometry tells the shader where the bank is (a short GLSL "site"): it must set wShore (blocks to the
// nearest bank; 9.0 = open water), wDeep (0 shallow .. 1 deep), and may set wStreak (0 .. 1: the drifting light streaks) and wKind (0 surface, 1 falling stream, 2 sparkle ring,
// 3 coin) and wShade (1 = a top face; less = a side face, which gets no foam or glints). Draws only, no rules.
import * as THREE from 'three';
import { type PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';

/** A water tone: shallow and deep colours (two palette names and a mix), see-through at the bank / in the deep, the streak colour. */
export interface WaterTone {
  shallow: readonly [PaletteName, PaletteName, number];
  deep: readonly [PaletteName, PaletteName, number];
  alpha: readonly [number, number];
  /** The glint and streak colour by day. */
  glint: readonly [PaletteName, PaletteName, number];
  /** Foam line width (blocks). */
  foam: number;
  /** How much the night darkens this water (the crypt is always dark: 0). */
  nightK: number;
}

/** The game's water tones (Endesga 32 mixes). 'clear' = every outdoor water; 'crypt' = still cold puddles under torchlight. */
export const WATER_TONES = {
  clear: { shallow: ['cyan', 'sky', 0.62], deep: ['navy', 'sky', 0.3], alpha: [0.6, 0.93], glint: ['white', 'cyan', 0.2], foam: 0.3, nightK: 1 },
  // LAND GROUND 26 DEC: the player's own land: clear blue-green water, no milk over the bed, a thin line along the stones.
  land: { shallow: ['navy', 'cyan', 0.3], deep: ['navy', 'cyan', 0.1], alpha: [0.78, 0.95], glint: ['white', 'cyan', 0.2], foam: 0.13, nightK: 1 },
  // VISUAL 18 DEC: a darker bank (the pale slate rim read as a grey hoop lying on the dark crypt floor; the puddles also thin their foam).
  crypt: { shallow: ['dusk', 'navy', 0.45], deep: ['night', 'navy', 0.35], alpha: [0.6, 0.92], glint: ['butter', 'white', 0.5], foam: 0.12, nightK: 0 },
} as const satisfies Record<string, WaterTone>;
export type WaterToneName = keyof typeof WATER_TONES;

/** How a place's geometry tells the shader where the bank is (see the file head). `key` names the site's shader program. */
export interface WaterSite {
  key: string;
  /** Vertex: attribute / varying declarations. */
  vDecl?: string;
  /** Vertex body: runs with `wp` (the world position before any wave) and may change `transformed` (a wave) and set varyings. */
  vBody?: string;
  /** Fragment: varying / uniform declarations. */
  fDecl?: string;
  /** Fragment: sets wShore, wDeep (and maybe wKind, wShade) from the varyings; vWaterPos (world) is there too. */
  fBody: string;
  /** Fragment, after the shared look (BIG-LAND-1b): may adjust diffuseColor / wGlow (t, the live clock, and p = vWaterPos.xz are set). */
  fAfter?: string;
  /** Extra uniforms the site's own GLSL reads (shared objects: the owner of the values keeps them live, e.g. the land's cut-away). */
  uniforms?: Record<string, THREE.IUniform>;
}

/** The vertex wave a site may use (uAmp is 0 under reduced motion). */
export const WATER_WAVE = { amp: 0.045, speed: 0.9 } as const;

/** The shared look (GLSL, inside a block where wShore, wDeep, wKind, wShade are set; writes diffuseColor and wGlow). */
export const WATER_LOOK_GLSL = `
    float t = uTime * uLive;
    vec2 p = vWaterPos.xz;
    if (wKind > 2.5) {
      // A coin on a basin floor: gold that catches the light now and then.
      float tw = sin(t * 2.1 + p.x * 13.1 + p.y * 7.7);
      diffuseColor.rgb = mix(vec3(0.72, 0.5, 0.2), vec3(1.0, 0.93, 0.55), smoothstep(0.1, 1.0, tw));
      diffuseColor.a = 0.8;
      wGlow += vec3(0.25, 0.18, 0.05) * smoothstep(0.7, 1.0, tw);
    } else if (wKind > 1.5) {
      // The sparkle ring where falls land: white flecks that twinkle in and out.
      // WT2: a soft few flecks over the same water, not a white crackle ring.
      float s = sin(p.x * 9.7 + t * 3.1) * sin(p.y * 8.3 - t * 2.6);
      float f = smoothstep(0.6, 0.98, s);
      vec3 ring = mix(uShallow, uDeep, 0.35);
      ring = mix(ring, ring * vec3(0.5, 0.62, 0.95), uNight * 0.45);
      diffuseColor.rgb = mix(ring, vec3(0.93, 0.97, 1.0), f * 0.6);
      diffuseColor.a = 0.1 + 0.45 * f;
      wGlow += vec3(0.3, 0.35, 0.4) * f * 0.3 * uNight;
    } else if (wKind > 0.5) {
      // A falling stream: WT2: the SAME water as the pool under it (its main colour) with soft paler streaks running down.
      float run = sin(vWaterPos.y * 13.0 + t * 8.0 + (p.x + p.y) * 17.0);
      vec3 fall = mix(uShallow, uDeep, 0.35) * 1.08;
      fall = mix(fall, fall * vec3(0.5, 0.62, 0.95), uNight * 0.45);
      diffuseColor.rgb = mix(fall, vec3(0.93, 0.97, 1.0), smoothstep(0.3, 1.0, run) * 0.35);
      diffuseColor.a = 0.82;
      wGlow += uShallow * 0.08 * uNight;
    } else {
      float top = step(0.99, wShade);
      // The depth tint: WT2 (owner 9 Dec, "strangely divided" water): one smooth fade, no bands (the old three half-steps read as stripes).
      float dp = smoothstep(0.0, 1.0, clamp(wDeep, 0.0, 1.0));
      vec3 col = mix(uShallow, uDeep, dp);
      float a = mix(uAlpha.x, uAlpha.y, dp);
      // A calm shimmer: two slow crossing waves.
      float w = sin(p.x * 2.7 + t * 0.6) * sin(p.y * 2.3 - t * 0.5);
      col *= 1.0 + w * 0.06;
      // The caustic net: wobbly light lines on the shallows (where you see the bed), quieter in the deep and at night.
      float cx = sin(p.x * 3.3 + sin(p.y * 2.1 + t * 0.7) * 1.4 + t * 0.3);
      float cz = sin(p.y * 3.1 + sin(p.x * 1.9 - t * 0.6) * 1.4 - t * 0.25);
      float net = 1.0 - min(abs(cx), abs(cz));
      // WT2: quieter (0.4 -> 0.14, streaks 0.22 -> 0.1): calm water, not a patchwork of light shapes.
      col = mix(col, uShallow * 1.3 + 0.06, smoothstep(0.9, 1.0, net) * (1.0 - dp) * 0.14 * (1.0 - uNight * 0.7) * top);
      // Slow soft light streaks drifting across (more over the deep).
      float s = sin(dot(p, vec2(0.9, 0.55)) * 3.4 + t * 0.55 + sin(p.y * 1.1 - t * 0.35) * 1.6);
      col = mix(col, uGlint, smoothstep(0.82, 0.97, s) * (0.35 + 0.65 * dp) * 0.1 * wStreak * top);
      // Night: cooler and deeper.
      col = mix(col, col * vec3(0.5, 0.62, 0.95), uNight * 0.45);
      col *= wShade;
      // The soft shore: a foam line that breathes and a faint second ring that laps in and out.
      float edge = uFoamW + 0.05 * sin(t * 1.6 + (p.x + p.y) * 3.1 * wWavy);
      float foam = (1.0 - smoothstep(0.03, edge, wShore)) * top;
      float lap = 0.5 + 0.5 * sin(t * 0.8 + (p.x - p.y) * 0.7 * wWavy);
      float ringAt = edge + 0.06 + 0.1 * lap;
      foam = max(foam, (1.0 - smoothstep(0.0, 0.045, abs(wShore - ringAt))) * 0.12 * top); // WT2: a faint second ring (was 0.35)
      vec3 fc = mix(vec3(0.93, 0.97, 1.0), vec3(0.6, 0.72, 0.92), uNight);
      col = mix(col, fc, foam * 0.85);
      a = mix(a, 0.96, foam);
      // Sparkle: a four-point glint at fixed spots (a few per block) that twinkles; sparser and silver at night.
      vec2 gp = p * 2.5;
      vec2 gc = floor(gp);
      float h = fract(sin(dot(gc, vec2(12.9898, 78.233))) * 43758.5453);
      vec2 l = fract(gp) - 0.5 - (vec2(fract(h * 7.13), fract(h * 3.71)) - 0.5) * 0.5;
      float star = max(step(abs(l.x), 0.022) * step(abs(l.y), 0.1), step(abs(l.y), 0.022) * step(abs(l.x), 0.1));
      float tw = pow(max(0.0, sin(t * 1.3 + h * 40.0)), 10.0);
      float g = star * tw * step(mix(0.72, 0.86, uNight), h) * top * (1.0 - foam) * smoothstep(0.15, 0.6, wShore);
      vec3 gcol = mix(uGlint * 1.25 + 0.1, vec3(0.78, 0.86, 1.0), uNight);
      col = mix(col, gcol, g);
      wGlow += gcol * g * mix(0.45, 0.8, uNight) + uDeep * uNight * uNightGlow * top + fc * foam * 0.12 * uNight;
      diffuseColor.rgb = col;
      diffuseColor.a = a;
    }`;

export interface WaterLook {
  readonly material: THREE.MeshStandardMaterial;
  /** The clock (s). */
  update(t: number): void;
  /** Reduced motion: the clock stands still and the vertex wave lies flat. */
  setCalm(calm: boolean): void;
  /** Night 0 (day) .. 1 (night); a boolean is 0 or 1. */
  setNight(n: number | boolean): void;
  dispose(): void;
}

const mixTone = (t: readonly [PaletteName, PaletteName, number]): THREE.Color => new THREE.Color(hex(t[0])).lerp(new THREE.Color(hex(t[1])), t[2]);

/** Marks a mesh as water (e2e and the WT1 cost tool find it by userData.water). */
export function tagWater<T extends THREE.Object3D>(o: T): T {
  o.userData.water = true;
  return o;
}

/** The shared water material for one site (see the file head). One per place; every mesh of that place may share it. */
export function createWaterLook(site: WaterSite, opts: { tone?: WaterToneName; calm?: boolean; side?: THREE.Side; wave?: number; foam?: number } = {}): WaterLook {
  const tone: WaterTone = WATER_TONES[opts.tone ?? 'clear'];
  const calm0 = opts.calm ?? prefersReducedMotion();
  const wave = opts.wave ?? 0;
  const u = {
    uTime: { value: 0 },
    uLive: { value: calm0 ? 0 : 1 },
    uAmp: { value: calm0 ? 0 : wave },
    uNight: { value: 0 },
    uNightGlow: { value: tone.nightK > 0 ? 0.1 : 0.04 },
    uShallow: { value: mixTone(tone.shallow) },
    uDeep: { value: mixTone(tone.deep) },
    uGlint: { value: mixTone(tone.glint) },
    uAlpha: { value: new THREE.Vector2(tone.alpha[0], tone.alpha[1]) },
    uFoamW: { value: opts.foam ?? tone.foam }, // WT2: a narrow water (the town canal, 2 wide) asks for a thinner line
  };
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 1,
    roughness: 0.35,
    metalness: 0,
    emissive: new THREE.Color(hex('navy')),
    emissiveIntensity: 0.12,
    depthWrite: false,
    side: opts.side ?? THREE.FrontSide,
  });
  material.name = `water-${site.key}`;
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, site.uniforms ?? {});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nuniform float uAmp;\nvarying vec3 vWaterPos;\n${site.vDecl ?? ''}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  {
    vec4 wp4 = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
    wp4 = instanceMatrix * wp4;
    #endif
    vec3 wp = (modelMatrix * wp4).xyz;
    ${site.vBody ?? ''}
    vWaterPos = wp;
  }`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uTime;\nuniform float uLive;\nuniform float uNight;\nuniform float uNightGlow;\nuniform vec3 uShallow;\nuniform vec3 uDeep;\nuniform vec3 uGlint;\nuniform vec2 uAlpha;\nuniform float uFoamW;\nvarying vec3 vWaterPos;\n${site.fDecl ?? ''}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  vec3 wGlow = vec3(0.0);
  {
    float wShore = 9.0;
    float wWavy = 1.0; // 0 = the foam runs in a straight line (the own land's square blocks)
    float wDeep = 0.5;
    float wKind = 0.0;
    float wShade = 1.0;
    float wStreak = 1.0;
    ${site.fBody}
    ${WATER_LOOK_GLSL}
    ${site.fAfter ?? ''}
  }`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += wGlow;');
  };
  // Every site has its own shader text: never let three share one program between two sites.
  material.customProgramCacheKey = () => `pb-water:${site.key}`;
  return {
    material,
    update(t) {
      u.uTime.value = t;
    },
    setCalm(calm) {
      u.uLive.value = calm ? 0 : 1;
      u.uAmp.value = calm ? 0 : wave;
    },
    setNight(n) {
      u.uNight.value = (typeof n === 'boolean' ? (n ? 1 : 0) : Math.max(0, Math.min(1, n))) * tone.nightK;
    },
    dispose() {
      material.dispose();
    },
  };
}

/** A soft round water surface as a fan: the middle vertex carries `r` (blocks to the bank), the rim 0, so the shader's wShore is the
 *  true distance to the rim. `wobble` (0..1) makes the rim an irregular pond / puddle outline (fixed by `seed`). Pure. */
export function waterBlob(x: number, y: number, z: number, rx: number, rz: number, sides = 14, wobble = 0, seed = 1): { pos: number[]; shore: number[]; idx: number[] } {
  const pos = [x, y, z];
  const shore = [Math.min(rx, rz)];
  const idx: number[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const k = 1 - wobble * 0.5 * (0.5 + 0.5 * Math.sin(a * 3 + seed * 1.7) * Math.cos(a * 2 - seed));
    pos.push(x + Math.sin(a) * rx * k, y, z + Math.cos(a) * rz * k);
    shore.push(0);
  }
  for (let i = 0; i < sides; i++) idx.push(0, 1 + i, 1 + ((i + 1) % sides));
  return { pos, shore, idx };
}
