// NATURE + VILLAGE KIT 1: THE PAINT (owner 22 Dec: "town, forest, paths, style"). Baked low-poly things (houses, stalls, trees, walls) were
// flat one-colour faces. This gives them a PAINTED surface without a triangle or a draw call: seven small tiling patterns (planks, stone, roof
// tiles, thatch, plaster, leaves, brick) in ONE texture array, drawn here in code. A baked vertex carries the number of its pattern (attribute `pat`,
// 0 = plain); the shader lays the pattern in world size on the face (so nothing is ever stretched) and multiplies it with the vertex colour.
// On top: a soft dark FOOT (things sit on the ground), and two ways to keep the view clear with a free camera:
// - the PEEPHOLE: whatever stands between the camera and the player opens in a soft dotted round hole (any tree, wall or roof);
// - the NEAR CUT: the castle side sinks to a low wall while the camera looks at the town from behind it, like a room's near wall.
// Use natureMaterial() for any baked mesh (bakeParts writes `pat`); the land and the woodland can use the same. No rules here.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

export const PAT = { none: 0, planks: 1, stone: 2, tiles: 3, thatch: 4, plaster: 5, leaves: 6, brick: 7 } as const;
export type Pattern = keyof typeof PAT;

const N = 64;
const LAYERS = 8;
/** How many times a pattern repeats per world unit. */
const SCALE: readonly number[] = [1, 0.8, 0.62, 0.8, 0.75, 0.5, 0.62, 0.9];

const rnd = (a: number, b: number, c = 0): number => {
  let h = Math.imul(a + 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 77, 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  return ((h ^ (h >>> 12)) >>> 0) / 4294967296;
};

/** The value of a pattern at a texel: 1 = the plain vertex colour, below = darker, above = lighter. All tile on N x N. Pure. */
export function patternAt(layer: number, x: number, y: number): number {
  switch (layer) {
    case PAT.planks: {
      // Four boards up and down, each its own shade, long grain lines, a dark seam, now and then a knot.
      const b = Math.floor(x / 16);
      const u = x % 16;
      const joint = (b * 23 + 9) % N;
      if (u === 0) return 0.55;
      if (u === 1) return 1.12;
      if (y === joint) return 0.62;
      const grain = rnd(u >> 1, b, Math.floor(y / 21)) > 0.72 ? 0.86 : 1;
      const knot = Math.hypot(u - 8, y - ((b * 29 + 40) % N)) < 2.4 ? 0.72 : 1;
      return (0.9 + rnd(b, 5) * 0.2) * grain * knot;
    }
    case PAT.stone: {
      // Fieldstone: five courses of rough stones with soft corners, wide dark joints, a lit top.
      const course = Math.floor(y / 13) % 5;
      const h = course === 4 ? 12 : 13;
      const v = y - course * 13;
      const off = [0, 9, 4, 14, 7][course]!;
      const cuts = [0, 18, 33, 47].map((c, i) => c + Math.floor(rnd(i, course, 3) * 6) - 2);
      const xx = (x + off) % N;
      let i = cuts.length - 1;
      while (i > 0 && xx < cuts[i]!) i--;
      const a = xx < cuts[0]! ? cuts[3]! - N : cuts[i]!;
      const e = xx < cuts[0]! ? cuts[0]! : i === 3 ? cuts[0]! + N : cuts[i + 1]!;
      const u = xx - a;
      const w = e - a;
      const edge = Math.min(u, w - 1 - u, v, h - 1 - v);
      const corner = Math.min(u, w - 1 - u) + Math.min(v, h - 1 - v);
      if (edge < 1 || corner < 3) return 0.56;
      const id = xx < cuts[0]! ? 3 : i;
      const t = 0.88 + rnd(id, course, 9) * 0.26;
      if (v >= h - 3) return t * 1.12; // v runs up: the top of the stone catches the light
      if (v < 3) return t * 0.86;
      return t * (rnd(x >> 1, y >> 1, 4) > 0.86 ? 0.92 : 1);
    }
    case PAT.tiles: {
      // Rows of rounded tiles, each row half a tile on; the lower edge casts a dark line on the row under it.
      const row = Math.floor(y / 16);
      const v = y % 16;
      const xx = (x + (row % 2) * 8) % N;
      const k = Math.floor(xx / 16);
      const u = xx % 16;
      const round = 3.2 * Math.pow(Math.abs(u - 7.5) / 7.5, 3); // the tile's round lower lip
      if (v < round + 1) return 0.5;
      if (v < round + 3) return 1.2;
      if (u === 0) return 0.66;
      return (0.86 + rnd(k, row, 12) * 0.28) * (1.04 - v * 0.012);
    }
    case PAT.thatch: {
      // Long straws in thick layers: a dark ragged edge under every layer.
      const row = Math.floor(y / 32);
      const v = (y % 32) - Math.floor(rnd(x >> 1, row, 21) * 5);
      if (v < 1) return 0.62;
      if (v < 4) return 1.16;
      return 0.8 + rnd(x, Math.floor((y + (x % 5) * 3) / 9), 22) * 0.36;
    }
    case PAT.plaster: {
      // Hand-smoothed lime: big soft patches and a few scratches.
      const s = Math.sin((x / N) * 6.283 * 2 + Math.sin((y / N) * 6.283) * 2) + Math.sin((y / N) * 6.283 * 3 + 1.3);
      const chip = rnd(x >> 2, y >> 1, 31) > 0.965 ? 0.88 : 1;
      return (1 + s * 0.028) * chip;
    }
    case PAT.leaves: {
      // Clumps of leaves: overlapping scallops with a light upper edge and a dark gap.
      const row = Math.floor(y / 8);
      const xx = (x + (row % 2) * 6 + Math.floor(rnd(row, 1, 41) * 5)) % N;
      const k = Math.floor(xx / 10.7);
      const u = (xx % 10.7) - 5.3;
      const v = y % 8;
      const lip = Math.abs(u) * 0.62;
      if (v < lip - 0.4) return 0.72;
      if (rnd(k, row, 42) > 0.8) return 1.28;
      return v > 5 ? 1.14 : 0.92 + rnd(k, row, 43) * 0.14;
    }
    case PAT.brick: {
      const row = Math.floor(y / 8);
      const xx = (x + (row % 2) * 8) % N;
      if (y % 8 === 0 || xx % 16 === 0) return 0.6;
      return 0.86 + rnd(Math.floor(xx / 16), row, 51) * 0.3;
    }
    default:
      return 1;
  }
}

let tex: THREE.DataArrayTexture | null = null;
/** The one pattern texture (64 x 64 x 8, one channel: value / 2). Shared by every nature material; never freed. */
export function patternTexture(): THREE.DataArrayTexture {
  if (tex) return tex;
  const data = new Uint8Array(N * N * LAYERS);
  for (let l = 0; l < LAYERS; l++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) data[l * N * N + y * N + x] = Math.max(0, Math.min(255, Math.round(patternAt(l, x, y) * 127.5)));
  tex = new THREE.DataArrayTexture(data, N, N, LAYERS);
  tex.format = THREE.RedFormat;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

/** What a plain palette colour is made of when the builder says nothing: browns are planks, greys are stone. */
const BY_COLOUR: Readonly<Partial<Record<PaletteName, Pattern>>> = { oak: 'planks', walnut: 'planks', tan: 'planks', silver: 'stone', steel: 'stone', slate: 'stone' };
let lookup: Map<number, number> | null = null;
export function patternOfColour(c: THREE.Color): number {
  lookup ??= new Map((Object.keys(BY_COLOUR) as PaletteName[]).map((k) => [new THREE.Color(hex(k)).getHex(), PAT[BY_COLOUR[k]!]] as const));
  return lookup.get(c.getHex()) ?? 0;
}

/** Marks a template mesh (and what hangs under it) with a pattern for the bake. Returns the object for chaining. */
export function painted<T extends THREE.Object3D>(o: T, p: Pattern): T {
  o.traverse((c) => void (c.userData.pat = PAT[p]));
  return o;
}

/** The view of this frame, shared by every nature material: who must stay in sight, and how low the castle side stands. */
const view = {
  uPeep: { value: new THREE.Vector4(0, 0, 0, 0) },
  uCut: { value: 99 },
  /** The hole's edge: whole inside x, closed outside y (world units). */
  uRim: { value: new THREE.Vector2(1.35, 2.5) },
};
/**
 * The player's place (world units); null closes the peephole. `open` 0..1 = how far it stands open (a place that only opens it while you are
 * really hidden lets it grow and close), `clean` = a small hole with a clean edge instead of the wide dotted one.
 */
export function setPeephole(at: { x: number; y?: number; z: number } | null, open = 1, clean = false): void {
  if (at) view.uPeep.value.set(at.x, at.y ?? 0.8, at.z, open);
  else view.uPeep.value.w = 0;
  if (clean) view.uRim.value.set(1.3, 1.302);
  else view.uRim.value.set(1.35, 2.5);
}
/** The height the north (castle) side is cut at (world units); 99 = whole. */
export function setNearCut(h: number): void {
  view.uCut.value = h;
}
export const nearCut = (): number => view.uCut.value;

/* The cut takes z < 1 (the castle wall and its front), and by the gate (x 24) the braziers a step farther out. */
export interface NatureMaterialOpts {
  /** Opens round the player (default true). */
  peep?: boolean;
  /** Stands on the castle side: takes part in the near cut (default false). */
  cut?: boolean;
}

/** A vertex-coloured, painted material for baked meshes. `Material.clone()` loses the paint: call this again for another copy (the program is shared). */
export function natureMaterial(o: NatureMaterialOpts = {}): THREE.MeshStandardMaterial {
  const peep = o.peep !== false;
  const cut = o.cut === true;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uPat = { value: patternTexture() };
    s.uniforms.uPeep = view.uPeep;
    s.uniforms.uCut = view.uCut;
    s.uniforms.uRim = view.uRim;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float pat;\nvarying float vPat;\nvarying vec3 vNatP;\nvarying vec3 vNatN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPat = pat;
        #ifdef USE_INSTANCING
          mat4 natM = modelMatrix * instanceMatrix;
        #else
          mat4 natM = modelMatrix;
        #endif
        vNatP = (natM * vec4(position, 1.0)).xyz;
        vNatN = mat3(natM) * normal;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray uPat;
        uniform vec4 uPeep;
        uniform float uCut;
        uniform vec2 uRim;
        varying float vPat;
        varying vec3 vNatP;
        varying vec3 vNatN;
        float natDither(vec2 p) {
          return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${cut ? 'if ((vNatP.z < 1.0 || (vNatP.z < 2.2 && vNatP.y > 1.3 && abs(vNatP.x - 24.0) < 6.0)) && vNatP.y > (vNatP.z < -1.3 ? uCut - 0.65 : uCut)) discard;' : ''}
        ${peep ? `if (uPeep.w > 0.02 && vNatP.y > 0.5) {
          vec3 natA = (viewMatrix * vec4(uPeep.xyz, 1.0)).xyz;
          vec3 natV = -vViewPosition;
          if (natV.z - natA.z > 1.1) {
            float natR = smoothstep(uRim.x * uPeep.w, uRim.y * uPeep.w, length((natV.xy - natA.xy) * vec2(1.0, 0.85)));
            if (natR < 1.0 && natR <= natDither(floor(gl_FragCoord.xy * 0.5)) + 0.02) discard;
          }
        }` : ''}
        {
          int natL = int(vPat + 0.5);
          if (natL > 0) {
            vec3 natN = normalize(vNatN);
            vec2 natUv;
            if (natL == 6) natUv = vec2(vNatP.x + vNatP.z * 0.6, vNatP.y + (vNatP.x - vNatP.z) * 0.35);
            else if (abs(natN.y) > 0.94) natUv = vNatP.xz;
            else {
              vec3 natU = normalize(vec3(natN.z, 0.0, -natN.x));
              natUv = vec2(dot(vNatP, natU), dot(vNatP, cross(natN, natU)));
            }
            float natK = natL == 1 ? ${SCALE[1]!.toFixed(2)} : natL == 2 ? ${SCALE[2]!.toFixed(2)} : natL == 3 ? ${SCALE[3]!.toFixed(2)} : natL == 4 ? ${SCALE[4]!.toFixed(2)} : natL == 5 ? ${SCALE[5]!.toFixed(2)} : natL == 6 ? ${SCALE[6]!.toFixed(2)} : ${SCALE[7]!.toFixed(2)};
            diffuseColor.rgb *= texture(uPat, vec3(natUv * natK, float(natL))).r * 2.0;
          }
          diffuseColor.rgb *= mix(0.66, 1.0, smoothstep(0.0, 0.5, vNatP.y + max(0.0, vNatN.y) * 0.5));
        }`);
  };
  m.customProgramCacheKey = () => `nature2:${peep ? 1 : 0}${cut ? 1 : 0}`;
  return m;
}
