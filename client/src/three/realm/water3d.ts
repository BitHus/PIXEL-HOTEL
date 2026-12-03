// REALM WATER 3D (STATUS NEXT 4; rules shared/src/realm/water.ts, NOTES REALM WATER 3D): EVERY water cell of the realm grid (natural:
// the W6 pond, gen 2 lake / river / sea; placed: realm.water laid back by decodeRealm / syncChunks) drawn as see-through water, one mesh
// per column chunk with ONE shared material (so a 24 x 24 land adds at most 4 draw calls; empty chunks add none):
// - a TOP quad per column whose cell above is air, WATER_TOP up in the cell (the W6 pond height, where the bobber floats);
// - SIDE quads where a water cell meets air (a pour on a ledge, a stepped bank); water against a block or water draws nothing;
// - a gentle wave in the vertex shader (aWave = 1 on surface corners, sides follow so no crack opens), 0 with reduced motion;
// - a thin shore foam along every top edge that meets a non-water column (aEdges: +x, -x, +z, -z flags per quad; the shader measures the
//   distance to the nearest flagged edge inside the cell, so a 1-column puddle gets a ring, not a white tile) and a slow shimmer.
// - CALM LOOK (artist 3 Dec, tester 3 Dec item 8 "flat bright blue"): a soft DEPTH TINT (aDeep per corner: light teal at the banks, a
//   deeper blue toward the middle and over deep columns; see-through at the banks, fuller in the middle), a wider bank foam with a
//   second faint ring that drifts in and out, and slow light streaks; with reduced motion every one of them stands still.
// Meshing is plain loops over the chunk (16 x 16 x REALM_H getCell, well under a millisecond), so it runs here on the main thread and
// not in the OW1 worker: only chunks whose water changed are rebuilt (dirtyChunk), at most MAX_PER_FLUSH a frame after the first build.
// Water is never walkable (shared walk.ts: not solid, never stood in); this file only draws.
import * as THREE from 'three';
import { getCell, inside, PALETTE, PALETTE_NAMES, type PaletteName, R_AIR, R_WATER, REALM_CHUNK, REALM_POND_WATER_TOP, type RealmGrid } from '@pixel-hotel/shared';

/** The water surface sits this far up in its top cell (the W6 pond's height: bobbers, casts and the old pond agree). */
export const WATER_TOP = REALM_POND_WATER_TOP;
/** The wave: height (blocks) and speed. PROPOSAL look. */
export const WATER_WAVE = { amp: 0.045, speed: 0.9 } as const;
/** The shore foam line: width (blocks) and how much it breathes. */
export const WATER_FOAM = { width: 0.3, wobble: 0.05 } as const;
/** The depth tint: shallow (at a bank) and deep colours, and the see-through at each end. Endesga 32 mixes. */
export const WATER_TINT = { shallow: ['cyan', 'sky', 0.62], deep: ['navy', 'sky', 0.3], alpha: [0.6, 0.93] } as const;
/** How far (columns) the depth tint reaches from a bank before the water reads fully deep. */
const DEEP_REACH = 3;
/** Side faces are this much darker than the top (they read as depth). */
export const WATER_SIDE_SHADE = 0.72;
/** After the first build, at most this many chunks are re-meshed per frame. */
const MAX_PER_FLUSH = 4;

const hex = (n: PaletteName): string => PALETTE[PALETTE_NAMES.indexOf(n)]!;

/** One chunk's water geometry (world coordinates). Pure: tested in water3d.test.ts. */
export interface WaterMesh {
  pos: number[];
  nrm: number[];
  /** Per vertex: 1 = a surface corner that waves, 0 = a fixed one. */
  wave: number[];
  /** Per vertex, 4 values: the quad's +x, -x, +z, -z top edge meets the shore (1, foam) or more water (0). Sides: 0. */
  edges: number[];
  /** Per vertex: the light (1 top, WATER_SIDE_SHADE sides). */
  shade: number[];
  /** Per vertex, 4 values (the same on all 4 corners of a quad): how deep the cell's corners (x0z0, x0z1, x1z1, x1z0) read, 0 = shallow
   *  (at a bank) .. 1 = deep (far from every bank or over a deep column). The shader blends them by the spot in the cell (bilinear), so
   *  the tint runs smoothly over cell borders without the triangle seams of a per-vertex value. Sides: 0.6. */
  deep: number[];
  idx: number[];
}

const isWater = (g: RealmGrid, x: number, y: number, z: number): boolean => getCell(g, x, y, z) === R_WATER;

/** The four sides: dx, dz, and the two corners of that face in cell space (x, z offsets from the cell's min corner). */
const SIDES = [
  { dx: 1, dz: 0, a: [1, 0], b: [1, 1] },
  { dx: -1, dz: 0, a: [0, 1], b: [0, 0] },
  { dx: 0, dz: 1, a: [1, 1], b: [0, 1] },
  { dx: 0, dz: -1, a: [0, 0], b: [1, 0] },
] as const;

/** The water of column chunk (cx, cz): top quads, side quads where water meets air (see the file head). */
export function meshWater(g: RealmGrid, cx: number, cz: number): WaterMesh {
  const m: WaterMesh = { pos: [], nrm: [], wave: [], edges: [], shade: [], deep: [], idx: [] };
  const x0 = cx * REALM_CHUNK;
  const z0 = cz * REALM_CHUNK;
  const quad = (
    c: readonly (readonly [number, number, number])[],
    n: readonly [number, number, number],
    wave: readonly number[],
    edges: readonly number[],
    shade: number,
    deep: readonly number[],
  ): void => {
    const b = m.pos.length / 3;
    for (let i = 0; i < 4; i++) {
      m.pos.push(c[i]![0], c[i]![1], c[i]![2]);
      m.nrm.push(n[0], n[1], n[2]);
      m.wave.push(wave[i]!);
      m.edges.push(edges[0]!, edges[1]!, edges[2]!, edges[3]!);
      m.shade.push(shade);
      m.deep.push(deep[0]!, deep[1]!, deep[2]!, deep[3]!);
    }
    m.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  /** 1 when column (x, z) holds no water at level y (that edge is a shore). */
  // Past the window's edge (the gen 2 sea runs off it) is open sea: no foam line along the edge of the land.
  const shoreAt = (x: number, y: number, z: number): number => (!inside(g, x, 0, z) || isWater(g, x, y, z) ? 0 : 1);
  /** How deep cell (x, y, z) reads, 0..1: its distance to the nearest bank at level y (up to DEEP_REACH, past the window = water) and
   *  how many water cells stand under it. Not water = 0 (a corner on a bank stays shallow). Cached per call. */
  const deepCache = new Map<number, number>();
  const deepAt = (x: number, y: number, z: number): number => {
    const k = (y * g.d + z) * g.w + x;
    const hit = deepCache.get(k);
    if (hit !== undefined) return hit;
    let v = 0;
    if (inside(g, x, 0, z) && isWater(g, x, y, z)) {
      let sd = DEEP_REACH + 1;
      for (let r = 1; r <= DEEP_REACH && sd > DEEP_REACH; r++)
        for (let dz = -r; dz <= r && sd > DEEP_REACH; dz++)
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
            if (shoreAt(x + dx, y, z + dz)) {
              sd = r;
              break;
            }
          }
      let n = 0;
      for (let yy = y - 1; yy > 0 && n < 3 && isWater(g, x, yy, z); yy--) n++;
      v = Math.min(1, (sd - 1) / DEEP_REACH + n * 0.25);
    }
    deepCache.set(k, v);
    return v;
  };
  /** A top corner (x, z): the mean of the four cells around it, so the tint runs smoothly over cell borders. */
  const deepCorner = (x: number, y: number, z: number): number => (deepAt(x - 1, y, z - 1) + deepAt(x, y, z - 1) + deepAt(x - 1, y, z) + deepAt(x, y, z)) / 4;
  for (let z = z0; z < z0 + REALM_CHUNK; z++)
    for (let x = x0; x < x0 + REALM_CHUNK; x++) {
      if (!inside(g, x, 0, z)) continue;
      for (let y = 1; y < g.h; y++) {
        if (!isWater(g, x, y, z)) continue;
        const above = getCell(g, x, y + 1, z);
        const top = above !== R_WATER;
        const h = top ? y + WATER_TOP : y + 1;
        if (top && above === R_AIR) {
          // Counter-clockwise seen from above (normal up): (x, z) -> (x, z+1) -> (x+1, z+1) -> (x+1, z).
          quad(
            [
              [x, h, z],
              [x, h, z + 1],
              [x + 1, h, z + 1],
              [x + 1, h, z],
            ],
            [0, 1, 0],
            [1, 1, 1, 1],
            [shoreAt(x + 1, y, z), shoreAt(x - 1, y, z), shoreAt(x, y, z + 1), shoreAt(x, y, z - 1)],
            1,
            [deepCorner(x, y, z), deepCorner(x, y, z + 1), deepCorner(x + 1, y, z + 1), deepCorner(x + 1, y, z)],
          );
        }
        for (const s of SIDES) {
          const nx = x + s.dx;
          const nz = z + s.dz;
          // Open air beside it draws a side; so does the window's edge (the gen 2 sea's outer face, so the sea is not open at the rim).
          // Blocks and water hide it.
          if (inside(g, nx, 0, nz) && getCell(g, nx, y, nz) !== R_AIR) continue;
          const ax = x + s.a[0];
          const az = z + s.a[1];
          const bx = x + s.b[0];
          const bz = z + s.b[1];
          const w = top ? 1 : 0;
          quad(
            [
              [ax, y, az],
              [ax, h, az],
              [bx, h, bz],
              [bx, y, bz],
            ],
            [s.dx, 0, s.dz],
            [0, w, w, 0],
            [0, 0, 0, 0],
            WATER_SIDE_SHADE,
            [0.6, 0.6, 0.6, 0.6],
          );
        }
      }
    }
  return m;
}

export interface Water3d {
  readonly group: THREE.Group;
  /** The water of chunk (cx, cz) changed (its neighbours are redrawn too: side faces and foam look across the border). */
  dirtyChunk(cx: number, cz: number): void;
  /** A cell changed (water poured or scooped, a block beside water placed or broken). */
  changed(x: number, z: number): void;
  /** Rebuilds what is dirty (all at once the first time, then at most MAX_PER_FLUSH chunks a frame). */
  flush(): void;
  /** The wave and shimmer clock (s). */
  update(t: number): void;
  /** Reduced motion: no wave, no shimmer, no breathing. */
  setCalm(calm: boolean): void;
  /** G2-1: hides the water chunk meshes the view test (realmCull.ts) does not need this frame; chunks built later are tested at once. */
  cull(needs: (box: THREE.Box3, casts: boolean) => boolean): void;
  dispose(): void;
  /** Chunk meshes on screen, water quads and the last / max rebuild ms (e2e, ?stats); shown = meshes left visible by cull(). */
  stats(): { meshes: number; quads: number; shown: number; buildMs: { last: number; max: number } };
}

export function createWater3d(g: RealmGrid, opts: { calm?: boolean } = {}): Water3d {
  const group = new THREE.Group();
  group.name = 'realmWater';
  const uTime = { value: 0 };
  const uAmp = { value: opts.calm ? 0 : WATER_WAVE.amp };
  const tint = (t: readonly [PaletteName, PaletteName, number]): THREE.Color => new THREE.Color(hex(t[0])).lerp(new THREE.Color(hex(t[1])), t[2]);
  const uShallow = { value: tint(WATER_TINT.shallow) };
  const uDeep = { value: tint(WATER_TINT.deep) };
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 1,
    roughness: 0.35,
    metalness: 0,
    emissive: new THREE.Color(hex('navy')),
    emissiveIntensity: 0.12,
    depthWrite: false,
  });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime, uAmp, uShallow, uDeep });
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aWave;\nattribute vec4 aEdges;\nattribute float aShade;\nattribute vec4 aDeep;\nuniform float uTime;\nuniform float uAmp;\nvarying vec3 vWaterPos;\nvarying vec4 vEdges;\nvarying float vShade;\nvarying vec4 vDeep;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  {
    vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz;
    transformed.y += aWave * uAmp * sin(wp.x * 1.7 + uTime * ${WATER_WAVE.speed.toFixed(2)}) * cos(wp.z * 1.3 + uTime * ${(WATER_WAVE.speed * 0.8).toFixed(2)});
    vWaterPos = wp;
    vEdges = aEdges;
    vShade = aShade;
    vDeep = aDeep;
  }`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uAmp;\nuniform vec3 uShallow;\nuniform vec3 uDeep;\nvarying vec3 vWaterPos;\nvarying vec4 vEdges;\nvarying float vShade;\nvarying vec4 vDeep;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  {
    // Reduced motion: uAmp 0 = live 0, so every term below stands still (time drops out).
    float live = step(0.0001, uAmp);
    float t = uTime * live;
    // The depth tint: light teal at the banks, a deeper blue in the middle; see-through at the banks, fuller in the middle.
    vec2 cl = fract(vWaterPos.xz);
    float dp = smoothstep(0.0, 1.0, mix(mix(vDeep.x, vDeep.w, cl.x), mix(vDeep.y, vDeep.z, cl.x), cl.y));
    diffuseColor.rgb = mix(uShallow, uDeep, dp);
    diffuseColor.a = mix(${WATER_TINT.alpha[0].toFixed(2)}, ${WATER_TINT.alpha[1].toFixed(2)}, dp);
    // A calm shimmer and slow soft light streaks drifting across (fewer over the shallows, where the foam already speaks).
    float w = sin(vWaterPos.x * 2.7 + t * 0.6) * sin(vWaterPos.z * 2.3 - t * 0.5);
    float s = sin(dot(vWaterPos.xz, vec2(0.9, 0.55)) * 3.4 + t * 0.55 + sin(vWaterPos.z * 1.1 - t * 0.35) * 1.6);
    float streak = smoothstep(0.82, 0.97, s) * (0.35 + 0.65 * dp);
    diffuseColor.rgb *= (1.0 + w * 0.06) * vShade;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.94, 1.0), streak * 0.22 * step(0.99, vShade));
    // Distance (blocks) to the nearest shore edge of this column (flags are the same on all 4 corners of a top quad).
    vec2 l = fract(vWaterPos.xz);
    float d = 9.0;
    d = min(d, mix(9.0, 1.0 - l.x, step(0.5, vEdges.x)));
    d = min(d, mix(9.0, l.x, step(0.5, vEdges.y)));
    d = min(d, mix(9.0, 1.0 - l.y, step(0.5, vEdges.z)));
    d = min(d, mix(9.0, l.y, step(0.5, vEdges.w)));
    float edge = ${WATER_FOAM.width.toFixed(3)} + ${WATER_FOAM.wobble.toFixed(3)} * sin(uTime * 1.6 * live + (vWaterPos.x + vWaterPos.z) * 3.1);
    float top = step(0.99, vShade);
    float foam = (1.0 - smoothstep(0.03, edge, d)) * top;
    // A second faint ring a little out from the bank that drifts in and out (a lap of the water).
    float lap = 0.5 + 0.5 * sin(t * 0.8 + (vWaterPos.x - vWaterPos.z) * 0.7);
    float ringAt = edge + 0.06 + 0.1 * lap;
    float ring = (1.0 - smoothstep(0.0, 0.045, abs(d - ringAt))) * 0.35 * top;
    foam = max(foam, ring);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.97, 1.0), foam * 0.85);
    diffuseColor.a = mix(diffuseColor.a, 0.96, foam);
  }`,
      );
  };

  const nx = Math.ceil(g.w / REALM_CHUNK);
  const nz = Math.ceil(g.d / REALM_CHUNK);
  const key = (cx: number, cz: number): number => cz * nx + cx;
  const meshes = new Map<number, THREE.Mesh>();
  const dirty = new Set<number>();
  const buildMs = { last: 0, max: 0 };
  let first = true;
  let cullTest: ((box: THREE.Box3, casts: boolean) => boolean) | null = null;
  const live = (cx: number, cz: number): boolean =>
    cx >= 0 && cz >= 0 && cx < nx && cz < nz && (cx + 1) * REALM_CHUNK > g.x0 && cx * REALM_CHUNK < g.x0 + g.size && (cz + 1) * REALM_CHUNK > g.z0 && cz * REALM_CHUNK < g.z0 + g.size;
  for (let cz = 0; cz < nz; cz++) for (let cx = 0; cx < nx; cx++) if (live(cx, cz)) dirty.add(key(cx, cz));

  const build = (k: number): void => {
    const t0 = performance.now();
    const cx = k % nx;
    const cz = Math.floor(k / nx);
    const old = meshes.get(k);
    if (old) {
      old.geometry.dispose();
      group.remove(old);
      meshes.delete(k);
    }
    const w = meshWater(g, cx, cz);
    if (w.idx.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(w.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(w.nrm, 3));
      geo.setAttribute('aWave', new THREE.Float32BufferAttribute(w.wave, 1));
      geo.setAttribute('aEdges', new THREE.Float32BufferAttribute(w.edges, 4));
      geo.setAttribute('aShade', new THREE.Float32BufferAttribute(w.shade, 1));
      geo.setAttribute('aDeep', new THREE.Float32BufferAttribute(w.deep, 4));
      geo.setIndex(w.idx);
      geo.computeBoundingSphere();
      if (geo.boundingSphere) geo.boundingSphere.radius += WATER_WAVE.amp;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = 'realmWaterChunk';
      mesh.renderOrder = 1;
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      mesh.matrixAutoUpdate = false;
      mesh.userData.quads = w.idx.length / 6;
      // G2-1: the world box for cull() (the wave lifts and drops the surface by its amplitude).
      geo.computeBoundingBox();
      mesh.userData.cullBox = geo.boundingBox!.clone().expandByScalar(WATER_WAVE.amp);
      mesh.visible = !cullTest || cullTest(mesh.userData.cullBox as THREE.Box3, false);
      group.add(mesh);
      meshes.set(k, mesh);
    }
    buildMs.last = performance.now() - t0;
    buildMs.max = Math.max(buildMs.max, buildMs.last);
  };

  const mark = (cx: number, cz: number): void => {
    if (live(cx, cz)) dirty.add(key(cx, cz));
  };

  return {
    group,
    dirtyChunk(cx, cz) {
      mark(cx, cz);
      // Side faces and shore foam read one cell across the border.
      mark(cx - 1, cz);
      mark(cx + 1, cz);
      mark(cx, cz - 1);
      mark(cx, cz + 1);
    },
    changed(x, z) {
      const cx = Math.floor(x / REALM_CHUNK);
      const cz = Math.floor(z / REALM_CHUNK);
      mark(cx, cz);
      const lx = x - cx * REALM_CHUNK;
      const lz = z - cz * REALM_CHUNK;
      if (lx === 0) mark(cx - 1, cz);
      if (lx === REALM_CHUNK - 1) mark(cx + 1, cz);
      if (lz === 0) mark(cx, cz - 1);
      if (lz === REALM_CHUNK - 1) mark(cx, cz + 1);
    },
    flush() {
      if (dirty.size === 0) return;
      let n = 0;
      for (const k of dirty) {
        if (!first && n >= MAX_PER_FLUSH) break;
        dirty.delete(k);
        build(k);
        n++;
      }
      first = false;
    },
    update(t) {
      uTime.value = t;
    },
    setCalm(calm) {
      uAmp.value = calm ? 0 : WATER_WAVE.amp;
    },
    cull(needs) {
      cullTest = needs;
      for (const m of meshes.values()) m.visible = needs(m.userData.cullBox as THREE.Box3, false);
    },
    dispose() {
      for (const m of meshes.values()) m.geometry.dispose();
      meshes.clear();
      group.clear();
      mat.dispose();
    },
    stats() {
      let quads = 0;
      let shown = 0;
      for (const m of meshes.values()) {
        quads += (m.userData.quads as number) ?? 0;
        if (m.visible) shown++;
      }
      return { meshes: meshes.size, quads, shown, buildMs: { ...buildMs } };
    },
  };
}
