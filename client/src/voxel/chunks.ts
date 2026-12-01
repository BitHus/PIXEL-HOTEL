// VOXEL PROTOTYPE: the realm on screen as 16^3 chunk meshes (mesher.ts), one soft material for all solid blocks and one glowing lava
// material. A block change rebuilds only its chunk (and the neighbour chunk when it lies on the border). Both materials share the
// CUT-AWAY: fragments between the avatar and the camera (a soft-edged tube from the avatar's chest toward the camera) are not drawn.
import * as THREE from 'three';
import { PALETTE, PALETTE_NAMES, type PaletteName } from '@pixel-hotel/shared';
import { HAZE, REALM_TOY, SEAM } from '../three/blocks/heightReads.ts';
import { type BlockColors, CHUNK, meshChunk, type MeshArrays, type Rgb } from './mesher.ts';
import { R_BEDROCK as BEDROCK, R_DIRT as DIRT, R_GRASS as GRASS, R_LAVA as LAVA, type RealmGrid as Realm, R_STONE as STONE } from '@pixel-hotel/shared';

/** The cut-away tube radius (world units) and how far in front of the avatar it starts. */
export const CUT_RADIUS = 1.35;
export const CUT_START = 0.6;
/** Only what is higher than this above the feet is cut (a low wall in front stays: it hides only the legs). */
export const CUT_ABOVE = 1;

function rgb(n: PaletteName): Rgb {
  // THREE.Color reads a hex as sRGB and stores it in the linear working space (what vertex colours need).
  const c = new THREE.Color(PALETTE[PALETTE_NAMES.indexOf(n)]!);
  return [c.r, c.g, c.b];
}
function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Endesga 32 colours only (shared/palette.ts), softened by mixing two neighbours of a ramp. */
export const COLORS: Readonly<Record<number, BlockColors>> = {
  [GRASS]: { top: mix(rgb('lime'), rgb('cream'), 0.12 + REALM_TOY.topLift), side: mix(rgb('oak'), rgb('clay'), 0.35), sideTile: true },
  [DIRT]: { top: mix(rgb('oak'), rgb('sand'), 0.35 + REALM_TOY.topLift), side: mix(rgb('oak'), rgb('clay'), 0.35) },
  [STONE]: { top: mix(rgb('steel'), rgb('silver'), 0.25 + REALM_TOY.topLift), side: mix(rgb('steel'), rgb('slate'), 0.4) },
  [LAVA]: { top: rgb('orange'), side: rgb('red') },
  [BEDROCK]: { top: mix(rgb('slate'), rgb('night'), 0.4), side: mix(rgb('slate'), rgb('night'), 0.55) },
};

/** The block atlas (128 x 64). Left tile: a soft grey bevel (darker rim, faint light inner edge) tinted by the vertex colours, so each
 * block reads as a rounded candy cube. Right tile: the painted grass side (a wavy green fringe over earth, same bevel). */
function atlasTexture(): THREE.CanvasTexture {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s * 2;
  c.height = s;
  const g = c.getContext('2d')!;
  const img = g.createImageData(s * 2, s);
  const srgb = (v: Rgb): number[] => {
    const k = new THREE.Color(v[0], v[1], v[2]).convertLinearToSRGB();
    return [k.r * 255, k.g * 255, k.b * 255];
  };
  const grass = srgb(COLORS[GRASS]!.top);
  const grassDark = srgb(mix(rgb('lime'), rgb('green'), 0.55));
  const earth = srgb(COLORS[GRASS]!.side);
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s * 2; x++) {
      const lx = x % s;
      const e = Math.min(lx, y, s - 1 - lx, s - 1 - y) / s;
      const rim = e < 0.035 ? SEAM.rim : e < 0.09 ? SEAM.glint : 1;
      let col = [238, 238, 238];
      if (x >= s) {
        const fringe = 15 + 3.5 * Math.sin(lx * 0.55) + 2.5 * Math.sin(lx * 1.7 + 1);
        col = y < fringe - 2 ? grass : y < fringe ? grassDark : earth;
      }
      const i = (y * s * 2 + x) * 4;
      for (let ch = 0; ch < 3; ch++) img.data[i + ch] = Math.round(Math.min(255, col[ch]! * rim));
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function lavaTexture(): THREE.CanvasTexture {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  g.fillStyle = PALETTE[PALETTE_NAMES.indexOf('red')]!;
  g.fillRect(0, 0, s, s);
  let seed = 3;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    g.fillStyle = PALETTE[PALETTE_NAMES.indexOf(i % 3 === 0 ? 'butter' : i % 3 === 1 ? 'gold' : 'orange')]!;
    g.beginPath();
    g.arc(rnd() * s, rnd() * s, 2 + rnd() * 6, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export interface CutUniforms {
  uCut: { value: THREE.Vector3 };
  uCam: { value: THREE.Vector3 };
  uFeet: { value: number };
  uR: { value: number };
}

function withCut(m: THREE.Material, u: CutUniforms): void {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform vec3 uCut;\nuniform vec3 uCam;\nuniform float uFeet;\nuniform float uR;')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
  {
    vec3 cv = vWPos - uCut;
    float ct = dot(cv, uCam);
    if (ct > ${CUT_START.toFixed(2)} && vWPos.y > uFeet + ${(CUT_ABOVE + 0.02).toFixed(2)}) {
      float edge = uR - length(cv - uCam * ct);
      float dz = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      if (edge > 0.0 && (edge > 0.15 || dz < edge / 0.15)) discard;
    }
  }`,
      )
      // Depth haze (VS 17): what lies well below the feet fades toward the sky colour (same curve as heightReads belowHaze); the
      // distance part is scene.fog.
      .replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>
  #ifdef USE_FOG
  {
    float hk = clamp((uFeet - vWPos.y - ${HAZE.belowStart.toFixed(2)}) / ${HAZE.belowRange.toFixed(2)}, 0.0, 1.0);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, hk * hk * (3.0 - 2.0 * hk) * ${HAZE.belowMax.toFixed(2)});
  }
  #endif`,
      );
  };
}

export interface ChunkView {
  group: THREE.Group;
  cut: CutUniforms;
  /** A block changed at (x, y, z): its chunk (and a touching neighbour) is rebuilt. */
  changed(x: number, y: number, z: number): void;
  /** Rebuilds what changed (call once per frame). */
  flush(): void;
  /** Lava shimmer. */
  update(t: number): void;
  readonly meshCount: number;
}

export function createChunks(realm: Realm): ChunkView {
  const group = new THREE.Group();
  const cut: CutUniforms = { uCut: { value: new THREE.Vector3(0, -99, 0) }, uCam: { value: new THREE.Vector3(0, 1, 0) }, uFeet: { value: -99 }, uR: { value: CUT_RADIUS } };
  const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: atlasTexture(), roughness: 0.82, metalness: 0 });
  const lavaTex = lavaTexture();
  const lavaMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: lavaTex, emissive: new THREE.Color('#ff8a3a'), emissiveMap: lavaTex, emissiveIntensity: 1.2, roughness: 0.5 });
  withCut(solidMat, cut);
  withCut(lavaMat, cut);
  const nx = Math.ceil(realm.w / CHUNK);
  const ny = Math.ceil(realm.h / CHUNK);
  const nz = Math.ceil(realm.d / CHUNK);
  const meshes = new Map<number, { solid: THREE.Mesh | null; lava: THREE.Mesh | null }>();
  const dirty = new Set<number>();
  const key = (cx: number, cy: number, cz: number): number => (cy * nz + cz) * nx + cx;

  const toGeo = (a: MeshArrays, uvScale: number): THREE.BufferGeometry | null => {
    if (a.idx.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(a.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(a.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(a.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvScale === 1 ? a.uv : a.uv.map((v) => v * uvScale), 2));
    g.setIndex(a.idx);
    g.computeBoundingSphere();
    return g;
  };
  const place = (geo: THREE.BufferGeometry | null, m: THREE.Material, old: THREE.Mesh | null, lava: boolean): THREE.Mesh | null => {
    if (old) {
      old.geometry.dispose();
      group.remove(old);
    }
    if (!geo) return null;
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = !lava;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    return mesh;
  };
  const build = (k: number): void => {
    const cx = k % nx;
    const cz = Math.floor(k / nx) % nz;
    const cy = Math.floor(k / (nx * nz));
    const a = meshChunk(realm, cx, cy, cz, COLORS);
    const old = meshes.get(k) ?? { solid: null, lava: null };
    meshes.set(k, { solid: place(toGeo(a.solid, 1), solidMat, old.solid, false), lava: place(toGeo(a.lava, 0.5), lavaMat, old.lava, true) });
  };
  for (let cy = 0; cy < ny; cy++) for (let cz = 0; cz < nz; cz++) for (let cx = 0; cx < nx; cx++) build(key(cx, cy, cz));

  return {
    group,
    cut,
    changed(x, y, z) {
      const cx = Math.floor(x / CHUNK);
      const cy = Math.floor(y / CHUNK);
      const cz = Math.floor(z / CHUNK);
      dirty.add(key(cx, cy, cz));
      // A border block also changes the faces (and occlusion) of the chunk next to it.
      const add = (ax: number, ay: number, az: number): void => {
        if (ax >= 0 && ay >= 0 && az >= 0 && ax < nx && ay < ny && az < nz) dirty.add(key(ax, ay, az));
      };
      const lx = x - cx * CHUNK;
      const ly = y - cy * CHUNK;
      const lz = z - cz * CHUNK;
      if (lx === 0) add(cx - 1, cy, cz);
      if (lx === CHUNK - 1) add(cx + 1, cy, cz);
      if (ly === 0) add(cx, cy - 1, cz);
      if (ly === CHUNK - 1) add(cx, cy + 1, cz);
      if (lz === 0) add(cx, cy, cz - 1);
      if (lz === CHUNK - 1) add(cx, cy, cz + 1);
    },
    flush() {
      for (const k of dirty) build(k);
      dirty.clear();
    },
    update(t) {
      lavaTex.offset.set(Math.sin(t * 0.3) * 0.08, t * 0.03);
      lavaMat.emissiveIntensity = 1.1 + Math.sin(t * 2.1) * 0.15;
    },
    get meshCount() {
      return group.children.length;
    },
  };
}
