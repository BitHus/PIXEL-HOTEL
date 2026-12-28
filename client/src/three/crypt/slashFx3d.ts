// C1 'DE KLAP' (22 Dec): the visible SLASH ARC of the player's hit (draw only, no rule). ONE reusable flat mesh: a fan that sweeps
// across the front of the doll: a crescent in three flat bands (white rim, butter, gold; C2: solid colour, the additive one was a haze
// on the dark floor), gone in SLASH_MS. Combo step 1 sweeps left to
// right, step 2 back (mirrored), both narrow; step 3 (the finisher) is the whole 120 degree cone of the rule (ACTION_CONE_DEG) out to
// the cleave reach, higher and brighter, so the arc shows what the blow really reaches. Red is danger only: this is never red.
// Perf: 1 draw call while an arc shows (none otherwise), 2 small geometries built once (about 100 triangles together).
import * as THREE from 'three';
import type { SlashLook, WeaponKind } from '@pixel-hotel/shared';

/** How long one arc shows (ms). */
export const SLASH_MS = 150; // 24 Dec: was 200 and 290, over everything: the doll went lost behind its own blow
/** The finisher's arc (ms): a little longer, it is the heavy one. */
export const SLASH_FINISHER_MS = 190;
/** The fan's own angle (degrees): the plain steps, the finisher (= the rule's cone). */
export const SLASH_ARC_DEG = { plain: 108, finisher: 120 } as const;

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
    opacity: c >= 1 ? 0 : c < 0.4 ? 1 : 1 - ((c - 0.4) / 0.6) ** 1.4, // it stands a moment, then goes
    scale: (finisher ? 1.0 : 0.92) + ease * (finisher ? 0.14 : 0.08),
    y: finisher ? 0.62 : 0.52, // chest high and lower: the doll's face stays free
    side,
    finisher,
  };
}

/** The crescent's bands from the rim inward: colour, and where each ends (share of the width). */
export type SlashBands = readonly (readonly [number, number])[];
const BANDS: SlashBands = [[0xffffff, 0.3], [0xfee761, 0.66], [0xfeae34, 1]];

/** CRYPT TIERS: your own slash gets a new look with a cleared tier (shared cryptTiers.ts slashLookOf). Never red: that is danger. */
export const SLASH_LOOKS: Readonly<Record<SlashLook, { bands: SlashBands; echo?: boolean }>> = {
  plain: { bands: BANDS },
  silver: { bands: [[0xffffff, 0.42], [0xc0cbdc, 0.74], [0x8b9bb4, 1]] },
  moon: { bands: [[0xffffff, 0.24], [0x2ce8f5, 0.62], [0x0099db, 1]] },
  ghost: { bands: [[0xffffff, 0.2], [0x2ce8f5, 0.5], [0xb55088, 1]], echo: true },
};
/** The ghost slash's echo: a fainter arc this long (ms) behind the first. */
export const SLASH_ECHO_MS = 70;
const ECHO_OPACITY = 0.45;

/** C6: a skeleton's sweep: bone white to blood red (red = danger, it is his blow). */
export const FOE_BANDS: SlashBands = [[0xffffff, 0.22], [0xf6757a, 0.55], [0xe43b44, 1]];

/** A flat crescent round +z: `deg` wide, its rim at r1, thickest (down to r0) near the leading (+x) end, a point at both ends. */
function fanGeo(deg: number, r0: number, r1: number, seg: number, bands: SlashBands): THREE.BufferGeometry {
  const half = ((deg / 2) * Math.PI) / 180;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const width = (t: number): number => (r1 - r0) * Math.sin(Math.PI * t ** 1.7) ** 0.8;
  let from = 0;
  for (const [hexColor, to] of bands) {
    const c = new THREE.Color(hexColor);
    const base = pos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      const a = -half + t * half * 2;
      const w = i === 0 || i === seg ? 0 : width(t);
      for (const k of [from, to]) {
        const r = r1 - w * k;
        pos.push(Math.sin(a) * r, 0, Math.cos(a) * r);
        col.push(c.r, c.g, c.b);
      }
      if (i < seg) {
        const b = base + i * 2;
        idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
      }
    }
    from = to;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/** WEAPONS IN THE HAND: the same arc in the hand of another weapon. `tilt` = how it leans per combo step (radians; an axe comes down and goes back up).
 *  The mace's plain blows are a short heavy fan, the spear's a long thin stab that shoots out instead of sweeping. The finisher stays the whole
 *  cone for every kind: that is what the rule hits. */
export const KIND_ARC: Readonly<Record<WeaponKind, { deg: number; from: number; tilt: readonly [number, number, number]; stab?: boolean }>> = {
  sword: { deg: SLASH_ARC_DEG.plain, from: 0.68, tilt: [0, 0, 0] },
  axe: { deg: 96, from: 0.56, tilt: [0.55, -0.5, 0] },
  mace: { deg: 58, from: 0.45, tilt: [0, 0, 0] },
  spear: { deg: 17, from: 0.12, tilt: [0, 0, 0], stab: true },
};

export interface SlashFx3d {
  /** A hit landed: the arc of combo `step` from the avatar (world units) toward (dx, dz). */
  play(step: number, x: number, z: number, dx: number, dz: number, t: number, kind?: WeaponKind): void;
  /** Each frame (t = the same clock, s): the avatar's place now, so the arc stays on the doll. */
  update(t: number, x: number, z: number): void;
  clear(): void;
  dispose(): void;
}

/** reachU = the player's hit reach, cleaveU = the finisher's reach (world units, from the rule's numbers). */
export function createSlashFx3d(parent: THREE.Object3D, reachU: number, cleaveU: number, bands: SlashBands = BANDS, echo = false): SlashFx3d {
  const fans = new Map<WeaponKind, THREE.BufferGeometry>();
  /** The plain blow of a kind, built when it is first struck. */
  const fanOf = (k: WeaponKind): THREE.BufferGeometry => {
    let g = fans.get(k);
    if (!g) fans.set(k, (g = fanGeo(KIND_ARC[k].deg, reachU * KIND_ARC[k].from, reachU, 12, bands)));
    return g;
  };
  let kind: WeaponKind = 'sword';
  const plain = fanOf('sword');
  const wide = fanGeo(SLASH_ARC_DEG.finisher, cleaveU * 0.62, cleaveU, 18, bands);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }); // depth-tested: it goes round the bodies, never over a face
  const mesh = new THREE.Mesh(plain, mat);
  mesh.visible = false;
  mesh.renderOrder = 21; // over the danger circle
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  parent.add(mesh);
  const ghostMat = echo ? mat.clone() : null;
  const ghost = ghostMat ? new THREE.Mesh(plain, ghostMat) : null;
  if (ghost) {
    ghost.visible = false;
    ghost.renderOrder = 20; // under the arc itself
    ghost.frustumCulled = false;
    ghost.raycast = () => {};
    parent.add(ghost);
  }
  const lay = (m: THREE.Mesh, sh: SlashShape, x: number, z: number, k: number): void => {
    const arc = KIND_ARC[kind];
    const stab = arc.stab === true && !sh.finisher;
    m.position.set(x, sh.y, z);
    m.rotation.set(0, aim + (stab ? 0 : sh.yaw), arc.tilt[step - 1]!, 'YXZ');
    m.scale.set(sh.scale * sh.side, 1, stab ? sh.scale * Math.min(1, 0.6 + k * 1.2) : sh.scale);
  };
  let at = -9;
  let step = 1;
  let aim = 0;
  return {
    play(s, x, z, dx, dz, t, k = 'sword') {
      kind = k;
      step = s === 2 || s === 3 ? s : 1;
      at = t;
      if (Math.hypot(dx, dz) > 1e-6) aim = Math.atan2(dx, dz);
      mesh.geometry = step === 3 ? wide : fanOf(kind);
      mesh.position.set(x, 0.8, z);
      mesh.visible = true;
      if (ghost) {
        ghost.geometry = mesh.geometry;
        ghost.visible = false; // it starts SLASH_ECHO_MS later (update)
      }
    },
    update(t, x, z) {
      if (ghost && ghostMat) {
        const e = ((t - at) * 1000 - SLASH_ECHO_MS) / slashMs(step);
        ghost.visible = e >= 0 && e < 1;
        if (ghost.visible) {
          const sh = slashShape(step, e);
          lay(ghost, sh, x, z, e);
          ghostMat.opacity = sh.opacity * ECHO_OPACITY;
        }
      }
      if (!mesh.visible) return;
      const k = ((t - at) * 1000) / slashMs(step);
      if (k >= 1 || k < 0) {
        mesh.visible = false;
        return;
      }
      const sh = slashShape(step, k);
      lay(mesh, sh, x, z, k);
      mat.opacity = sh.opacity;
    },
    clear() {
      mesh.visible = false;
      at = -9;
      if (ghost) ghost.visible = false;
    },
    dispose() {
      parent.remove(mesh);
      if (ghost) parent.remove(ghost);
      ghostMat?.dispose();
      for (const g of fans.values()) g.dispose();
      wide.dispose();
      mat.dispose();
    },
  };
}
