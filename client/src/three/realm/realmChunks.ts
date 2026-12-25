// REALM CHUNKS (B1 S3; moved from the /voxel.html prototype chunks.ts): the realm on screen as COLUMN chunk meshes (realmMesher.ts:
// 16 x REALM_H x 16), ONE soft material with the block ATLAS for every solid block and one glowing lava material, so a 24 x 24 land is
// 4 + 4 draw calls (plus shadows). A block change rebuilds only its chunk (and the neighbour across a border, realmMesher touchedChunks).
// Both materials share the CUT-AWAY (B4 fade): fragments between the avatar and the camera (a soft-edged tube from the avatar's chest
// toward the camera) are not drawn. 25 DEC (owner: no dots): only UNDER A ROOF, and then whole blocks; else every block stays whole and
// the doll shows through it (core/avatarXray3d.ts).
// OW1 (2 Dec): chunks are meshed in a WEB WORKER (realmMeshPool.ts / realmMeshWorker.ts, the pure realmMeshCore.ts) into PACKED vertex
// arrays (19 bytes a vertex, transferred, no copy); the main thread only uploads, at most ONE finished edit batch per frame. When the
// worker cannot run, the same core runs here (the old cost). The look is the old mesher's, proven by realmMeshGolden.test.ts.
import * as THREE from 'three';
import { formOf, PALETTE, PALETTE_NAMES, type RealmGrid as Realm } from '@pixel-hotel/shared';
import { blockLook } from '../blocks/blockLooks.ts';
import { drawPattern } from '../blocks/blockTextures.ts';
import { FACE_TILE, faceSheet, onFaceSheet, tileAt } from '../blocks/faceAtlas.ts';
import { EXTRA_FACES, extraTile, faceTiles, FRAMED, GOLD_TILE, TURNED_TOPS } from '../blocks/faceVariants.ts';
import { HAZE } from '../blocks/heightReads.ts';
import { BANK_COLORS, groundOf, joinOf } from './realmLooks.ts';
import { landModelOf } from './landModels.ts';
import { ATLAS_INSET, ATLAS_PAIRS, ATLAS_ROWS, FORM_FENCE, FORM_MODEL, FRAME_N, PAINTED, buildPacked, COL_MAX, type LookTable, type PackedChunk, type PackedMesh, POS_Q } from './realmMeshCore.ts';
import { CHUNK, chunkSlab, lookTable, type MeshLook, touchedChunks } from './realmMesher.ts';
import { type MeshClient, meshClient } from './realmMeshPool.ts';
import { addGemChunks, gemUniforms, type GemUniforms, updateGemUniforms } from './realmGems.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { GROUND_PAINT_GLSL, PATH_BEND } from '../fx/groundPaint.ts';

/** The cut-away tube radius (world units) and how far in front of the avatar it starts. */
export const CUT_RADIUS = 1.35;
export const CUT_START = 0.6;
/** Only what is higher than this above the feet is cut (a low wall in front stays: it hides only the legs). */
export const CUT_ABOVE = 1;

/** The painted block each wild (terrain) kind wears. Not here = plain ground in its own colour (path, tilled, dirt, moss, heath: the ground
 *  paint lies over their tops and their sides are painted earth, realmMeshCore.ts earthSide). */
export const WILD_FACE: Readonly<Record<string, string>> = {
  't:granite': 'granite', 't:oak_log': 'oak_log', 't:hedge_block': 'hedge_block', 't:stone': 'stone', 't:cobble': 'cobblestone', 't:planks': 'planks',
  't:thatch': 'thatch', 't:brick': 'brick', 't:clay': 'clay', 't:fence': 'plank_fence', 't:sand': 'sand',
};

/** The block whose painted row a kind uses: wild granite = granite; SPLICE TREE S4: a grown shape (granite stairs, a slab "<id>@h", a post)
 *  uses its MATERIAL's row (no row of its own: the shape is the difference). */
export function atlasId(kind: string): string {
  // OWN WORLDS: the oak trunks and leaf roofs of a wild world wear the very faces of their blocks
  // LAND BANK 25 DEC: and so does every wild kind that is a block (loose stones, the ruins' planks and bricks stood there as bare cubes)
  const id = WILD_FACE[kind] ?? kind.split('@')[0]!;
  return formOf(id)?.material ?? id;
}

/** Use a fixed atlas layout even when a new kind is appended. Already drawn chunks keep their UVs. */
export function atlasTable(realm: Realm, look: MeshLook): LookTable {
  const table = lookTable(realm, look);
  table.atlasRow = Uint8Array.from(realm.palette, (kind) => PAINTED.indexOf(atlasId(kind)) + 1);
  table.join = new Uint8Array(256);
  table.trim = new Float64Array(256 * 3);
  table.sides = [];
  table.tops = [];
  table.turnTop = new Uint8Array(256);
  table.stream = new Uint8Array(256);
  table.frame = new Float64Array(256 * FRAME_N);
  table.ground = new Uint8Array(256);
  table.bank = Float64Array.from(BANK_COLORS.flat());
  realm.palette.forEach((kind, i) => {
    const j = joinOf(kind);
    table.join![i] = j.join;
    table.ground![i] = groundOf(kind);
    table.trim!.set(j.trim, i * 3);
    // NO COPIES (blocks/faceVariants.ts)
    const id = atlasId(kind);
    table.sides![i] = faceTiles(id, 'side');
    table.tops![i] = faceTiles(id, 'top');
    table.turnTop![i] = TURNED_TOPS.has(id) ? 1 : 0;
    table.stream![i] = id === 'tidestone' ? 1 : 0;
    const e = FRAMED[id];
    if (e) {
      const plain = 255 / 238; // the ground tile's flat middle is 238
      const lin = (hex: string): number[] => new THREE.Color(hex).toArray().map((v) => v * (e.glow ? 1 : plain));
      table.frame!.set([e.w, e.cheek, ...lin(e.trim), e.glow ? GOLD_TILE : 0, ...(e.lip ? lin(e.lip) : [-1, -1, -1])], i * FRAME_N);
    }
    // B7: blocks with a shape of their own (a bare block id only: stairs, slabs and posts have theirs)
    const fence = kind === 'plank_fence' || kind === 't:fence';
    const model = fence ? null : landModelOf(kind);
    if (!model && !fence) return;
    (table.form ??= new Uint8Array(256))[i] = model ? FORM_MODEL : FORM_FENCE;
    if (model) (table.models ??= [])[i] = model;
  });
  return table;
}

/**
 * The land's atlas = the baked sheet itself (blocks/faceAtlas.ts, art-src/blocks/bake.ts): no drawing in the browser. Until it is loaded
 * (or when it cannot be) the 32 px drawings stand in. 
 */
function atlasTexture(): THREE.Texture {
  const t = new THREE.Texture();
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const put = (img: TexImageSource): void => {
    t.dispose(); // another size: the card needs a new place for it
    t.image = img;
    t.needsUpdate = true;
  };
  const sheet = faceSheet();
  if (sheet) put(sheet);
  else {
    put(standIn());
    onFaceSheet(() => { const img = faceSheet(); if (img) put(img); });
  }
  return t;
}
/** The stand-in: the old 32 px drawings, each with its wrapped margin. */
function standIn(): HTMLCanvasElement {
  const s = 32, pad = s * ATLAS_INSET, inner = s - 2 * pad;
  const c = document.createElement('canvas');
  c.width = s * 2 * ATLAS_PAIRS;
  c.height = s * ATLAS_ROWS;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgb(238, 238, 238)';
  g.fillRect(0, 0, c.width, c.height);
  const face = document.createElement('canvas');
  face.width = face.height = 32;
  const q = face.getContext('2d')!;
  const put = (slot: number, side: boolean): void => {
    const at = tileAt(slot, side), x = (at.x / FACE_TILE) * s, y = (at.y / FACE_TILE) * s;
    g.drawImage(face, x, y, s, s);
    g.drawImage(face, x + pad, y + pad, inner, inner);
  };
  q.fillStyle = PALETTE[PALETTE_NAMES.indexOf('oak')]!;
  q.fillRect(0, 0, 32, 32);
  q.fillStyle = PALETTE[PALETTE_NAMES.indexOf('green')]!;
  q.fillRect(0, 0, 32, 8);
  put(0, true);
  PAINTED.forEach((id, i) => {
    for (const side of [false, true]) {
      let seed = 7;
      drawPattern(q, () => (seed = (seed * 16807) % 2147483647) / 2147483647, blockLook(id), !side);
      put(i + 1, side);
    }
  });
  EXTRA_FACES.forEach(([id, part], i) => {
    let seed = 7;
    if (id === 'gold') {
      q.fillStyle = '#ffffff';
      q.fillRect(0, 0, 32, 32);
    } else drawPattern(q, () => (seed = (seed * 16807) % 2147483647) / 2147483647, blockLook(id), part === 'top');
    put(extraTile(i) >> 1, (extraTile(i) & 1) === 1);
  });
  return c;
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
  /** 25 DEC: 1 = the player is under a roof: the blocks in the tube are left out; 0 = every block stays whole. */
  uOpen: { value: number };
  /** ST3-2 TOP-FACE COVER (season look, outside only): 0..1 lerp of top faces toward uSnowCol (0 = none, the plain look byte for byte). */
  uSnow: { value: number };
  uSnowCol: { value: THREE.Color };
  /** ST3-1: a multiply on the outdoor blocks (1, 1, 1 = none). */
  uTint: { value: THREE.Vector3 };
  /** LOOK 21 DEC point 2: two trampled-path segments on the ground (x0, z0, x1, z1 in world units; all zero = none). Shader only. */
  uPathA: { value: THREE.Vector4 };
  uPathB: { value: THREE.Vector4 };
  /** WARM LAND 23 DEC: the arrival point (x, z) and the two radii between which the snow comes back (z = full thaw, w = none; w 0 = no thaw). */
  uThaw: { value: THREE.Vector4 };
  /** WARM LAND 23 DEC: 0..1 warm light on the ground round the player (evening and night). */
  uWarm: { value: number };
}

/** The season uniforms at rest (no cover, no tint): a mix by 0 and a multiply by 1 leave every colour exactly as it was. */
export function plainSeasonUniforms(): Pick<CutUniforms, 'uSnow' | 'uSnowCol' | 'uTint' | 'uPathA' | 'uPathB' | 'uThaw' | 'uWarm'> {
  return { uSnow: { value: 0 }, uSnowCol: { value: new THREE.Color(1, 1, 1) }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uPathA: { value: new THREE.Vector4() }, uPathB: { value: new THREE.Vector4() }, uThaw: { value: new THREE.Vector4() }, uWarm: { value: 0 } };
}

/**
 * TESTER 7 DEC MED-3 (Midwinter land was ONE pale sheet): the cover used to lerp EVERY top face 72% toward pure white, which the sun
 * then lit past 1.0, so grass, path, stone and the doorstep water all clipped to the same flat white and the cell edges vanished.
 * Now (numbers in snowCover below, mirrored by the pure test twin): the snow is a little below white (SNOW_GAIN) so light keeps its
 * shading and the cell lines show; what lies under decides how much snow it holds: grass (green wins) full, bare paths, stone and wood a
 * dusting (SNOW_BARE), water (blue wins) none (it stays a pool). A plain look (uSnow 0) is still byte for byte the old colour.
 */
export const SNOW_GAIN = 0.8;
export const SNOW_BARE = 0.35;
export const SNOW_WATER_KEEP = 0.1;

/** The cover on one top-face colour (linear rgb), the JS twin of SNOW_COVER_GLSL (tested; keep both in step). */
export function snowCover(c: readonly [number, number, number], snow: readonly [number, number, number], amount: number, up = 1): [number, number, number] {
  const ss = (a: number, b: number, x: number): number => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const blue = ss(0.02, 0.1, c[2] - Math.max(c[0], c[1]));
  const heather = ss(0.01, 0.05, Math.min(c[0], c[2]) - c[1]); // R22-PLACE: the heath is plants too: a blanket, not a dusting
  const green = Math.max(ss(0.0, 0.05, c[1] - Math.max(c[0], c[2])), heather);
  const k = (SNOW_BARE + (1 - SNOW_BARE) * green) * (1 - (1 - SNOW_WATER_KEEP) * blue);
  const m = amount * ss(0.55, 0.8, up) * k;
  return [0, 1, 2].map((i) => c[i]! + (snow[i]! * SNOW_GAIN - c[i]!) * m) as [number, number, number];
}

/** `roof` = a roof or wall top (a building of the land): it takes the full cover whatever its colour. */
/** LOOK 21 DEC point 2 (ground, shader only, no geometry): snow lies in PATCHES (a quarter of the 3-cell patches let the grass show through, the
 * rest has two calm tones by cell), summer grass gets the same two-tone patches, and a trampled path (uPathA / uPathB) runs from the door.
 * The patch hash reads the world column, so it never changes with the camera. `roof` = a roof or wall top: full cover, no patches.
 * R22-PLACE (22 Dec, "washed out", hard 3-cell squares): the patches are SOFT SHAPES of a smooth world noise now. Meadow: deep green, green
 * and sunny drifts with a crisp toon edge, the whole grass a step richer, and a winding dirt path with stones (fx/groundPaint.ts). Snow: a full white blanket with blue hollows, and
 * melted spots with a thin shaded lip where the deep grass shows. */
/** `atlas` = the block atlas is on this material: its bottom left pair is the land's own ground, so a painted green block (a hedge) is never taken for grass. */
const snowCoverGlsl = (roof: boolean, atlas: boolean): string => `{
    vec3 c0 = diffuseColor.rgb;
    float sBlue = smoothstep(0.02, 0.1, c0.b - max(c0.r, c0.g));
    float sGreen = smoothstep(0.0, 0.05, c0.g - max(c0.r, c0.b));
    float sPlant = max(sGreen, smoothstep(0.01, 0.05, min(c0.r, c0.b) - c0.g));
    float sK = ${roof ? '1.0' : `(${SNOW_BARE.toFixed(3)} + ${(1 - SNOW_BARE).toFixed(3)} * sPlant) * (1.0 - ${(1 - SNOW_WATER_KEEP).toFixed(3)} * sBlue)`};
    vec3 snowTone = vec3(1.0);
    ${
      roof
        ? ''
        : `vec2 pc = floor(vWPos.xz);
    float h1 = fract(sin(dot(pc, vec2(12.9898, 78.233))) * 43758.5453);
    float n1 = gDrift(vWPos.xz);
    float n2 = gNoise(vWPos.xz * 0.23 + 41.0) * 0.65 + gNoise(vWPos.xz * 0.7 + 5.0) * 0.35;
    float up = smoothstep(0.55, 0.8, vUp);
    float pd = min(windD(vWPos.xz, uPathA, ${PATH_BEND.toFixed(2)}), windD(vWPos.xz, uPathB, ${PATH_BEND.toFixed(2)}));
    // WARM LAND 23 DEC: round the arrival point and beside the path most of the snow has melted, farther out the blanket closes again
    float thaw = uThaw.w > 0.0 ? 1.0 - smoothstep(uThaw.z, uThaw.w, distance(vWPos.xz, uThaw.xy)) : 0.0;
    n2 += 0.13 * thaw + 0.10 * (1.0 - smoothstep(0.9, 2.6, pd));
    float bare = smoothstep(0.645, 0.655, n2) * sPlant;
    float lip = smoothstep(0.615, 0.635, n2) * (1.0 - bare) * sPlant;
    float hollow = smoothstep(0.42, 0.5, n1);
    sK = mix(sK, min(1.0, sK * 1.32), sPlant) * (1.0 - 0.94 * bare);
    sK *= 1.0 + 0.3 * sPlant * (1.0 - sGreen); // the heath's snow is as blue as the grass's: no mauve shining through
    snowTone = mix(vec3(1.0), vec3(0.72, 0.87, 1.10), hollow * 0.22) * (1.2 + 0.1 * lip); // the edge stands up white: a blue rim made every drift a pond
    // SURFACES 24 DEC: long low wind ridges, so it lies there as snow (two hard tones in round shapes read as clouds)
    float ridge = sin(vWPos.z * 2.6 + sin(vWPos.x * 0.55) * 1.7 + n2 * 5.0);
    float wind = smoothstep(0.5, 0.62, gNoise(vWPos.xz * 0.4 + 60.0));
    snowTone *= mix(vec3(1.0), vec3(0.86, 0.92, 1.0), smoothstep(0.55, 0.9, ridge) * step(ridge, 0.97) * wind * 0.8);
    float pk = dirtK(vWPos.xz, pd) * up * step(0.5, sPlant)${atlas ? ` * step(vMapUv.y, ${(1 / ATLAS_ROWS).toFixed(6)}) * step(vMapUv.x, ${(1 / ATLAS_PAIRS).toFixed(6)})` : ''}; // the path is trodden grass: never over a placed block
    sK *= 1.0 - 0.75 * pk;
    sK *= 1.0 + 0.6 * sGreen; // full cover: thin snow over green was the colour of water
    c0 *= 1.0 - 0.3 * min(1.0, uSnow * 1.5) * bare * up * smoothstep(0.69, 0.655, n2); // and throws a small shade on the grass
    // the winter heath is russet, not mauve: beside blue snow in evening light the mauve was the same grey
    c0 = mix(c0, c0 * vec3(1.12, 0.92, 0.62), up * min(1.0, uSnow * 1.4) * (1.0 - sGreen) * sPlant);
    c0 = mix(c0, c0 * mix(vec3(1.0), meadowTone(vWPos.xz) * (0.975 + 0.05 * h1), sGreen), up);
    c0 = mix(c0, dirtPath(c0, vWPos.xz, pd), up * step(0.5, sPlant)${atlas ? ` * step(vMapUv.y, ${(1 / ATLAS_ROWS).toFixed(6)}) * step(vMapUv.x, ${(1 / ATLAS_PAIRS).toFixed(6)})` : ''});`
    }
    diffuseColor.rgb = mix(c0, uSnowCol * ${SNOW_GAIN.toFixed(3)} * snowTone, min(1.0, uSnow * smoothstep(0.55, 0.8, vUp) * sK)) * uTint;
  }`;
const PATH_FN = `uniform vec4 uThaw;
uniform float uWarm;
uniform vec4 uPathA;
uniform vec4 uPathB;
${GROUND_PAINT_GLSL}`;

/**
 * The cut-away tube + depth haze on a realm material, and (season = true, the default) the season cover: top faces (world normal up)
 * lerp toward the snow colour by uSnow, every face is multiplied by uTint. Lava passes season = false (no snow on lava); roofs pass 'roof' (full cover, MED-3).
 */
export function withCut(m: THREE.Material, u: CutUniforms, season: boolean | 'roof' = true, gem: GemUniforms | null = null): void {
  // MED-3: the shader text depends on `season`, so the program cache key must too (the default key is the callback's source).
  // JEWEL HEARTS 19 DEC: and on the gem glow (only the solid atlas material has it)
  m.customProgramCacheKey = () => `realmCut:${season}${gem ? ':gem1' : ''}`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    if (gem) addGemChunks(sh, gem);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWPos;${season ? '\nvarying float vUp;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;${season ? '\nvUp = normalize(mat3(modelMatrix) * normal).y;' : ''}`);
    if (season) {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vUp;\n' + PATH_FN + '\nuniform float uSnow;\nuniform vec3 uSnowCol;\nuniform vec3 uTint;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
  ${snowCoverGlsl(season === 'roof', gem !== null)}`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
  {
    vec3 wd = vWPos - uCut;
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.52, 0.2) * uWarm * exp(-dot(wd, wd) / 11.0);
  }`,
        );
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform vec3 uCut;\nuniform vec3 uCam;\nuniform float uFeet;\nuniform float uR;\nuniform float uOpen;')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
  {
    if (uOpen > 0.5) {
      // Whole blocks, never a dotted or a half one: the block this point belongs to (half a hair under its face) decides.
      vec3 face = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
      vec3 cell = floor(vWPos - face * 0.02) + 0.5;
      vec3 cv = cell - uCut;
      float ct = dot(cv, uCam);
      if (ct > ${CUT_START.toFixed(2)} && cell.y > uFeet + ${(CUT_ABOVE + 0.02).toFixed(2)} && length(cv - uCam * ct) < uR) discard;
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
  /** Sends what changed to the mesher and puts at most ONE finished edit batch on screen (call once per frame); returns how many chunk
   * meshes it replaced. On the main-thread fallback it rebuilds every changed chunk at once (the old way). */
  flush(): number;
  /**
   * G2-1: hides every chunk mesh the view test does not need this frame (out of the frustum, past the fog, and for a shadow caster no
   * shadow into the view either); hidden meshes skip the shadow pass too. Call once a frame after the camera moved; returns the meshes
   * shown. Chunks put on screen later are tested with the same test at once.
   */
  cull(needs: (box: THREE.Box3, casts: boolean) => boolean): number;
  /** Chunk meshes shown after the last cull() (?stats). */
  readonly shown: number;
  /** Lava shimmer. */
  update(t: number): void;
  /** Frees the meshes, geometries and materials (leaving the realm). */
  dispose(): void;
  readonly meshCount: number;
  /** MAIN-THREAD ms of a single chunk rebuild (worker: only the geometry upload; fallback: mesh + pack + upload), last and max (?stats). */
  readonly buildMs: { last: number; max: number };
  /** Worker ms per chunk (mesh + pack off the main thread), last and max; 0 on the fallback. */
  readonly workerMs: { last: number; max: number };
  /** 'worker' or 'main' (the fallback). */
  readonly mode: 'worker' | 'main';
  /** Chunks still out at the worker. */
  readonly queued: number;
  /** Resolves once the first full land is on screen (at once on the fallback); never waits longer than `ms`. */
  whenReady(ms?: number): Promise<void>;
  /** Perf (e2e): rebuilds every live chunk and resolves with the main-thread and the worker ms per chunk. */
  rebuildAll(): Promise<{ main: number[]; worker: number[] }>;
}

/** SH4: how much of the light a realm glass block stops (rooms: blockLooks.ts 0.55; a little more here so the tint reads over grass). */
const REALM_GLASS_OPACITY = 0.62;

/** A worker job unanswered this long = the worker is stuck: fall back to the main thread. */
const WORKER_TIMEOUT_MS = 3000;

export function createChunks(realm: Realm, look: MeshLook): ChunkView {
  const group = new THREE.Group();
  group.name = 'realmChunks';
  const cut: CutUniforms = { uCut: { value: new THREE.Vector3(0, -99, 0) }, uCam: { value: new THREE.Vector3(0, 1, 0) }, uFeet: { value: -99 }, uR: { value: CUT_RADIUS }, uOpen: { value: 0 }, ...plainSeasonUniforms() };
  const atlas = atlasTexture();
  // OW1: packed vertex colours are colour / COL_MAX; the material colour COL_MAX brings them back (diffuse = colour x map x vertex colour).
  const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas, roughness: 0.82, metalness: 0, color: new THREE.Color(COL_MAX, COL_MAX, COL_MAX) });
  const lavaTex = lavaTexture();
  const lavaMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: lavaTex, emissive: new THREE.Color('#e8501e'), emissiveMap: lavaTex, emissiveIntensity: 0.6, roughness: 0.5 });
  // SH4: clear and stained glass: the same atlas and vertex colours, see-through (no depth write: what lies behind always shows through;
  // three.js draws the glass after every opaque mesh, chunk by chunk from far to near). Glass casts no shadow.
  const glassMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas, roughness: 0.25, metalness: 0, transparent: true, opacity: REALM_GLASS_OPACITY, depthWrite: false, color: new THREE.Color(COL_MAX, COL_MAX, COL_MAX) });
  // JEWEL HEARTS 19 DEC: the gem glow + shimmer of the land (realmGems.ts: packed in the atlas alpha, no extra draw call)
  const gemU = gemUniforms();
  withCut(solidMat, cut, true, gemU);
  withCut(lavaMat, cut, false); // ST3-2: no snow on lava
  withCut(glassMat, cut);
  const nx = Math.ceil(realm.w / CHUNK);
  const nz = Math.ceil(realm.d / CHUNK);
  const meshes = new Map<number, { solid: THREE.Mesh | null; lava: THREE.Mesh | null; glass: THREE.Mesh | null }>();
  const dirty = new Set<number>();
  const key = (cx: number, cz: number): number => cz * nx + cx;
  const cxOf = (k: number): number => k % nx;
  const czOf = (k: number): number => Math.floor(k / nx);
  const buildMs = { last: 0, max: 0 };
  const workerMs = { last: 0, max: 0 };
  /** Only chunks that overlap the playable window hold anything. */
  const live = (cx: number, cz: number): boolean =>
    cx >= 0 && cz >= 0 && cx < nx && cz < nz && (cx + 1) * CHUNK > realm.x0 && cx * CHUNK < realm.x0 + realm.size && (cz + 1) * CHUNK > realm.z0 && cz * CHUNK < realm.z0 + realm.size;
  const allLive = (): void => {
    for (let cz = 0; cz < nz; cz++) for (let cx = 0; cx < nx; cx++) if (live(cx, cz)) dirty.add(key(cx, cz));
  };

  // The look table, rebuilt when the palette grows (append-only) and sent to the worker before the next job.
  let table: LookTable | null = null;
  let tableLen = -1;
  let tableSent = -1;
  const lookNow = (): LookTable => {
    if (!table || tableLen !== realm.palette.length) {
      table = atlasTable(realm, look);
      tableLen = realm.palette.length;
    }
    return table;
  };

  /** G2-1: the last view test given to cull() (a chunk put on screen later is tested at once). */
  let cullTest: ((box: THREE.Box3, casts: boolean) => boolean) | null = null;
  const toGeo = (p: PackedMesh): THREE.BufferGeometry => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(p.nrm, 3, true));
    if (p.col) g.setAttribute('color', new THREE.BufferAttribute(p.col, 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2, true));
    g.setIndex(new THREE.BufferAttribute(p.idx, 1));
    g.computeBoundingSphere();
    return g;
  };
  const place = (p: PackedMesh | null, m: THREE.Material, old: THREE.Mesh | null, lava: boolean, k: number, glass = false): THREE.Mesh | null => {
    if (old) {
      old.geometry.dispose();
      group.remove(old);
    }
    if (!p) return null;
    const mesh = new THREE.Mesh(toGeo(p), m);
    mesh.castShadow = !lava && !glass;
    mesh.receiveShadow = true;
    // Packed positions are chunk-local x POS_Q.
    mesh.position.set(cxOf(k) * CHUNK, 0, czOf(k) * CHUNK);
    mesh.scale.setScalar(1 / POS_Q);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    // G2-1: the world box for the view test (cull()).
    mesh.geometry.computeBoundingBox();
    mesh.userData.cullBox = mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrix);
    mesh.visible = !cullTest || cullTest(mesh.userData.cullBox as THREE.Box3, mesh.castShadow);
    group.add(mesh);
    return mesh;
  };
  let timing: { main: number[]; worker: number[] } | null = null;
  const upload = (k: number, c: PackedChunk, t0 = performance.now()): void => {
    const old = meshes.get(k) ?? { solid: null, lava: null, glass: null };
    meshes.set(k, { solid: place(c.solid, solidMat, old.solid, false, k), lava: place(c.lava, lavaMat, old.lava, true, k), glass: place(c.glass, glassMat, old.glass, false, k, true) });
    buildMs.last = performance.now() - t0;
    buildMs.max = Math.max(buildMs.max, buildMs.last);
    timing?.main.push(buildMs.last);
  };
  /** The fallback: mesh, pack and upload on the main thread (the old cost). */
  const buildHere = (k: number): void => {
    const t0 = performance.now();
    upload(k, buildPacked(chunkSlab(realm, cxOf(k), czOf(k)), lookNow()), t0);
  };

  // The worker pipeline: every flush that sends jobs makes one BATCH (one edit: 1 chunk, up to 4 at a corner; the entry: the whole land).
  // A batch goes on screen whole once all its chunks are back, so a border edit never shows a one-frame hole. A chunk sent again later
  // leaves its old batch (its old answer is dropped by seq).
  let seq = 0;
  let batchId = 0;
  let disposed = false;
  const latest = new Map<number, { seq: number; batch: number; sent: number }>();
  const ready = new Map<number, PackedChunk>();
  const batches: { id: number; keys: Set<number> }[] = [];
  let firstBatch = -1;
  let firstShown = false;
  const readyWaiters: (() => void)[] = [];
  const shownFirst = (): void => {
    firstShown = true;
    for (const w of readyWaiters.splice(0)) w();
  };

  /** Puts the oldest batch on screen when it is whole: the chunks it replaced (0 = an empty batch skipped, -1 = still waiting / none). */
  const applyBatch = (): number => {
    const b = batches[0];
    if (!b) return -1;
    for (const k of b.keys) if (latest.get(k)?.batch !== b.id) b.keys.delete(k);
    for (const k of b.keys) if (!ready.has(k)) return -1;
    batches.shift();
    for (const k of b.keys) {
      upload(k, ready.get(k)!);
      ready.delete(k);
      latest.delete(k);
    }
    if (b.id === firstBatch) shownFirst();
    return b.keys.size;
  };

  const client: MeshClient = meshClient({
    done(r) {
      if (disposed) return;
      const l = latest.get(r.k);
      if (!l || l.seq !== r.seq) return;
      ready.set(r.k, r.chunk);
      workerMs.last = r.ms;
      workerMs.max = Math.max(workerMs.max, r.ms);
      timing?.worker.push(r.ms);
      // The first land goes up as soon as it is whole (the entry, before the frame loop runs).
      if (!firstShown && batches[0]?.id === firstBatch) applyBatch();
    },
    failed() {
      if (disposed) return;
      // Everything still out is meshed here now; later flushes stay on the main thread.
      for (const k of latest.keys()) dirty.add(k);
      latest.clear();
      ready.clear();
      batches.length = 0;
      for (const k of dirty) buildHere(k);
      dirty.clear();
      if (!firstShown) shownFirst();
    },
  });

  const flush = (): number => {
    if (disposed) return 0;
    // A stuck worker: give up on it (failed() rebuilds what was out).
    const now = performance.now();
    for (const l of latest.values())
      if (now - l.sent > WORKER_TIMEOUT_MS) {
        client.fail();
        break;
      }
    let n = 0;
    if (dirty.size > 0) {
      if (client.onWorker) {
        const t = lookNow();
        if (tableSent !== tableLen) {
          client.look(t);
          tableSent = tableLen;
        }
        const id = ++batchId;
        const keys = new Set<number>();
        for (const k of dirty) {
          const s = ++seq;
          if (!client.mesh(k, s, chunkSlab(realm, cxOf(k), czOf(k)))) {
            buildHere(k);
            n++;
            continue;
          }
          latest.set(k, { seq: s, batch: id, sent: now });
          keys.add(k);
        }
        if (keys.size > 0) {
          batches.push({ id, keys });
          if (firstBatch < 0) firstBatch = id;
        }
      } else {
        for (const k of dirty) buildHere(k);
        n += dirty.size;
      }
      dirty.clear();
    }
    if (!firstShown && batches.length === 0) shownFirst();
    // At most one finished batch per frame (empty ones, all superseded by a later edit, are skipped).
    for (;;) {
      const a = applyBatch();
      if (a === 0) continue;
      if (a > 0) n += a;
      break;
    }
    return n;
  };

  let shown = 0;
  allLive();
  flush();
  // WT1: the W6 pond's water is drawn by realm/water3d.ts with every other water cell (its own second surface here drew it twice).

  return {
    group,
    cut,
    changed(x, _y, z) {
      for (const c of touchedChunks(x, z)) if (live(c.cx, c.cz)) dirty.add(key(c.cx, c.cz));
    },
    dirtyChunk(cx, cz) {
      if (live(cx, cz)) dirty.add(key(cx, cz));
    },
    flush,
    cull(needs) {
      cullTest = needs;
      let n = 0;
      for (const m of meshes.values())
        for (const o of [m.solid, m.lava, m.glass])
          if (o) {
            o.visible = needs(o.userData.cullBox as THREE.Box3, o.castShadow);
            if (o.visible) n++;
          }
      shown = n;
      return n;
    },
    get shown() {
      return shown;
    },
    update(t) {
      lavaTex.offset.set(Math.sin(t * 0.3) * 0.08, t * 0.03);
      lavaMat.emissiveIntensity = 1.1 + Math.sin(t * 2.1) * 0.15;
      updateGemUniforms(gemU, t, prefersReducedMotion());
    },
    dispose() {
      disposed = true;
      client.dispose();
      for (const m of meshes.values()) for (const o of [m.solid, m.lava, m.glass]) if (o) o.geometry.dispose();
      meshes.clear();
      latest.clear();
      ready.clear();
      batches.length = 0;
      group.clear();
      solidMat.dispose();
      lavaMat.dispose();
      glassMat.dispose();
      atlas.dispose();
      lavaTex.dispose();
      shownFirst();
    },
    get meshCount() {
      return group.children.length;
    },
    buildMs,
    workerMs,
    get mode() {
      return client.onWorker ? 'worker' : 'main';
    },
    get queued() {
      return latest.size;
    },
    whenReady(ms = 1500) {
      // the land's meshes and the picture of its faces, whichever comes last
      const faces = new Promise<void>((ok) => onFaceSheet(ok));
      const meshes = firstShown ? Promise.resolve() : new Promise<void>((ok) => readyWaiters.push(ok));
      return Promise.race([Promise.all([faces, meshes]).then(() => undefined), new Promise<void>((ok) => setTimeout(ok, ms))]);
    },
    async rebuildAll() {
      const out = { main: [] as number[], worker: [] as number[] };
      timing = out;
      allLive();
      const t0 = performance.now();
      for (;;) {
        flush();
        if ((dirty.size === 0 && latest.size === 0 && batches.length === 0) || disposed || performance.now() - t0 > 5000) break;
        await new Promise((ok) => setTimeout(ok, 4));
      }
      timing = null;
      return out;
    },
  };
}
