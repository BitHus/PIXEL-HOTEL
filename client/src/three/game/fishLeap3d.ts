// FISHING FEEL 17 DEC: the fish on the line breaks the surface. A FIGHT LEAP (a dash in the reel) arcs the fish clear of the water and
// back in; the CATCH LEAP flies it out of the water to the angler (the catch card then holds it up). It is a wet dark silhouette (what it
// is stays a surprise until the card), glowing in its rank colour from rare up. Big tipper retains the original two-part silhouette.
// Arcs and timings: fishFeel.ts (pure, tested).
import * as THREE from 'three';
import { PALETTE, RANK_COLORS, type Rank } from '@pixel-hotel/shared';
import { freeFish } from './catchShow3d.ts';
import { jumpFishGeometry } from '../fx/fishCharms3d.ts';
import { CATCH_LEAP_HEIGHT, CATCH_LEAP_MS, FIGHT_LEAP_HEIGHT, FIGHT_LEAP_MS, LEAP_GLOW, leapArc } from './fishFeel.ts';

type V3 = { x: number; y: number; z: number };

export function createFishLeap() {
  const mat = new THREE.MeshStandardMaterial({ color: 0x2a3440, roughness: 0.35, metalness: 0.1, emissive: 0x000000 });
  const fish = new THREE.Group();
  const oval = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8).scale(1, 0.42, 0.28), mat);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.3, 4).rotateZ(Math.PI / 2).scale(1, 1, 0.3), mat);
  tail.position.x = -0.58;
  oval.visible = tail.visible = false;
  fish.add(oval, tail);
  let shape = 'mudfin';
  const body = new THREE.Mesh(jumpFishGeometry(shape), mat);
  body.rotation.y = Math.PI;
  fish.add(body);
  fish.visible = false;
  let from: V3 = { x: 0, y: 0, z: 0 };
  let to: V3 = { x: 0, y: 0, z: 0 };
  let height = 0;
  let ms = 0;
  let age = 0;
  let onLand: ((at: THREE.Vector3) => void) | null = null;
  const prev = new THREE.Vector3();
  const look = new THREE.Vector3();

  /** 24 DEC: the landed fish itself (the bag's model) instead of the silhouette; freed when it is in the hands. */
  let real: THREE.Object3D | null = null;
  const dropReal = (): void => {
    body.visible = true;
    oval.visible = tail.visible = false;
    if (!real) return;
    fish.remove(real);
    freeFish(real);
    real = null;
  };
  const start = (a: V3, b: V3, h: number, dur: number, size: number, rank: Rank, land: ((at: THREE.Vector3) => void) | null): void => {
    dropReal();
    from = { ...a };
    to = { ...b };
    height = h;
    ms = dur;
    age = 0;
    onLand = land;
    fish.scale.setScalar(Math.max(0.25, Math.min(0.9, size * 0.6)));
    const glow = LEAP_GLOW[rank];
    mat.emissive.set(glow > 0 ? (PALETTE[RANK_COLORS[rank]] ?? '#ffffff') : '#000000');
    mat.emissiveIntensity = glow;
    fish.position.set(a.x, a.y, a.z);
    prev.copy(fish.position);
    fish.visible = true;
  };

  return {
    group: fish,
    /** True while a leap is in the air. */
    get busy(): boolean {
      return fish.visible;
    },
    /** A fight leap from the bobber `at` toward `dir` (a unit heading on the water, x/z); `size` = the shadow length. */
    fight(at: V3, dir: { x: number; z: number }, size: number, rank: Rank, land: (at: THREE.Vector3) => void, id = 'mudfin'): void {
      if (id !== 'big_tipper' && shape !== id) {
        body.geometry.dispose();
        body.geometry = jumpFishGeometry(id);
        shape = id;
      }
      const d = 0.5 + size * 0.4;
      start(at, { x: at.x + dir.x * d, y: at.y, z: at.z + dir.z * d }, FIGHT_LEAP_HEIGHT + size * 0.15, FIGHT_LEAP_MS, size, rank, land);
      oval.visible = tail.visible = id === 'big_tipper';
      body.visible = !oval.visible;
    },
    /** The catch: out of the water at `at` up to `hand` (the angler); `model` = the fish itself, head to -x, at the size it is held (`scale`). */
    landed(at: V3, hand: V3, size: number, rank: Rank, model: THREE.Object3D | null = null, scale = 1): void {
      start(at, hand, CATCH_LEAP_HEIGHT, CATCH_LEAP_MS[rank], size, rank, null);
      if (!model) return;
      real = model;
      real.rotation.y = Math.PI;
      real.scale.setScalar(scale);
      fish.scale.setScalar(1);
      body.visible = false;
      fish.add(real);
    },
    update(dtMs: number, t: number): void {
      if (!fish.visible) return;
      age += dtMs;
      const k = Math.min(1, age / ms);
      const p = leapArc(k, from, to, height);
      fish.position.set(p.x, p.y, p.z);
      // Nose along the flight, with a wriggle.
      look.copy(fish.position).sub(prev);
      if (look.lengthSq() > 1e-8) {
        fish.rotation.set(0, Math.atan2(-look.z, look.x), Math.atan2(look.y, Math.hypot(look.x, look.z)), 'YZX');
      }
      fish.rotation.x = Math.sin(t * 30) * 0.25;
      prev.copy(fish.position);
      if (k >= 1) {
        fish.visible = false;
        dropReal();
        const cb = onLand;
        onLand = null;
        cb?.(fish.position);
      }
    },
    /** Hides any leap at once (the line was stopped). */
    clear(): void {
      fish.visible = false;
      dropReal();
      onLand = null;
    },
  };
}
export type FishLeap3d = ReturnType<typeof createFishLeap>;
