// D14 FISH TO SHOW, the aquarium (IDEAS K3): a Fish tank in your room shows the fish YOU caught, swimming. Which fish and where they
// are come from shared/src/fishShow.ts (tankFish from Player.fishRecords, display only; swimAt by time); this only draws. Each fish is
// the SAME model as the held-up catch (game/catchShow3d.ts buildFish3d) merged into one mesh (fx/fishShowMerge.ts): one draw call per
// fish, at most AQUARIUM_FISH_MAX per tank and AQUARIUM_TANKS_MAX tanks per room. The room's furniture is one merged batch, so the fish
// live in their own group per tank that copies the tank model's world matrix and visibility (like room/showcase3d.ts). The tank
// model's own little fish stay (an empty tank still looks alive). Reduced motion: the fish hold still. No rule, nothing is given.
import * as THREE from 'three';
import { AQUARIUM_FISH_MAX, AQUARIUM_TANKS_MAX, getCatchType, swimAt, tankFish, type FishRecord, type FurnitureItem, type GameAPI, type TankFish } from '@pixel-hotel/shared';
import { mergedFishMesh } from '../fx/fishShowMerge.ts';
import { buildFish3d } from '../game/catchShow3d.ts';
import { reducedMotion } from '../kit.ts';
import type { RoomView3d } from '../room/roomView.ts';

/** The furniture that shows your fish. */
export const TANK_TYPES: ReadonlySet<string> = new Set(['fish_tank']);
/** The swim box inside the tank glass (model units of models/chunky2.ts fishTank: glass 0.74 x 0.46 x 0.46 from y 0.08, sand to 0.135). */
export const TANK_BOX = { hx: 0.24, hy: 0.08, hz: 0.13, cy: 0.33 } as const;
/** A fish's scale: about 0.14 units long for the smallest of its kind, 0.22 for the biggest (the charm is about 1.44 long). */
export const tankFishScale = (f: Pick<TankFish, 'size' | 'rank'>): number => (0.095 + 0.055 * f.size) * (f.rank === 'legendary' ? 1.15 : 1);
/** Records are read again this often while a tank is in the room (a catch elsewhere shows up without a room change). */
const REFRESH_MS = 10_000;

interface Tank {
  key: string;
  g: THREE.Group;
  fish: THREE.Mesh[];
}

/** The tanks of a room that show fish (the first AQUARIUM_TANKS_MAX by uid, so the choice never flickers). */
export function showTanks(items: readonly FurnitureItem[]): FurnitureItem[] {
  return items.filter((i) => TANK_TYPES.has(i.typeId)).sort((a, b) => a.uid - b.uid).slice(0, AQUARIUM_TANKS_MAX);
}

function fishMesh(f: TankFish): THREE.Mesh | null {
  let colors: readonly string[] = [];
  try {
    colors = getCatchType(f.id).icon.colors;
  } catch {
    colors = [];
  }
  const src = buildFish3d(f.id, colors);
  const m = mergedFishMesh(src);
  src.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  if (m) m.scale.setScalar(tankFishScale(f));
  return m;
}

export interface FishShowTank3d {
  update(now: number): void;
  dispose(): void;
}

export function setupFishShowTank3d(h: { scene: THREE.Scene; view: RoomView3d; api: GameAPI }): FishShowTank3d {
  const root = new THREE.Group();
  root.name = 'fish-show-tanks';
  h.scene.add(root);
  const tanks = new Map<number, Tank>();
  let fish: TankFish[] = [];
  let fishKey = '';
  let seenItems: readonly FurnitureItem[] | null = null;
  let lastRead = -Infinity;
  let reading = false;

  const drop = (uid: number): void => {
    const t = tanks.get(uid);
    if (!t) return;
    root.remove(t.g);
    for (const m of t.fish) m.geometry.dispose();
    tanks.delete(uid);
  };

  const rebuild = (): void => {
    const want = showTanks(h.view.items);
    const keep = new Set(want.map((i) => i.uid));
    for (const uid of [...tanks.keys()]) if (!keep.has(uid)) drop(uid);
    for (const item of want) {
      if (tanks.get(item.uid)?.key === fishKey) continue;
      drop(item.uid);
      const g = new THREE.Group();
      g.matrixAutoUpdate = false;
      const meshes: THREE.Mesh[] = [];
      for (const f of fish) {
        const m = fishMesh(f);
        if (!m) continue;
        g.add(m);
        meshes.push(m);
      }
      root.add(g);
      tanks.set(item.uid, { key: fishKey, g, fish: meshes });
    }
  };

  const readRecords = (now: number): void => {
    if (reading) return;
    reading = true;
    lastRead = now;
    void h.api
      .getPlayer()
      .then((p) => {
        fish = tankFish(p.fishRecords as Record<string, FishRecord> | undefined, AQUARIUM_FISH_MAX);
        fishKey = fish.map((f) => `${f.id}:${f.cm}`).join(',');
        rebuild();
      })
      .catch(() => undefined)
      .finally(() => {
        reading = false;
      });
  };

  const update = (now: number): void => {
    if (h.view.items !== seenItems) {
      seenItems = h.view.items;
      rebuild();
      if (showTanks(h.view.items).length > 0) readRecords(now);
    } else if (tanks.size > 0 && now - lastRead > REFRESH_MS) readRecords(now);
    if (tanks.size === 0) return;
    const tS = reducedMotion() ? 0 : now / 1000;
    for (const [uid, t] of tanks) {
      const model = h.view.model(uid);
      t.g.visible = model?.visible === true;
      if (!model || !t.g.visible) continue;
      model.updateWorldMatrix(true, false);
      t.g.matrix.copy(model.matrixWorld);
      t.g.matrixWorldNeedsUpdate = true;
      const n = t.fish.length;
      t.fish.forEach((m, i) => {
        const p = swimAt(i, n, tS + (uid % 97) * 1.3, TANK_BOX);
        m.position.set(p.x, p.y, p.z);
        m.rotation.set(0, p.yaw, 0);
      });
    }
  };

  return {
    update,
    dispose(): void {
      for (const uid of [...tanks.keys()]) drop(uid);
      h.scene.remove(root);
    },
  };
}
