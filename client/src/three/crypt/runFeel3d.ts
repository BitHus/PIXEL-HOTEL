// RUN 3D-3 fight feel, shared by the crypt and the mine (draw-only, no rule): the WIND-UP TELL (a red ring on the ground under an
// enemy that fills while it winds up, drawn over pillars and walls so it is never hidden, plus a red outline flash on the body), the
// enemy's visual KNOCKBACK after a hit (the rule's position stays), and the avatar's swing hook (Character.gesture 'swing' / 'chop',
// added by the artist in people/pose3d.ts; an unknown gesture is a no-op there). The wind-up length is read from the run state (the
// first windupMs seen when it starts), so each enemy's own length counts and no number is fixed here.
import * as THREE from 'three';

/** How long one swing gesture lasts (ms; a sword arc / pickaxe chop). */
export const SWING_MS = 220;
/** Hit-stop: the enemies freeze this long on a hit (s). */
export const HIT_STOP_S = 0.06;
/** Visual knockback of a hit enemy: distance (world units) and length (s). */
const KNOCK_U = 0.18;
const KNOCK_S = 0.16;

/** Plays the swing ('swing' sword, 'chop' pickaxe) on the avatar if the pose set knows it (guarded hook). */
export function playSwing(c: { gesture: (g: never, ms?: number) => void }, g: 'swing' | 'chop'): void {
  try {
    (c.gesture as (g: string, ms?: number) => void)(g, SWING_MS);
  } catch {
    /* an older pose set: no swing */
  }
}

/** Q9: how long the roll's squash plays (s), about the rule's DODGE_ROLL_MS. */
export const ROLL_ANIM_S = 0.26;

/** Q9 roll look on a body root, k = 0..1 through the roll: low and wide in the middle, back to 1 at the ends (k >= 1 = plain). */
export function rollSquash(root: { scale: { set(x: number, y: number, z: number): unknown } }, k: number): void {
  if (k <= 0 || k >= 1) {
    root.scale.set(1, 1, 1);
    return;
  }
  const s = Math.sin(Math.PI * k);
  root.scale.set(1 + 0.2 * s, 1 - 0.38 * s, 1 + 0.2 * s);
}

/** Hull thickness of the wind-up outline (world units). */
const HULL_U = 0.035;
const hulls = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** The geometry with every vertex pushed out along its normal (cached per source geometry; scaled copy if it has no normals). */
function hullOf(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const hit = hulls.get(g);
  if (hit) return hit;
  const h = g.clone();
  const pos = h.getAttribute('position');
  const nor = h.getAttribute('normal');
  if (pos && nor) {
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(i, pos.getX(i) + nor.getX(i) * HULL_U, pos.getY(i) + nor.getY(i) * HULL_U, pos.getZ(i) + nor.getZ(i) * HULL_U);
    }
    pos.needsUpdate = true;
  } else h.scale(1.14, 1.14, 1.14);
  hulls.set(g, h);
  return h;
}

const ringGeo = new THREE.RingGeometry(0.46, 0.56, 28).rotateX(-Math.PI / 2);
const discGeo = new THREE.CircleGeometry(0.46, 28).rotateX(-Math.PI / 2);
const RED = 0xe43b44;

export interface WindTell {
  /** Add to the enemy's root (it moves with it). */
  readonly ground: THREE.Group;
  /** Each frame: windupMs from the run (0 = none), the clock (s), the body to outline. */
  update(windupMs: number, t: number): void;
}

/** The ground ring + the outline shell of one enemy body. */
export function createWindTell(body: THREE.Object3D, size = 1): WindTell {
  const ground = new THREE.Group();
  ground.scale.setScalar(size);
  const ringMat = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false });
  const fillMat = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.35, depthTest: false, depthWrite: false });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  const fill = new THREE.Mesh(discGeo, fillMat);
  ring.renderOrder = fill.renderOrder = 20;
  ring.position.y = fill.position.y = 0.03;
  ground.add(fill, ring);
  ground.visible = false;
  // The outline: an inverted hull (back faces of a slightly bigger copy) on every mesh of the body.
  const lineMat = new THREE.MeshBasicMaterial({ color: RED, side: THREE.BackSide, transparent: true, opacity: 0.9 });
  const shells: THREE.Mesh[] = [];
  const meshes: THREE.Mesh[] = [];
  body.traverse((o) => {
    if (o instanceof THREE.Mesh) meshes.push(o);
  });
  for (const m of meshes) {
    // A hull pushed out along the normals (an even line also on merged bodies, whose parts lie far from the mesh origin).
    const s = new THREE.Mesh(hullOf(m.geometry), lineMat);
    s.visible = false;
    s.raycast = () => {};
    m.add(s);
    shells.push(s);
  }
  let start = -1;
  let total = 0;
  return {
    ground,
    update(windupMs, t) {
      const on = windupMs > 0;
      if (on && start < 0) {
        start = t;
        total = windupMs / 1000;
      } else if (!on) start = -1;
      ground.visible = on;
      for (const s of shells) s.visible = on;
      if (!on) return;
      const k = Math.min(1, (t - start) / Math.max(0.05, total));
      fill.scale.setScalar(0.15 + k * 0.85);
      fillMat.opacity = 0.25 + k * 0.35;
      ringMat.opacity = 0.65 + 0.35 * Math.abs(Math.sin(t * 18));
      lineMat.opacity = 0.5 + 0.5 * Math.abs(Math.sin(t * 22));
    },
  };
}

/** The knockback offset (world units) of an enemy hit at `hitAt` from direction (dx, dz) (unit), at time t (s). */
export function knockOffset(hitAt: number, dx: number, dz: number, t: number): { x: number; z: number } {
  const s = t - hitAt;
  if (s < 0 || s > KNOCK_S) return { x: 0, z: 0 };
  // Out fast, back slower.
  const k = s < KNOCK_S * 0.3 ? s / (KNOCK_S * 0.3) : 1 - (s - KNOCK_S * 0.3) / (KNOCK_S * 0.7);
  return { x: dx * KNOCK_U * k, z: dz * KNOCK_U * k };
}
