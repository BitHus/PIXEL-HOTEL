// C1 'DE KLAP' (22 Dec): the visible SLASH ARC of the player's hit (draw only, no rule). ONE reusable flat mesh: a fan that sweeps
// across the front of the doll, white at its leading edge to gold at its tail, additive, gone in SLASH_MS. Combo step 1 sweeps left to
// right, step 2 back (mirrored), both narrow; step 3 (the finisher) is the whole 120 degree cone of the rule (ACTION_CONE_DEG) out to
// the cleave reach, higher and brighter, so the arc shows what the blow really reaches. Red is danger only: this is never red.
// Perf: 1 draw call while an arc shows (none otherwise), 2 small geometries built once (about 100 triangles together).
import * as THREE from 'three';

/** How long one arc shows (ms). */
export const SLASH_MS = 160;
/** The finisher's arc (ms): a little longer, it is the heavy one. */
export const SLASH_FINISHER_MS = 220;
/** The fan's own angle (degrees): the plain steps, the finisher (= the rule's cone). */
export const SLASH_ARC_DEG = { plain: 70, finisher: 120 } as const;

export interface SlashShape {
  /** The fan's turn off the aim (rad): it sweeps from one side to the other. */
  yaw: number;
  /** 0..1. */
  opacity: number;
  scale: number;
  /** Height over the floor (world units). */
  y: number;
  /** -1 = mirrored (step 2 swings back). */
  side: 1 | -1;
  finisher: boolean;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** How long the arc of a combo step shows (ms). */
export function slashMs(step: number): number {
  return step === 3 ? SLASH_FINISHER_MS : SLASH_MS;
}

/** Pure: the arc of combo `step` (1..3) at progress k (0 = the blow lands, 1 = gone). Out fast, fading as it goes. */
export function slashShape(step: number, k: number): SlashShape {
  const c = clamp01(k);
  const finisher = step === 3;
  const side: 1 | -1 = step === 2 ? -1 : 1;
  const ease = 1 - (1 - c) * (1 - c); // fast first, slow at the end
  const travel = ((finisher ? 40 : 50) * Math.PI) / 180;
  return {
    yaw: side * (ease - 0.5) * travel,
    opacity: c >= 1 ? 0 : (1 - c) ** 1.5,
    scale: (finisher ? 1.0 : 0.92) + ease * (finisher ? 0.14 : 0.08),
    y: finisher ? 0.72 : 0.56,
    side,
    finisher,
  };
}

/** A flat fan around +z: `deg` wide, from r0 to r1, bright at the leading (+x) edge and the rim, black (= nothing, additive) at the tail. */
function fanGeo(deg: number, r0: number, r1: number, seg: number): THREE.BufferGeometry {
  const half = ((deg / 2) * Math.PI) / 180;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const white = new THREE.Color(0xffffff);
  const gold = new THREE.Color(0xfee761);
  const c = new THREE.Color();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const a = -half + t * half * 2;
    const lead = t ** 1.6;
    for (const [r, rim] of [[r0, 0.12], [(r0 + r1) / 2, 0.75], [r1, 1]] as const) {
      pos.push(Math.sin(a) * r, 0, Math.cos(a) * r);
      c.copy(gold).lerp(white, t * t * rim).multiplyScalar(lead * rim);
      col.push(c.r, c.g, c.b);
    }
    if (i < seg) {
      const b = i * 3;
      idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

export interface SlashFx3d {
  /** A hit landed: the arc of combo `step` from the avatar (world units) toward (dx, dz). */
  play(step: number, x: number, z: number, dx: number, dz: number, t: number): void;
  /** Each frame (t = the same clock, s): the avatar's place now, so the arc stays on the doll. */
  update(t: number, x: number, z: number): void;
  clear(): void;
  dispose(): void;
}

/** reachU = the player's hit reach, cleaveU = the finisher's reach (world units, from the rule's numbers). */
export function createSlashFx3d(parent: THREE.Object3D, reachU: number, cleaveU: number): SlashFx3d {
  const plain = fanGeo(SLASH_ARC_DEG.plain, reachU * 0.42, reachU, 8);
  const wide = fanGeo(SLASH_ARC_DEG.finisher, cleaveU * 0.36, cleaveU, 14);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const mesh = new THREE.Mesh(plain, mat);
  mesh.visible = false;
  mesh.renderOrder = 4;
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  parent.add(mesh);
  let at = -9;
  let step = 1;
  let aim = 0;
  return {
    play(s, x, z, dx, dz, t) {
      step = s === 2 || s === 3 ? s : 1;
      at = t;
      if (Math.hypot(dx, dz) > 1e-6) aim = Math.atan2(dx, dz);
      mesh.geometry = step === 3 ? wide : plain;
      mesh.position.set(x, 0.56, z);
      mesh.visible = true;
    },
    update(t, x, z) {
      if (!mesh.visible) return;
      const k = ((t - at) * 1000) / slashMs(step);
      if (k >= 1 || k < 0) {
        mesh.visible = false;
        return;
      }
      const sh = slashShape(step, k);
      mesh.position.set(x, sh.y, z);
      mesh.rotation.set(0, aim + sh.yaw, 0);
      mesh.scale.set(sh.scale * sh.side, 1, sh.scale);
      mat.opacity = sh.opacity;
    },
    clear() {
      mesh.visible = false;
    },
    dispose() {
      parent.remove(mesh);
      plain.dispose();
      wide.dispose();
      mat.dispose();
    },
  };
}
