// L2c: the invisible tap boxes of the carnival grounds (the stalls3d.ts pattern): one box over each game tent, the prize tent and the
// gate with its hour sign. A tap ray that hits one names what was tapped; nothing here draws. No rules.
import * as THREE from 'three';
import { CARNIVAL, CARNIVAL_BOOTHS, CARNIVAL_PRIZE_BOOTH_ID, carnivalBoothRect, type CarnivalScene } from '@pixel-hotel/shared';
import { U } from '../kit.ts';
import { BIG_TENT } from './carnivalTents3d.ts';

/** How tall each stall stands (carnivalTents3d.ts): a tap on its roof is a tap on the stall. */
const TALL: Readonly<Record<string, number>> = Object.fromEntries(CARNIVAL_BOOTHS.map((b) => [b.id, { darts: 2.9, mug_tower: 2.7, bowling: 2.5, bard_beat: 3.2, claw: 2.8 }[b.game]]));

export type CarnivalSpot = { kind: 'booth'; id: string } | { kind: 'prizes' } | { kind: 'gate' } | { kind: 'tent' };

export interface BoothHits {
  readonly group: THREE.Group;
  pick(ray: THREE.Raycaster): CarnivalSpot | null;
  dispose(): void;
}

export function buildBoothHits(_scene: CarnivalScene): BoothHits {
  const group = new THREE.Group();
  group.name = 'carnival-hits';
  const unseen = new THREE.MeshBasicMaterial({ visible: false });
  const add = (spot: CarnivalSpot, x: number, z: number, w: number, d: number, h: number): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), unseen);
    m.position.set(x + w / 2, h / 2, z + d / 2);
    m.userData.spot = spot;
    group.add(m);
  };
  for (const id of [...CARNIVAL_BOOTHS.map((b) => b.id), CARNIVAL_PRIZE_BOOTH_ID]) {
    const r = carnivalBoothRect(id)!;
    add(id === CARNIVAL_PRIZE_BOOTH_ID ? { kind: 'prizes' } : { kind: 'booth', id }, r.x / U, r.y / U, r.w / U, r.h / U, TALL[id] ?? 2.9);
  }
  // The gate (both leaves and the arch) and the hour sign beside it.
  add({ kind: 'gate' }, CARNIVAL.gate.col + 0.2, CARNIVAL.gate.row - 0.3, 0.6, 2.6, 2.8);
  add({ kind: 'gate' }, CARNIVAL.sign.col - 0.3, CARNIVAL.sign.row + 0.3, 1.6, 0.4, 1.9);
  // The big tent behind the rope: a tap answers too.
  add({ kind: 'tent' }, BIG_TENT.x - BIG_TENT.r, BIG_TENT.z - BIG_TENT.r, 2 * BIG_TENT.r, 2 * BIG_TENT.r, BIG_TENT.h * 0.8);
  return {
    group,
    pick(ray) {
      const hit = ray.intersectObjects(group.children, false)[0];
      return (hit?.object.userData.spot as CarnivalSpot | undefined) ?? null;
    },
    dispose() {
      group.removeFromParent();
      for (const c of group.children) (c as THREE.Mesh).geometry.dispose();
      unseen.dispose();
    },
  };
}
