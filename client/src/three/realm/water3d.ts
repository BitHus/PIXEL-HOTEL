// REALM WATER 3D (STATUS NEXT 4; rules shared/src/realm/water.ts, NOTES REALM WATER 3D): EVERY water cell of the realm grid (natural:
// the W6 pond, gen 2 lake / river / sea; placed: realm.water laid back by decodeRealm / syncChunks) drawn as see-through water, one mesh
// per column chunk with ONE shared material (so a 24 x 24 land adds at most 4 draw calls; empty chunks add none):
// - a TOP quad per column whose cell above is air, WATER_TOP up in the cell (the W6 pond height, where the bobber floats);
// - SIDE quads where a water cell meets air (a pour on a ledge, a stepped bank); water against a block or water draws nothing;
// - a gentle wave in the vertex shader (aWave = 1 on surface corners, sides follow so no crack opens), 0 with reduced motion;
// - a thin shore foam along every top edge that meets a non-water column (aEdges: +x, -x, +z, -z flags per quad; the shader measures the
//   distance to the nearest flagged edge inside the cell, so a 1-column puddle gets a ring, not a white tile) and a slow shimmer.
// Meshing is plain loops over the chunk (16 x 16 x REALM_H getCell, well under a millisecond), so it runs here on the main thread and
// not in the OW1 worker: only chunks whose water changed are rebuilt (dirtyChunk), at most MAX_PER_FLUSH a frame after the first build.
// Water is never walkable (shared walk.ts: not solid, never stood in); this file only draws.
import * as THREE from 'three';
import { getCell, inside, PALETTE, PALETTE_NAMES, type PaletteName, R_AIR, R_WATER, REALM_CHUNK, REALM_POND_WATER_TOP, type RealmGrid } from '@pixel-hotel/shared';

/** The water surface sits this far up in its top cell (the W6 pond's height: bobbers, casts and the old pond agree). */
export const WATER_TOP = REALM_POND_WATER_TOP;
/** The wave: height (blocks) and speed. PROPOSAL look. */
export const WATER_WAVE = { amp: 0.035, speed: 1.2 } as const;
/** The shore foam line: width (blocks) and how much it breathes (the W6 pond's numbers). */
export const WATER_FOAM = { width: 0.2, wobble: 0.05 } as const;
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
  const m: WaterMesh = { pos: [], nrm: [], wave: [], edges: [], shade: [], idx: [] };
  const x0 = cx * REALM_CHUNK;
  const z0 = cz * REALM_CHUNK;
  const quad = (
    c: readonly (readonly [number, number, number])[],
    n: readonly [number, number, number],
    wave: readonly number[],
    edges: readonly number[],
    shade: number,
  ): void => {
    const b = m.pos.length / 3;
    for (let i = 0; i < 4; i++) {
      m.pos.push(c[i]![0], c[i]![1], c[i]![2]);
      m.nrm.push(n[0], n[1], n[2]);
      m.wave.push(wave[i]!);
      m.edges.push(edges[0]!, edges[1]!, edges[2]!, edges[3]!);
      m.shade.push(shade);
    }
    m.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  /** 1 when column (x, z) holds no water at level y (that edge is a shore). */
  // Past the window's edge (the gen 2 sea runs off it) is open sea: no foam line along the edge of the land.
  const shoreAt = (x: number, y: number, z: number): number => (!inside(g, x, 0, z) || isWater(g, x, y, z) ? 0 : 1);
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
  dispose(): void;
  /** Chunk meshes on screen, water quads and the last / max rebuild ms (e2e, ?stats). */
  stats(): { meshes: number; quads: number; buildMs: { last: number; max: number } };
}

export function createWater3d(g: RealmGrid, opts: { calm?: boolean } = {}): Water3d {
  const group = new THREE.Group();
  group.name = 'realmWater';
  const uTime = { value: 0 };
  const uAmp = { value: opts.calm ? 0 : WATER_WAVE.amp };
  const mat = new THREE.MeshStandardMaterial({
    color: hex('sky'),
    transparent: true,
    opacity: 0.8,
    roughness: 0.3,
    metalness: 0,
    emissive: new THREE.Color(hex('navy')),
    emissiveIntensity: 0.2,
    depthWrite: false,
  });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime, uAmp });
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aWave;\nattribute vec4 aEdges;\nattribute float aShade;\nuniform float uTime;\nuniform float uAmp;\nvarying vec3 vWaterPos;\nvarying vec4 vEdges;\nvarying float vShade;',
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
  }`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uAmp;\nvarying vec3 vWaterPos;\nvarying vec4 vEdges;\nvarying float vShade;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  {
    // A calm shimmer (still with reduced motion: uAmp 0 freezes it) and the shore foam that breathes a little.
    float live = step(0.0001, uAmp);
    float w = sin(vWaterPos.x * 2.7 + uTime * 0.9 * live) * sin(vWaterPos.z * 2.3 - uTime * 0.7 * live);
    diffuseColor.rgb *= (1.0 + w * 0.07) * vShade;
    // Distance (blocks) to the nearest shore edge of this column (flags are the same on all 4 corners of a top quad).
    vec2 l = fract(vWaterPos.xz);
    float d = 9.0;
    d = min(d, mix(9.0, 1.0 - l.x, step(0.5, vEdges.x)));
    d = min(d, mix(9.0, l.x, step(0.5, vEdges.y)));
    d = min(d, mix(9.0, 1.0 - l.y, step(0.5, vEdges.z)));
    d = min(d, mix(9.0, l.y, step(0.5, vEdges.w)));
    float edge = ${WATER_FOAM.width.toFixed(3)} + ${WATER_FOAM.wobble.toFixed(3)} * sin(uTime * 1.6 * live + (vWaterPos.x + vWaterPos.z) * 3.1);
    float foam = (1.0 - smoothstep(0.02, edge, d)) * step(0.99, vShade);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), foam * 0.7);
    diffuseColor.a = mix(diffuseColor.a, 0.95, foam);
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
      if (uAmp.value > 0) mat.opacity = 0.8 + Math.sin(t * 0.8) * 0.03;
    },
    setCalm(calm) {
      uAmp.value = calm ? 0 : WATER_WAVE.amp;
      if (calm) mat.opacity = 0.8;
    },
    dispose() {
      for (const m of meshes.values()) m.geometry.dispose();
      meshes.clear();
      group.clear();
      mat.dispose();
    },
    stats() {
      let quads = 0;
      for (const m of meshes.values()) quads += (m.userData.quads as number) ?? 0;
      return { meshes: meshes.size, quads, buildMs: { ...buildMs } };
    },
  };
}
