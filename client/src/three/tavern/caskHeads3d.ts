// THE CASKS ON THE RACK (24 Dec, build list 65; replaces the stage plates of R21-CELLAR-1a, which sank into the barrels and could not be seen):
// every place of a cask or keg rack IS one of its barrels, and the barrel itself says how it is. Empty = its plain closed head, no hoop
// (sheet grote-vaten, 25 Dec: a dark hole of 0.6 with a tap in it looked broken).
// Filled = its head darkens with age and wears the hoop of its stage: fresh iron on pale wood, aged copper, vintage silver, reserve gold
// on walnut. The head wood gets darker per stage, so it reads without colour too. No labels, marks, clock or words on a barrel (owner 24 Dec).
// The parts hang on the rack's own model, so they are right for every facing.
import * as THREE from 'three';
import type { CaskTier, PaletteName } from '@pixel-hotel/shared';
import { iron, cy } from '../models/common.ts';
import { rb } from '../models/chunky.ts';
import { Craft } from '../models/craft.ts';
import { BIG_CASK, caskOf, RACK_CASKS } from '../models/tavernCraft.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { mergeBaked } from './carryModels3d.ts';

/** The colour per stage (the rank ladder bronze / silver / gold; fresh = cream). The ledger board uses it too. */
export const CASK_LABEL_COLOR: Record<CaskTier, PaletteName> = { fresh: 'cream', aged: 'rust', vintage: 'silver', reserve: 'gold' };
const HEAD_WOOD: Record<CaskTier, PaletteName> = { fresh: 'sand', aged: 'tan', vintage: 'oak', reserve: 'walnut' };

export interface CaskSpot {
  /** Middle of the barrel's head, its front, in the rack model's space (z = towards the room). */
  x: number;
  y: number;
  z: number;
  /** Radius of the head. */
  r: number;
  /** Radius of the belly (the bung sits on top of it). */
  belly: number;
}

/** The barrels of the keg rack (models/tavernCraft.ts kegRack, 2 cells wide): two below, one nested above, and the small one the 'Cellar racks' skill adds beside it.
 * The stage's hoop lies INSIDE the wooden rim of a big cask. */
const big = (x: number, y: number): CaskSpot => ({ x, y, z: BIG_CASK.front - 0.024, r: 0.302, belly: BIG_CASK.r });
const EXTRA = RACK_CASKS.keg;
export const CASK_SPOTS: readonly CaskSpot[] = [
  big(-RACK_CASKS.lower.x, RACK_CASKS.lower.y), big(RACK_CASKS.lower.x, RACK_CASKS.lower.y), big(RACK_CASKS.upper.x, RACK_CASKS.upper.y),
  { x: EXTRA.x, y: EXTRA.y, z: EXTRA.z + 0.025 * EXTRA.s, r: 0.31 * EXTRA.s, belly: 0.435 * EXTRA.s },
];
/** The loose cellar cask: one place. */
const LOOSE_SPOTS: readonly CaskSpot[] = [big(0, BIG_CASK.y)];
export const caskSpots = (typeId: string): readonly CaskSpot[] => (typeId === 'cellar_cask' ? LOOSE_SPOTS : CASK_SPOTS);

export interface CaskLook {
  slot: number;
  /** null = an empty place. */
  tier: CaskTier | null;
  /** As good as this rack makes it. */
  best: boolean;
}

/** Pure: which place a ray (in the rack's space) points at; a near miss of a finger still counts. Null = the rack beside its casks. */
export function caskUnder(ray: THREE.Ray, slots: number, spots: readonly CaskSpot[] = CASK_SPOTS): number | null {
  const at = new THREE.Vector3();
  const mid = new THREE.Vector3();
  let best: { slot: number; miss: number } | null = null;
  for (let slot = 0; slot < Math.min(slots, spots.length); slot++) {
    const s = spots[slot]!;
    // The whole barrel counts, not only its head: from behind and from the side you point at its belly.
    for (const back of [0, 0.5, 1]) {
      mid.set(s.x, s.y, s.z * (1 - 2 * back));
      const miss = ray.closestPointToPoint(mid, at).distanceTo(mid) / s.belly;
      if (miss <= 1.25 && (!best || miss < best.miss)) best = { slot, miss };
    }
  }
  return best?.slot ?? null;
}

function parts(look: CaskLook, spots: readonly CaskSpot[]): THREE.Object3D[] {
  const s = spots[look.slot];
  if (!s) return [];
  const g = new THREE.Group();
  const face = (r: number, d: number, c: PaletteName | THREE.Material, z: number): THREE.Mesh => {
    const m = cy(g, r, r, d, c, 0, 0, 0, 20);
    m.rotation.x = Math.PI / 2;
    m.position.set(s.x, s.y, s.z + z);
    return m;
  };
  if (look.slot === 3) {
    const k = new Craft(0);
    k.at([EXTRA.x, EXTRA.y, EXTRA.z - 0.905 * EXTRA.s], [Math.PI / 2, 0, 0], EXTRA.s, () => caskOf(k, 'oak', true, undefined, 'cast'));
    // A chock on the big cask below keeps it in its hollow.
    k.sawn([[0.66, EXTRA.y - 0.218], [0.9, EXTRA.y - 0.388], [0.86, EXTRA.y - 0.128]], 0.24, 'vatOak', 0, 0, EXTRA.z - 0.2, { edge: 0, grain: 'x' });
    k.turn([[0.05, 0], [0.042, 0.05], [0, 0.05]], 8, 'vatOak', EXTRA.x, EXTRA.y + 0.18, 0.1);
    k.finish(g);
  }
  if (look.tier === null) return look.slot === 3 ? [g] : [];
  const metal = CASK_LABEL_COLOR[look.tier];
  face(s.r * 1.1, 0.03, look.tier === 'fresh' ? iron('steel') : metal, 0.004);
  face(s.r * 0.86, 0.03, HEAD_WOOD[look.tier], 0.012);
  // Seams of the head boards.
  for (const dx of [-0.42, 0, 0.42]) {
    const h = 2 * Math.sqrt(0.86 ** 2 - dx * dx) * s.r * 0.94;
    rb(g, 0.012, h, 0.008, look.tier === 'reserve' ? 'outline' : 'walnut', s.x + dx * s.r, s.y - h / 2, s.z + 0.03, 0.003);
  }
  return [g];
}

/** What every rack of the room wears; rebuilt only when a look or the model under it changes. */
export class CaskHeads3d {
  private readonly shown = new Map<number, { key: string; group: THREE.Group; spots: readonly CaskSpot[] }>();

  constructor(private readonly room: Pick<RoomView3d, 'model'>) {}

  /** `typeOf` = the furniture id of a piece (default: every one is a keg rack). */
  sync(racks: ReadonlyMap<number, readonly CaskLook[]>, typeOf: (uid: number) => string = () => 'keg_rack'): void {
    for (const [uid, looks] of racks) {
      const model = this.room.model(uid);
      const key = looks.map((l) => `${l.slot}${l.tier ?? '-'}`).join();
      const old = this.shown.get(uid);
      if (old && old.key === key && old.group.parent === model) continue;
      this.drop(uid);
      if (!model) continue;
      const group = new THREE.Group();
      group.userData.dynamic = true;
      group.name = 'cask-heads';
      const spots = caskSpots(typeOf(uid));
      const made = looks.flatMap((l) => parts(l, spots));
      for (const p of made) {
        p.updateMatrixWorld();
        // Cylinders are indexed and rounded boxes are not: one kind, or the merge falls back to a mesh per part.
        p.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry.index) o.geometry = o.geometry.toNonIndexed(); });
      }
      mergeBaked(made, group);
      group.traverse((o) => { o.castShadow = false; });
      model.add(group);
      this.shown.set(uid, { key, group, spots });
    }
    for (const uid of [...this.shown.keys()]) if (!racks.has(uid)) this.drop(uid);
  }

  /** A point of one barrel in the world: the top of its bung or the middle of its head. */
  at(uid: number, slot: number, part: 'bung' | 'head'): THREE.Vector3 | null {
    const model = this.room.model(uid);
    const s = (this.shown.get(uid)?.spots ?? CASK_SPOTS)[slot];
    if (!model || !s) return null;
    return model.localToWorld(part === 'bung' ? new THREE.Vector3(s.x, s.y + s.belly + 0.05, 0.05) : new THREE.Vector3(s.x, s.y, s.z + 0.08));
  }

  /** The place under a world ray. */
  under(uid: number, ray: THREE.Ray, slots: number): number | null {
    const model = this.room.model(uid);
    if (!model) return null;
    model.updateWorldMatrix(true, false);
    return caskUnder(ray.clone().applyMatrix4(model.matrixWorld.clone().invert()), slots, this.shown.get(uid)?.spots);
  }

  private drop(uid: number): void {
    const old = this.shown.get(uid);
    if (!old) return;
    old.group.removeFromParent();
    old.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.shown.delete(uid);
  }
}
