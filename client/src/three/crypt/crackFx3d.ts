// THE LID WARDEN'S CRACK (S27v-3, 27 Dec; draw only, the rule is shared foeMoves.ts 'quake'): where the maul came down the floor stays split
// for about a second, exactly as long as the lane that hurt and never wider. A dark jagged split with broken pale edges and side cracks, thin
// at the far end. It tears open away from the warden, stands, and fades. Reduced motion: it is there at once. Perf: one mesh and one draw call
// per crack, a pool of two (the rule allows two blows at once), nothing while hidden.
import * as THREE from 'three';
import { QUAKE_HIT_PX, QUAKE_LEN_PX, DUNGEON_BLOCK } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

export const CRACK_S = 1.1;
const OPEN_S = 0.12;
const FADE_FROM_S = 0.55;
const LEN = QUAKE_LEN_PX / DUNGEON_BLOCK;
const HALF = QUAKE_HIT_PX / DUNGEON_BLOCK;

/** How far it is torn open (0..1 of its length) and how strong it shows, `age` s after the blow. Pure. */
export function crackAt(age: number, reduced: boolean): { open: number; alpha: number } {
  if (age < 0 || age >= CRACK_S) return { open: 0, alpha: 0 };
  return { open: reduced ? 1 : Math.min(1, 0.15 + age / OPEN_S), alpha: age < FADE_FROM_S ? 1 : 1 - (age - FADE_FROM_S) / (CRACK_S - FADE_FROM_S) };
}

/** Points (side as a share of the lane's half width, along in units) and the half width there: the main split and its side cracks. */
const MAIN: readonly (readonly [number, number, number])[] = [[0, 0.25, 0], [0.22, 0.62, 0.095], [-0.2, 1.0, 0.075], [0.12, 1.4, 0.09], [-0.26, 1.85, 0.065], [0.14, 2.3, 0.07], [-0.12, 2.8, 0.05], [0.18, 3.3, 0.04], [0, LEN, 0]];
const SIDES: readonly (readonly (readonly [number, number, number])[])[] = [
  [[0.2, 0.62, 0.07], [0.55, 0.85, 0.05], [0.84, 1.25, 0]],
  [[-0.18, 1.0, 0.07], [-0.5, 1.15, 0.05], [-0.86, 1.6, 0]],
  [[0.12, 1.42, 0.06], [0.48, 1.72, 0.045], [0.8, 2.1, 0]],
  [[-0.24, 1.85, 0.06], [-0.55, 2.15, 0.04], [-0.74, 2.55, 0]],
  [[0.13, 2.3, 0.05], [0.42, 2.6, 0.035], [0.66, 3.0, 0]],
];

/** The flat split along +z, the pale broken edge under the dark. */
export function crackGeo(): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const strip = (line: readonly (readonly [number, number, number])[], color: string, lip: number, y: number): void => {
    const c = new THREE.Color(color);
    const base = pos.length / 3;
    line.forEach(([side, z, w], i) => {
      const half = w > 0 ? w + lip : 0;
      for (const s of [-1, 1]) {
        pos.push(Math.max(-HALF, Math.min(HALF, side * HALF + s * half)), y, z);
        col.push(c.r, c.g, c.b);
      }
      const b = base + i * 2;
      if (i < line.length - 1) idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    });
  };
  for (const [color, lip, y] of [[hex('silver'), 0.035, 0], [hex('ink'), 0, 0.004]] as const) for (const line of [...SIDES, MAIN]) strip(line, color, lip, y);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

// A little nearer the camera than the floor (as the danger shapes, foeTells3d.ts), so no tile edge cuts through it.
const VERT = 'attribute vec3 color; varying vec3 vC; varying float vZ; void main() { vC = color; vZ = position.z; vec4 c = modelViewMatrix * vec4(position, 1.0); c.z += 0.3; gl_Position = projectionMatrix * c; }';
const FRAG = 'uniform float uEnd; uniform float uAlpha; varying vec3 vC; varying float vZ; void main() { if (vZ > uEnd) discard; gl_FragColor = vec4(vC, uAlpha);\n#include <colorspace_fragment>\n}';

export class CrackFx3d {
  private readonly geo = crackGeo();
  private readonly pool: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; at: number; len: number }[];

  constructor(parent: THREE.Object3D) {
    this.pool = [0, 1].map(() => {
      const mat = new THREE.ShaderMaterial({ uniforms: { uEnd: { value: 0 }, uAlpha: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 19; // under a new danger shape
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      parent.add(mesh);
      return { mesh, mat, at: -9, len: 0 };
    });
  }

  /** The maul came down at (x, z) (world units); the crack runs `len` units toward (dx, dz): a wall cuts it off. */
  play(x: number, z: number, dx: number, dz: number, len: number, t: number): void {
    const c = this.pool.reduce((a, b) => (!a.mesh.visible ? a : !b.mesh.visible || b.at < a.at ? b : a));
    c.at = t;
    c.len = Math.min(LEN, len);
    c.mesh.position.set(x, 0.03, z);
    c.mesh.rotation.y = Math.atan2(dx, dz);
    c.mesh.visible = true;
  }

  update(t: number, reduced: boolean): void {
    for (const c of this.pool) {
      if (!c.mesh.visible) continue;
      const { open, alpha } = crackAt(t - c.at, reduced);
      c.mesh.visible = alpha > 0;
      c.mat.uniforms.uEnd!.value = c.len * open;
      c.mat.uniforms.uAlpha!.value = alpha;
    }
  }

  clear(): void {
    for (const c of this.pool) c.mesh.visible = false;
  }
}
