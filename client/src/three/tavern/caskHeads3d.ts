// THE CASKS ON THE RACK (24 Dec, build list 65; replaces the stage plates of R21-CELLAR-1a, which sank into the barrels and could not be seen):
// every place of a keg rack IS one of its barrels, and the barrel itself says how it is. Empty = the head is off, you look into a dark cask.
// Filled = its head darkens with age and wears the hoop of its stage: fresh a chalk mark on pale wood, aged copper, vintage silver, reserve gold
// with a wax seal. Strokes on the plate (1 to 4) say the same without colour. No clock and no words in the world.
// The parts hang on the rack's own model, so they are right for every facing.
import * as THREE from 'three';
import type { CaskTier, PaletteName } from '@pixel-hotel/shared';
import { iron, cy } from '../models/common.ts';
import { rb } from '../models/chunky.ts';
import { Craft } from '../models/craft.ts';
import { caskOf, RACK_CASKS } from '../models/tavernCraft.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { mergeBaked } from './carryModels3d.ts';

/** The colour per stage (the rank ladder bronze / silver / gold; fresh = chalk). The ledger board uses it too. */
export const CASK_LABEL_COLOR: Record<CaskTier, PaletteName> = { fresh: 'cream', aged: 'rust', vintage: 'silver', reserve: 'gold' };
const HEAD_WOOD: Record<CaskTier, PaletteName> = { fresh: 'sand', aged: 'tan', vintage: 'oak', reserve: 'walnut' };
export const CASK_STROKES: Record<CaskTier, number> = { fresh: 1, aged: 2, vintage: 3, reserve: 4 };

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

/** The barrels of the keg rack (models/tavernCraft.ts kegRack, 2 cells wide): bottom left, bottom right, top, and the small one the 'Cellar racks' skill adds. */
const spot = (x: number, k: { y: number; s: number; z: number }): CaskSpot => ({ x, y: k.y, z: k.z + 0.025 * k.s, r: 0.31 * k.s, belly: 0.435 * k.s });
const EXTRA = RACK_CASKS.keg;
export const CASK_SPOTS: readonly CaskSpot[] = [spot(-0.5, RACK_CASKS.lower), spot(0.5, RACK_CASKS.lower), spot(0, RACK_CASKS.upper), spot(0, EXTRA)];

export interface CaskLook {
  slot: number;
  /** null = an empty place. */
  tier: CaskTier | null;
  /** As good as this rack makes it. */
  best: boolean;
}

/** Pure: which place a ray (in the rack's space) points at; a near miss of a finger still counts. Null = the rack beside its casks. */
export function caskUnder(ray: THREE.Ray, slots: number): number | null {
  const at = new THREE.Vector3();
  const mid = new THREE.Vector3();
  let best: { slot: number; miss: number } | null = null;
  for (let slot = 0; slot < Math.min(slots, CASK_SPOTS.length); slot++) {
    const s = CASK_SPOTS[slot]!;
    // The whole barrel counts, not only its head: from behind and from the side you point at its belly.
    for (const back of [0, 0.5, 1]) {
      mid.set(s.x, s.y, s.z * (1 - 2 * back));
      const miss = ray.closestPointToPoint(mid, at).distanceTo(mid) / s.belly;
      if (miss <= 1.25 && (!best || miss < best.miss)) best = { slot, miss };
    }
  }
  return best?.slot ?? null;
}

function parts(look: CaskLook): THREE.Object3D[] {
  const s = CASK_SPOTS[look.slot];
  if (!s) return [];
  const g = new THREE.Group();
  const face = (r: number, d: number, c: PaletteName | THREE.Material, z: number, dy = 0, dx = 0, seg = 16): THREE.Mesh => {
    const m = cy(g, r, r, d, c, 0, 0, 0, seg);
    m.rotation.x = Math.PI / 2;
    m.position.set(s.x + dx, s.y + dy, s.z + z);
    return m;
  };
  if (look.slot === 3) {
    const k = new Craft(0);
    k.at([0, EXTRA.y, EXTRA.z - 0.905 * EXTRA.s], [Math.PI / 2, 0, 0], EXTRA.s, () => caskOf(k, 'honey', true));
    k.finish(g);
  }
  if (look.tier === null) {
    // The head is off: a dark inside, a lit crescent of the far staves low in it.
    face(s.r * 1.04, 0.02, 'walnut', 0.004);
    face(s.r * 0.9, 0.02, 'outline', 0.01);
    const inside = face(s.r * 0.62, 0.02, 'walnut', 0.014, -s.r * 0.26);
    inside.scale.set(1, 1, 0.42);
    return [g];
  }
  const metal = CASK_LABEL_COLOR[look.tier];
  face(s.r * 1.1, 0.03, look.tier === 'fresh' ? iron('steel') : metal, 0.004, 0, 0, 20);
  face(s.r * 0.86, 0.03, HEAD_WOOD[look.tier], 0.012, 0, 0, 20);
  // Seams of the head boards.
  for (const dx of [-0.42, 0, 0.42]) {
    const h = 2 * Math.sqrt(0.86 ** 2 - dx * dx) * s.r * 0.94;
    rb(g, 0.012, h, 0.008, look.tier === 'reserve' ? 'outline' : 'walnut', s.x + dx * s.r, s.y - h / 2, s.z + 0.03, 0.003);
  }
  // The plate with its strokes.
  const w = s.r * 1.12;
  const plate = s.r * 0.56;
  rb(g, w, plate, 0.02, 'cream', s.x, s.y - plate / 2 + s.r * 0.1, s.z + 0.042, 0.02);
  const n = CASK_STROKES[look.tier];
  for (let i = 0; i < n; i++) rb(g, s.r * 0.1, plate * 0.62, 0.012, 'walnut', s.x + (i - (n - 1) / 2) * s.r * 0.24, s.y - plate * 0.31 + s.r * 0.1, s.z + 0.056, 0.004);
  if (look.tier === 'reserve') face(s.r * 0.2, 0.035, 'crimson', 0.05, -s.r * 0.36, 0, 10);
  // The bung on its belly: what is filled is shut.
  cy(g, 0.05, 0.042, 0.08, look.tier === 'fresh' ? 'tan' : 'walnut', s.x, s.y + s.belly - 0.02, 0.0, 8);
  return [g];
}

/** What every rack of the room wears; rebuilt only when a look or the model under it changes. */
export class CaskHeads3d {
  private readonly shown = new Map<number, { key: string; group: THREE.Group }>();

  constructor(private readonly room: Pick<RoomView3d, 'model'>) {}

  sync(racks: ReadonlyMap<number, readonly CaskLook[]>): void {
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
      const made = looks.flatMap(parts);
      for (const p of made) {
        p.updateMatrixWorld();
        // Cylinders are indexed and rounded boxes are not: one kind, or the merge falls back to a mesh per part.
        p.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry.index) o.geometry = o.geometry.toNonIndexed(); });
      }
      mergeBaked(made, group);
      group.traverse((o) => { o.castShadow = false; });
      model.add(group);
      this.shown.set(uid, { key, group });
    }
    for (const uid of [...this.shown.keys()]) if (!racks.has(uid)) this.drop(uid);
  }

  /** A point of one barrel in the world: the top of its bung or the middle of its head. */
  at(uid: number, slot: number, part: 'bung' | 'head'): THREE.Vector3 | null {
    const model = this.room.model(uid);
    const s = CASK_SPOTS[slot];
    if (!model || !s) return null;
    return model.localToWorld(part === 'bung' ? new THREE.Vector3(s.x, s.y + s.belly + 0.05, 0) : new THREE.Vector3(s.x, s.y, s.z + 0.08));
  }

  /** The place under a world ray. */
  under(uid: number, ray: THREE.Ray, slots: number): number | null {
    const model = this.room.model(uid);
    if (!model) return null;
    model.updateWorldMatrix(true, false);
    return caskUnder(ray.clone().applyMatrix4(model.matrixWorld.clone().invert()), slots);
  }

  private drop(uid: number): void {
    const old = this.shown.get(uid);
    if (!old) return;
    old.group.removeFromParent();
    old.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.shown.delete(uid);
  }
}
