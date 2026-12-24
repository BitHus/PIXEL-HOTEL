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
import { cobbleField, coursesField, CRISP_GLSL, type Field, flagsField, planksField, plasterField, turned } from '../fx/surfaceTiles.ts';
import { hex } from '../kit.ts';
import { leafTexture } from './foliage.ts';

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

const DRAWN = new Map<number, Field>();
/** SURFACES 24 DEC: boards, fieldstone, limewash, leaves and brick come from the shared tile painter (fx/surfaceTiles.ts); its row 0 is the top. */
function drawnTile(layer: number): Field {
  let f = DRAWN.get(layer);
  if (!f) {
    f = layer === PAT.planks ? turned(planksField(N, N, { board: 16, min: N, seam: 0.52, seed: 6 }))
      : layer === PAT.stone ? flagsField(N, N, 13, 16, 7, [0.9, 1, 1.07, 0.95], 0.56, 0.06)
      : layer === PAT.leaves ? cobbleField(N, N, 6, 8, 3, [0.94, 1, 1.1, 0.98], 0.82, 0.56)
      : layer === PAT.brick ? coursesField(N, N, 16, 8, { seed: 2, tones: [0.86, 1, 1.08, 0.94], gapV: 0.6 })
      : plasterField(N, N, 4, 0.045);
    DRAWN.set(layer, f);
  }
  return f;
}

/** The value of a pattern at a texel: 1 = the plain vertex colour, below = darker, above = lighter. All tile on N x N. y runs up. Pure. */
export function patternAt(layer: number, x: number, y: number): number {
  switch (layer) {
    case PAT.planks:
    case PAT.stone:
    case PAT.plaster:
    case PAT.leaves:
    case PAT.brick:
      return drawnTile(layer).v[(N - 1 - y) * N + x]!;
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
  tex.anisotropy = 4;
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
};
/** The player's place (world units); null closes the peephole. */
export function setPeephole(at: { x: number; y?: number; z: number } | null): void {
  if (at) view.uPeep.value.set(at.x, at.y ?? 0.8, at.z, 1);
  else view.uPeep.value.w = 0;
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
  /** The height its ground lies at (default 0): the soft dark foot starts there. */
  ground?: number;
}

/** A vertex-coloured, painted material for baked meshes. `Material.clone()` loses the paint: call this again for another copy (the program is shared). */
export function natureMaterial(o: NatureMaterialOpts = {}): THREE.MeshStandardMaterial {
  const peep = o.peep !== false;
  const cut = o.cut === true;
  const ground = o.ground ?? 0;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: leafTexture(), roughness: 0.9, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uPat = { value: patternTexture() };
    s.uniforms.uPeep = view.uPeep;
    s.uniforms.uCut = view.uCut;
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
        varying float vPat;
        varying vec3 vNatP;
        varying vec3 vNatN;
        ${CRISP_GLSL}
        float natDither(vec2 p) {
          return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${cut ? 'if ((vNatP.z < 1.0 || (vNatP.z < 2.2 && vNatP.y > 1.3 && abs(vNatP.x - 24.0) < 6.0)) && vNatP.y > (vNatP.z < -1.3 ? uCut - 0.65 : uCut)) discard;' : ''}
        ${peep ? `if (uPeep.w > 0.5 && vNatP.y > 0.5) {
          vec3 natA = (viewMatrix * vec4(uPeep.xyz, 1.0)).xyz;
          vec3 natV = -vViewPosition;
          if (natV.z - natA.z > 1.1) {
            float natR = smoothstep(1.75, 2.15, length((natV.xy - natA.xy) * vec2(1.0, 0.85)));
            if (natR < 1.0 && natR <= natDither(floor(gl_FragCoord.xy * 0.5)) + 0.02) discard; // < 1.0: past the rim 2 in 100 pixels stayed open (24 DEC: the speckles on roofs and trees)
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
              // A round tower's normal turns from pixel to pixel, which smeared its stones into stripes: walls use the nearest of eight ways.
              if (abs(natN.y) < 0.2) { float natA8 = floor(atan(natN.x, natN.z) / 0.785398 + 0.5) * 0.785398; natN = vec3(sin(natA8), 0.0, cos(natA8)); }
              vec3 natU = normalize(vec3(natN.z, 0.0, -natN.x));
              natUv = vec2(dot(vNatP, natU), dot(vNatP, cross(natN, natU)));
            }
            float natK = natL == 1 ? ${SCALE[1]!.toFixed(2)} : natL == 2 ? ${SCALE[2]!.toFixed(2)} : natL == 3 ? ${SCALE[3]!.toFixed(2)} : natL == 4 ? ${SCALE[4]!.toFixed(2)} : natL == 5 ? ${SCALE[5]!.toFixed(2)} : natL == 6 ? ${SCALE[6]!.toFixed(2)} : ${SCALE[7]!.toFixed(2)};
            diffuseColor.rgb = trueTone(diffuseColor.rgb, natL == 1 ? 0.18 : natL == 2 ? 0.45 : natL == 5 ? 0.3 : 0.0) * crispTile(uPat, natUv * natK, float(natL), 64.0).r * 2.0;
          }
          diffuseColor.rgb *= mix(0.66, 1.0, smoothstep(0.0, 0.5, vNatP.y${ground === 0 ? '' : ` + ${(-ground).toFixed(2)}`} + max(0.0, vNatN.y) * 0.5));
        }`);
  };
  m.customProgramCacheKey = () => `nature3:${peep ? 1 : 0}${cut ? 1 : 0}${ground === 0 ? '' : `:${ground}`}`;
  return m;
}

/** Unlit vertex colours (lantern glass, embers) that open round the player like natureMaterial: the glass hung in the air alone where its lantern was gone. */
export function peepGlowMaterial(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.uPeep = view.uPeep;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGone;\nvarying float vGone;\nvarying vec3 vPeepV;\nvarying float vPeepY;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGone = aGone;\nvPeepV = mvPosition.xyz;\nvPeepY = (modelMatrix * vec4(transformed, 1.0)).y;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uPeep;\nvarying float vGone;\nvarying vec3 vPeepV;\nvarying float vPeepY;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vGone > 0.0) {
          if (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy * 0.5), vec2(0.06711056, 0.00583715)))) < vGone - 0.001) discard;
        } else if (uPeep.w > 0.5 && vPeepY > 0.5) {
          vec3 peepA = (viewMatrix * vec4(uPeep.xyz, 1.0)).xyz;
          if (vPeepV.z - peepA.z > 1.1) {
            float peepR = smoothstep(1.75, 2.15, length((vPeepV.xy - peepA.xy) * vec2(1.0, 0.85)));
            if (peepR < 1.0 && peepR <= fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy * 0.5), vec2(0.06711056, 0.00583715)))) + 0.02) discard;
          }
        }`);
  };
  m.customProgramCacheKey = () => 'peepGlow3';
  return m;
}
