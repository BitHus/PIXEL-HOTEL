// TM2 TOWN LOOK PASS: CHIMNEY SMOKE for the whole town as ONE InstancedMesh (1 draw call): SMOKE_PUFFS soft puffs per chimney, 2
// triangles each (24 DEC: round pictures that face the camera; the solid balls looked like snowballs hanging in the air), no shadows. A puff rises, drifts with a light wind, grows
// and shrinks away at the top. Under REDUCED MOTION the puffs stand still (a frozen plume); on LOW quality the mesh is hidden and nothing
// updates. smokePuff() is the pure step (tested). Looks only.
import * as THREE from 'three';
import { activeQuality } from '../core/qualityStage3d.ts';
import { reducedMotion } from '../kit.ts';

export const SMOKE_PUFFS = 3;
/** Seconds a puff takes from the chimney to the top of its plume. */
export const SMOKE_RISE_S = 6;
/** How high a puff rises and how far the wind carries it (cells). */
export const SMOKE_HEIGHT = 1.7;
export const SMOKE_DRIFT = 0.55;

/** Where puff `k` of chimney `i` is in its rise, 0 (at the chimney) to 1 (gone), at time t seconds. Chimneys are out of step. */
export function smokePhase(i: number, k: number, t: number): number {
  const u = t / SMOKE_RISE_S + k / SMOKE_PUFFS + i * 0.37;
  return u - Math.floor(u);
}

/** The frozen plume of reduced motion: the puffs of a chimney spread evenly up the rise (none at size 0), chimneys a little apart. */
export function smokeStillPhase(i: number, k: number): number {
  return (k + 0.4 + (i % 3) * 0.1) / SMOKE_PUFFS;
}

/** One puff at phase u: its offset from the chimney top (cells) and its size (0 at both ends of the rise). */
export function smokePuff(u: number, sway = 0): { x: number; y: number; z: number; s: number } {
  const v = Math.min(1, Math.max(0, u));
  const grow = Math.min(1, v * 6);
  const fade = Math.min(1, (1 - v) * 2.5);
  return {
    x: v * v * SMOKE_DRIFT + Math.sin(sway + v * 5) * 0.05 * v,
    y: 0.08 + v * SMOKE_HEIGHT,
    z: -v * v * SMOKE_DRIFT * 0.4,
    s: (0.13 + v * 0.2) * grow * fade,
  };
}

export interface TownSmoke {
  mesh: THREE.InstancedMesh;
  /** Every frame (t in seconds). */
  update(t: number): void;
}

/** A round soft cloud: full in the middle, nothing at the rim. */
function puffPicture(): THREE.DataTexture {
  const n = 32;
  const d = new Uint8Array(n * n * 4).fill(255);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = Math.min(1, Math.hypot(x - 15.5, y - 15.5) / 15.5);
      d[(y * n + x) * 4 + 3] = Math.round(255 * (1 - r * r) ** 2);
    }
  const t = new THREE.DataTexture(d, n, n);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const smokeMat = new THREE.MeshLambertMaterial({ color: '#d5d5d8', map: puffPicture(), transparent: true, opacity: 0.62, depthWrite: false });
smokeMat.onBeforeCompile = (s) => {
  // The puff keeps its place and size and turns its face to the camera.
  s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mvPosition.xy += position.xy * length(instanceMatrix[0].xyz);
    gl_Position = projectionMatrix * mvPosition;`);
};
smokeMat.customProgramCacheKey = () => 'townSmoke';

/** A chimney the smoke rises from; s = how much bigger its puffs are (SQ5: the tavern's), the plume rising up to 1.4x higher with them. */
export interface SmokeChimney {
  x: number;
  y: number;
  z: number;
  s?: number;
}

/** How much higher a plume of puff size factor s rises (1 for a house, at most 1.4x). */
export const plumeRise = (s = 1): number => Math.min(1.4, Math.max(1, 1 + (s - 1) * 0.6));

export function createTownSmoke(chimneys: readonly SmokeChimney[]): TownSmoke {
  const count = chimneys.length * SMOKE_PUFFS;
  const puff = new THREE.PlaneGeometry(3, 3).toNonIndexed();
  const nor = puff.getAttribute('normal'); // lit from above, whatever way the picture faces
  for (let i = 0; i < nor.count; i++) nor.setXYZ(i, 0, 1, 0);
  const mesh = new THREE.InstancedMesh(puff, smokeMat, Math.max(1, count));
  mesh.count = count;
  mesh.name = 'town-smoke';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  // The puffs are spread over the whole town and move every frame: one fixed, generous test would never cull anyway.
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const turn = new THREE.Euler();
  const place = (t: number | null): void => {
    chimneys.forEach((c, i) => {
      for (let k = 0; k < SMOKE_PUFFS; k++) {
        const u = t === null ? smokeStillPhase(i, k) : smokePhase(i, k, t);
        const p = smokePuff(u, i * 1.3 + k);
        const big = c.s ?? 1;
        const rise = plumeRise(big);
        pos.set(c.x + p.x * rise, c.y + p.y * rise, c.z + p.z * rise);
        q.setFromEuler(turn.set(0, i + k * 0.9 + u * 1.5, 0));
        m.compose(pos, q, scale.set(p.s * big, p.s * 0.85 * big, p.s * big));
        mesh.setMatrixAt(i * SMOKE_PUFFS + k, m);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  place(null);
  let still = false;
  return {
    mesh,
    update(t) {
      const low = activeQuality()?.tier === 'low';
      mesh.visible = !low && count > 0;
      if (low) return;
      if (reducedMotion()) {
        if (!still) place(null);
        still = true;
        return;
      }
      still = false;
      place(t);
    },
  };
}
