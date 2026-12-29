// D14 FISH TO SHOW, the aquarium (IDEAS K3): a Fish tank in your room shows the fish YOU caught, swimming. Which fish and where they
// are come from shared/src/fishShow.ts (tankFish from Player.fishRecords, display only; swimAt by time); this only draws. Each fish is
// the SAME model as the held-up catch (game/catchShow3d.ts buildFish3d) merged into one mesh (fx/fishShowMerge.ts): one draw call per
// fish, as many per tank as fit (models/aquariums.ts AQUARIUMS) and AQUARIUM_ROOM_FISH per room; a second tank shows your next fish. The room's furniture is one merged batch, so the fish
// live in their own group per tank that copies the tank model's world matrix and visibility (like room/showcase3d.ts). The tank
// model has no fish of its own (29 Dec, owner: they did not look like ours): before your first catch two pebble perch swim there, the fish a
// tank is made with. This also runs the clock of the plants and bubbles in the tanks. Reduced motion: the fish and the clock hold still. No rule, nothing is given.
// T15C-2 (tester 15 Dec C: the fish were not readable): the fish are bigger and drawn self-lit (an aquarium light: they read through
// the tinted glass in a dim room), and a tap on the tank makes them dart (tap(ray), asked with the showcase taps) or, with no catch
// yet, says what the tank is for.
import * as THREE from 'three';
import { AQUARIUM_ROOM_FISH, getCatchType, shareFish, swimAt, tankFish, type FishRecord, type FurnitureItem, type GameAPI, type TankFish } from '@pixel-hotel/shared';
import { fishLate, fishModel, fishSoon, onFishIn } from '../fx/fishModels3d.ts';
import { mergedFishMesh } from '../fx/fishShowMerge.ts';
import { buildFish3d, freeFish } from '../game/catchShow3d.ts';
import { weeklyFish } from '../game/fishGoal.ts';
import { reducedMotion } from '../kit.ts';
import { AQUARIUMS, aquariumClock } from '../models/aquariums.ts';
import { showpieceLate } from '../models/showpieces.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { swimMat, swimStyle, tailBeat, turnBend, type SwimMat, type SwimStyle } from './fishSwimMat.ts';

/** The furniture that shows your fish. */
export const TANK_TYPES: ReadonlySet<string> = new Set(Object.keys(AQUARIUMS));
/** A fish's scale in the standard tank: about 0.23 units long for the smallest of its kind, 0.3 for the biggest (the charm is about 1.44 long). */
export const tankFishScale = (f: Pick<TankFish, 'size' | 'rank'>): number => (0.16 + 0.05 * f.size) * (f.rank === 'legendary' ? 1.12 : 1);
/** T15C-2 a tap's dart: the swim clock jumps DART_PUSH_S seconds ahead over DART_MS (eased out), with a little shiver. */
export const DART_MS = 700;
export const DART_PUSH_S = 4;
/** How far into its swim a dart has pushed a tank at `k` = 0..1 of DART_MS (eased out: fast first, then gliding). */
export const dartPush = (k: number): number => (k <= 0 ? 0 : k >= 1 ? DART_PUSH_S : DART_PUSH_S * (1 - (1 - k) ** 3));
/** Records are read again this often while a tank is in the room (a catch elsewhere shows up without a room change). */
const REFRESH_MS = 10_000;

/** Self-lit (swimMat): an aquarium light, readable behind the glass at night too. */
interface ShownFish extends SwimMat {
  /** Its place among all fish of the tank: one that is still coming keeps its place free. */
  slot: number;
  mesh: THREE.Mesh;
  style: SwimStyle;
}

interface Tank {
  key: string;
  typeId: string;
  /** How many fish it has, also those still coming. */
  n: number;
  g: THREE.Group;
  fish: ShownFish[];
  /** Swim seconds pushed ahead by earlier darts, and the start (ms) of the dart now on (-Infinity = none). */
  pushed: number;
  dartAt: number;
}

/** Nothing caught yet: these swim. */
const FIRST_FISH: readonly TankFish[] = [0.7, 0.2].map((size) => ({ id: 'pebble_perch', cm: 12, rank: 'common', size }));
/** The tanks of a room that show fish (the first ones by uid, so the choice never flickers): more than there may be fish stay empty. */
export function showTanks(items: readonly FurnitureItem[]): FurnitureItem[] {
  return items.filter((i) => TANK_TYPES.has(i.typeId)).sort((a, b) => a.uid - b.uid).slice(0, AQUARIUM_ROOM_FISH);
}

function fishMesh(f: TankFish, slot: number, scale: number): ShownFish | null {
  let colors: readonly string[] = [];
  try {
    colors = getCatchType(f.id).icon.colors;
  } catch {
    colors = [];
  }
  const src = buildFish3d(f.id, colors);
  const m = mergedFishMesh(src);
  freeFish(src);
  if (!m) return null;
  const own = swimMat((fishModel(f.id)?.mat as THREE.MeshStandardMaterial | undefined)?.map ?? null);
  own.mat.color.setScalar(0.8); // full light washed their colours out in a room
  own.mat.transparent = true; // drawn after the water: the glass in front would wash them out too (what stands before them still hides them)
  m.renderOrder = 1;
  m.material = own.mat;
  m.scale.setScalar(tankFishScale(f) * scale);
  return { ...own, slot, mesh: m, style: swimStyle(f.id) };
}

export interface FishShowTank3d {
  update(now: number): void;
  /** A tap ray: on a shown tank its fish dart (true = taken); an empty tank says what it is for. */
  tap(ray: THREE.Raycaster): boolean;
  dispose(): void;
}

export function setupFishShowTank3d(h: { scene: THREE.Scene; view: RoomView3d; api: GameAPI; toast?: (text: string) => void }): FishShowTank3d {
  const root = new THREE.Group();
  root.name = 'fish-show-tanks';
  h.scene.add(root);
  const tanks = new Map<number, Tank>();
  let fish: readonly TankFish[] = [];
  let caught = false;
  let seenItems: readonly FurnitureItem[] | null = null;
  let lastRead = -Infinity;
  let reading = false;
  let gone = false;
  /** Fish we waited long enough for: until their file is in, the stand-in swims. */
  const waited = new Set<string>();
  const shows = (f: TankFish): 'own' | 'stand-in' | 'coming' => (!fishLate(f.id) ? 'own' : waited.has(f.id) ? 'stand-in' : 'coming');

  const drop = (uid: number): void => {
    const t = tanks.get(uid);
    if (!t) return;
    root.remove(t.g);
    for (const f of t.fish) {
      f.mesh.geometry.dispose();
      f.mat.dispose();
    }
    tanks.delete(uid);
  };

  const rebuild = (): void => {
    if (gone) return;
    const want = showTanks(h.view.items);
    const keep = new Set(want.map((i) => i.uid));
    const shares = shareFish(fish, want.map((i) => AQUARIUMS[i.typeId]!.fish), AQUARIUM_ROOM_FISH);
    for (const uid of [...tanks.keys()]) if (!keep.has(uid)) drop(uid);
    for (const [n, item] of want.entries()) {
      const mine = shares[n]!;
      const key = mine.map((f) => `${f.id}:${f.cm}:${shows(f)}`).join(',');
      const was = tanks.get(item.uid);
      if (was?.key === key) continue;
      drop(item.uid);
      const g = new THREE.Group();
      g.matrixAutoUpdate = false;
      const meshes: ShownFish[] = [];
      for (const [slot, f] of mine.entries()) {
        const m = shows(f) === 'coming' ? null : fishMesh(f, slot, AQUARIUMS[item.typeId]!.scale);
        if (!m) continue;
        g.add(m.mesh);
        meshes.push(m);
      }
      root.add(g);
      tanks.set(item.uid, { key, typeId: item.typeId, n: mine.length, g, fish: meshes, pushed: was?.pushed ?? 0, dartAt: was?.dartAt ?? -Infinity }); // the others swim on
    }
  };

  const readRecords = (now: number): void => {
    if (reading) return;
    reading = true;
    lastRead = now;
    void h.api
      .getPlayer()
      .then((p) => {
        fish = tankFish(p.fishRecords as Record<string, FishRecord> | undefined, AQUARIUM_ROOM_FISH, weeklyFish(Date.now()).id);
        caught = fish.length > 0;
        if (!caught) fish = FIRST_FISH;
        rebuild();
        // Each on its own: a slow one keeps only itself waiting. One that failed is asked for again at the next read.
        for (const f of fish) {
          if (!fishLate(f.id)) continue;
          void fishSoon(f.id).then(() => {
            waited.add(f.id);
            rebuild();
          });
        }
      })
      .catch(() => undefined)
      .finally(() => {
        reading = false;
      });
  };

  const stop = onFishIn((id) => fish.some((f) => f.id === id) && rebuild());

  let lastNow = 0;
  const tap = (ray: THREE.Raycaster): boolean => {
    const item = h.view.pick(ray);
    const t = item ? tanks.get(item.uid) : undefined;
    if (!t) return false;
    if (!caught) {
      h.toast?.('Catch fish at the lake: your best ones swim here.');
    }
    const weekly = weeklyFish(Date.now());
    const featured = caught && fish.find(f => f.id === weekly.id);
    if (featured) h.toast?.(`Fish of the week · ${weekly.name} · Your best ${featured.cm} cm`);
    // A dart while one is on finishes the old push at once, then starts again.
    if (Number.isFinite(t.dartAt)) t.pushed += dartPush((lastNow - t.dartAt) / DART_MS);
    t.dartAt = lastNow;
    return true;
  };

  const update = (now: number): void => {
    lastNow = now;
    if (h.view.items !== seenItems) {
      seenItems = h.view.items;
      rebuild();
      if (showTanks(h.view.items).length > 0) readRecords(now);
    } else if (tanks.size > 0 && now - lastRead > REFRESH_MS) readRecords(now);
    if (tanks.size === 0) return;
    const tS = reducedMotion() ? 0 : now / 1000;
    aquariumClock.value = tS % 3600; // small numbers: a phone's shader counts coarsely
    for (const [uid, t] of tanks) {
      const model = h.view.model(uid);
      t.g.visible = model?.visible === true && !showpieceLate(t.typeId); // the stand-in of a tank that is still coming holds no water
      if (!model || !t.g.visible) continue;
      model.updateWorldMatrix(true, false);
      t.g.matrix.copy(model.matrixWorld);
      t.g.matrixWorldNeedsUpdate = true;
      const { n } = t;
      const { box, z = 0 } = AQUARIUMS[t.typeId]!;
      const k = Number.isFinite(t.dartAt) ? (now - t.dartAt) / DART_MS : -1;
      if (k >= 1) {
        t.pushed += DART_PUSH_S;
        t.dartAt = -Infinity;
      }
      // Reduced motion: a dart still moves them on (a jump, no glide), so the tap visibly answers.
      const push = t.pushed + (k > 0 && k < 1 ? (reducedMotion() ? DART_PUSH_S : dartPush(k)) : 0);
      const shiver = k > 0 && k < 1 && !reducedMotion() ? Math.sin(k * 40) * 0.25 * (1 - k) : 0;
      t.fish.forEach(({ mesh: m, swim, style, slot: i }) => {
        const at = tS + push + (uid % 97) * 1.3;
        const p = swimAt(i, n, at, box);
        m.position.set(p.x, p.y, p.z + z);
        m.rotation.set(0, p.yaw + shiver, 0);
        if (reducedMotion()) return void swim.set(0, 0, 0, 0);
        const beat = tailBeat(style, at + i * 0.37);
        swim.set(beat.phase, beat.wide, style.lag, turnBend(swimAt(i, n, at + 0.3, box).yaw - p.yaw));
      });
    }
  };

  return {
    update,
    tap,
    dispose(): void {
      gone = true;
      stop();
      for (const uid of [...tanks.keys()]) drop(uid);
      h.scene.remove(root);
    },
  };
}
