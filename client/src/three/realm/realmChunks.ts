// REALM CHUNKS (B1 S3; moved from the /voxel.html prototype chunks.ts): the realm on screen as COLUMN chunk meshes (realmMesher.ts:
// 16 x REALM_H x 16), ONE soft material with the block ATLAS for every solid block and one glowing lava material, so a 24 x 24 land is
// 4 + 4 draw calls (plus shadows). A block change rebuilds only its chunk (and the neighbour across a border, realmMesher touchedChunks).
// Both materials share the CUT-AWAY (B4 fade): fragments between the avatar and the camera (a soft-edged tube from the avatar's chest
// toward the camera) are not drawn, with a dithered edge.
import * as THREE from 'three';
import { PALETTE, PALETTE_NAMES, R_GRASS as GRASS, type RealmGrid as Realm } from '@pixel-hotel/shared';
import { HAZE, SEAM } from '../blocks/heightReads.ts';
import { BASE_COLORS, mix, rgb } from './realmLooks.ts';
import { createPondWater } from './pondWater3d.ts';
import { CHUNK, meshChunk, type MeshArrays, type MeshLook, type Rgb, touchedChunks } from './realmMesher.ts';

/** The cut-away tube radius (world units) and how far in front of the avatar it starts. */
export const CUT_RADIUS = 1.35;
export const CUT_START = 0.6;
/** Only what is higher than this above the feet is cut (a low wall in front stays: it hides only the legs). */
export const CUT_ABOVE = 1;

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
  const grass = srgb(BASE_COLORS[GRASS]!.top);
  const grassDark = srgb(mix(rgb('lime'), rgb('green'), 0.55));
  const earth = srgb(BASE_COLORS[GRASS]!.side);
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
  g.fillStyle = PALETTE[PALETTE_NAMES.indexOf('crimson')]!;
  g.fillRect(0, 0, s, s);
  let seed = 3;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    // Tester 2 Dec: butter blobs + strong glow read as a pale orange cloud. Now a dark crust with orange veins and a few gold sparks.
    g.fillStyle = PALETTE[PALETTE_NAMES.indexOf(i % 6 === 0 ? 'gold' : i % 3 === 1 ? 'walnut' : 'rust')]!;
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

export function withCut(m: THREE.Material, u: CutUniforms): void {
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
  /** A block changed at (x, y, z): its chunk (and a touching neighbour) is rebuilt on the next flush. */
  changed(x: number, y: number, z: number): void;
  /** This column chunk must be rebuilt on the next flush. */
  dirtyChunk(cx: number, cz: number): void;
  /** Rebuilds what changed (call once per frame); returns how many chunks were rebuilt. */
  flush(): number;
  /** Lava shimmer. */
  update(t: number): void;
  /** Frees the meshes, geometries and materials (leaving the realm). */
  dispose(): void;
  readonly meshCount: number;
  /** The longest single chunk rebuild so far (ms) and the last one (?stats). */
  readonly buildMs: { last: number; max: number };
}

export function createChunks(realm: Realm, look: MeshLook): ChunkView {
  const group = new THREE.Group();
  group.name = 'realmChunks';
  const cut: CutUniforms = { uCut: { value: new THREE.Vector3(0, -99, 0) }, uCam: { value: new THREE.Vector3(0, 1, 0) }, uFeet: { value: -99 }, uR: { value: CUT_RADIUS } };
  const atlas = atlasTexture();
  const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas, roughness: 0.82, metalness: 0 });
  const lavaTex = lavaTexture();
  const lavaMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: lavaTex, emissive: new THREE.Color('#e8501e'), emissiveMap: lavaTex, emissiveIntensity: 0.6, roughness: 0.5 });
  withCut(solidMat, cut);
  withCut(lavaMat, cut);
  const nx = Math.ceil(realm.w / CHUNK);
  const nz = Math.ceil(realm.d / CHUNK);
  const meshes = new Map<number, { solid: THREE.Mesh | null; lava: THREE.Mesh | null }>();
  const dirty = new Set<number>();
  const key = (cx: number, cz: number): number => cz * nx + cx;
  const buildMs = { last: 0, max: 0 };
  /** Only chunks that overlap the playable window hold anything. */
  const live = (cx: number, cz: number): boolean =>
    cx >= 0 && cz >= 0 && cx < nx && cz < nz && (cx + 1) * CHUNK > realm.x0 && cx * CHUNK < realm.x0 + realm.size && (cz + 1) * CHUNK > realm.z0 && cz * CHUNK < realm.z0 + realm.size;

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
    const cz = Math.floor(k / nx);
    const t0 = performance.now();
    const a = meshChunk(realm, cx, cz, look);
    const old = meshes.get(k) ?? { solid: null, lava: null };
    meshes.set(k, { solid: place(toGeo(a.solid, 1), solidMat, old.solid, false), lava: place(toGeo(a.lava, 0.5), lavaMat, old.lava, true) });
    buildMs.last = performance.now() - t0;
    buildMs.max = Math.max(buildMs.max, buildMs.last);
  };
  for (let cz = 0; cz < nz; cz++) for (let cx = 0; cx < nx; cx++) if (live(cx, cz)) build(key(cx, cz));
  // W6: the pond's water material (pondWater3d.ts): one see-through surface with a shimmer and bank foam, +1 draw call.
  const pond = createPondWater(realm);
  if (pond.mesh) group.add(pond.mesh);

  return {
    group,
    cut,
    changed(x, _y, z) {
      for (const c of touchedChunks(x, z)) if (live(c.cx, c.cz)) dirty.add(key(c.cx, c.cz));
    },
    dirtyChunk(cx, cz) {
      if (live(cx, cz)) dirty.add(key(cx, cz));
    },
    flush() {
      const n = dirty.size;
      for (const k of dirty) build(k);
      dirty.clear();
      return n;
    },
    update(t) {
      lavaTex.offset.set(Math.sin(t * 0.3) * 0.08, t * 0.03);
      lavaMat.emissiveIntensity = 1.1 + Math.sin(t * 2.1) * 0.15;
      pond.update(t);
    },
    dispose() {
      for (const m of meshes.values()) for (const o of [m.solid, m.lava]) if (o) o.geometry.dispose();
      meshes.clear();
      group.clear();
      solidMat.dispose();
      lavaMat.dispose();
      atlas.dispose();
      lavaTex.dispose();
      pond.dispose();
    },
    get meshCount() {
      return group.children.length;
    },
    buildMs,
  };
}
