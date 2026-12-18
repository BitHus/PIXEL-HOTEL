// BIG-BEACH-1: the waves that run up the town beach, ONE mesh (one draw call) on the sand: wet sand that dries slowly, a thin
// sheet of water whose edge follows the shoreWave height field, and a foam line that rides the front and then fades at the
// high-water mark while the water slides back. Positions and vertex colours are rewritten each frame (about 1.6k vertices); no
// water blocks, no shader of our own. Display only.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { STILL_RUN, STILL_WET, type ShoreShape, waveAt, wetness, runUp } from './shoreWave.ts';

const X0 = -12.3, X1 = 12.3, STEP = 0.25;
const COLS = Math.round((X1 - X0) / STEP) + 1;
const WET_ROWS = 9;
/** Rows: wet sand, the water sheet (front, behind the front, out over the shelf) and the foam lace (inner, outer). */
const SHEET_ROWS = 3, FOAM_ROWS = 2;
const ROWS = WET_ROWS + SHEET_ROWS + FOAM_ROWS;
const Y_WET = 0.004, Y_SHEET = 0.012, Y_FOAM = 0.019;

const rgb = (name: PaletteName) => new THREE.Color(hex(name));

export function createBeachSwash(parent: THREE.Object3D, shape: ShoreShape, snow = false) {
  const n = COLS * ROWS;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 4);
  const index: number[] = [];
  // Rows of one band are joined to each other only (the bands overlap in z and draw in order: wet, sheet, foam).
  const band = (first: number, rows: number) => {
    for (let r = first; r < first + rows - 1; r++) for (let c = 0; c < COLS - 1; c++) {
      const a = r * COLS + c, b = a + 1, d = a + COLS, e = d + 1;
      index.push(a, d, b, b, d, e);
    }
  };
  band(0, WET_ROWS);
  band(WET_ROWS, SHEET_ROWS);
  band(WET_ROWS + SHEET_ROWS, FOAM_ROWS);
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const colAttr = new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', colAttr);
  geo.setIndex(index);
  const normals = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) normals[i * 3 + 1] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.55, metalness: 0 });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'beach swash';
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.receiveShadow = true;
  parent.add(mesh);

  // Wet sand reads darker on sand and greyer on snow; the water is the shelf's cyan, the foam warm white.
  const wetC = rgb(snow ? 'silver' : 'tan'), waterC = rgb('cyan'), edgeC = rgb('sky'), foamC = rgb('white');
  const set = (i: number, x: number, y: number, z: number, c: THREE.Color, a: number) => {
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    col[i * 4] = c.r; col[i * 4 + 1] = c.g; col[i * 4 + 2] = c.b; col[i * 4 + 3] = a;
  };
  const top = shape.maxRun + 0.35;

  /** `t` = wall clock in seconds; `still` = reduced motion: a steady shoreline, no rolling. */
  function update(t: number, still: boolean) {
    for (let c = 0; c < COLS; c++) {
      const x = X0 + c * STEP;
      // Fade the strip out at both ends, where the rocks take over.
      const end = Math.min(1, (X1 - Math.abs(x)) / 1.2);
      const rest = shape.rest(x);
      let line: number, foamZ: number, foamA: number;
      if (still) {
        line = rest - shape.maxRun * STILL_RUN;
        foamZ = line;
        foamA = 0.55;
      } else {
        const w = waveAt(shape, t, x);
        line = w.line;
        // The lace rides the front up; on the way back it stays at the high-water mark and fades.
        const q = (w.p - shape.riseShare) / (1 - shape.riseShare);
        foamZ = w.rising ? line : w.peak;
        foamA = w.rising ? 0.95 : 0.95 * Math.max(0, 1 - q * 1.6) ** 1.5;
        // A fresh wave's lace grows in from nothing at the calm edge.
        if (w.rising) foamA *= Math.min(1, runUp(shape, w.p) * 4);
      }
      const lace = 0.65 + 0.35 * Math.sin(x * 7.3 + 1.1) * Math.sin(x * 2.9);
      for (let r = 0; r < WET_ROWS; r++) {
        // Rows run toward the sea (growing z), so every band's triangles face up.
        const z = rest + 0.15 - top * (1 - r / (WET_ROWS - 1));
        const wet = still ? Math.max(0, Math.min(1, ((rest - z) / shape.maxRun - STILL_WET) / -0.3)) : wetness(shape, t, x, z);
        set(r * COLS + c, x, Y_WET, z, wetC, 0.45 * wet * end);
      }
      const s = WET_ROWS * COLS + c;
      set(s, x, Y_SHEET, line, edgeC, 0.5 * end);
      set(s + COLS, x, Y_SHEET, Math.min(rest + 0.3, line + 0.22), waterC, 0.66 * end);
      set(s + 2 * COLS, x, Y_SHEET, rest + 0.5, waterC, 0);
      const f = (WET_ROWS + SHEET_ROWS) * COLS + c;
      set(f, x, Y_FOAM, foamZ - 0.045, foamC, foamA * lace * end);
      set(f + COLS, x, Y_FOAM, foamZ + 0.09, foamC, foamA * lace * end * 0.55);
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }
  update(0, true);
  return {
    mesh,
    update,
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      material.dispose();
    },
  };
}
