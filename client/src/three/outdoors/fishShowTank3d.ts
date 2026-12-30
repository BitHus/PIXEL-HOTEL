// D14 FISH TO SHOW, the aquarium (IDEAS K3): a fish tank in your room shows fish, swimming: the ones YOU put in (30 Dec, game/tankBag3d.ts), else your
// best catches by themselves. What swims in each tank comes from GameAPI.getShowcase(uid).swim (shared showcase.ts roomSwimmers), so on a visit you see the
// host's fish; where they are comes from swimAt by time; this only draws. Each fish is the SAME model as the held-up catch (game/catchShow3d.ts buildFish3d)
// merged into one mesh (fx/fishShowMerge.ts): one draw call per fish. Its length comes from its weight (fishDrawLength): a heavy fish is a big fish.
// The room's furniture is one merged batch, so the fish live in their own group per tank that copies the tank model's world matrix and visibility (like
// room/showcase3d.ts). Before your first catch two pebble perch swim there. This also runs the clock of the plants and bubbles in the tanks. Reduced
// motion: the fish and the clock hold still. No rule, nothing is given. The fish are drawn self-lit (an aquarium light: they read through the tinted glass in
// a dim room); a tap on the tank makes them dart and opens it (tap(ray), asked with the showcase taps).
import * as THREE from 'three';
import { FIRST_FISH, fishDrawLength, getCatchType, isTank, swimAt, type FurnitureItem, type GameAPI, type TankFish } from '@pixel-hotel/shared';
import { FISH_LONG, fishLate, fishModel, fishSoon, onFishIn } from '../fx/fishModels3d.ts';
import { shineRank } from '../fx/fishShine.ts';
import { mergedFishMesh } from '../fx/fishShowMerge.ts';
import { buildFish3d, freeFish } from '../game/catchShow3d.ts';
import { reducedMotion } from '../kit.ts';
import { AQUARIUMS, aquariumClock, fishFits, swimBox, type AquariumSpec } from '../models/aquariums.ts';
import { showpieceLate } from '../models/showpieces.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { swimMat, swimReach, swimStyle, tailBeat, turnBend, type SwimMat, type SwimStyle } from './fishSwimMat.ts';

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
  /** Where it may swim: a big one keeps further from the glass. */
  box: AquariumSpec['box'];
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

function fishMesh(f: TankFish, slot: number, spec: AquariumSpec): ShownFish | null {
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
  const own = swimMat((fishModel(f.id)?.mat as THREE.MeshStandardMaterial | undefined)?.map ?? null, shineRank(f.id));
  own.mat.color.setScalar(0.8); // full light washed their colours out in a room
  own.mat.transparent = true; // drawn after the water: the glass in front would wash them out too (what stands before them still hides them)
  m.renderOrder = 1;
  m.material = own.mat;
  m.geometry.computeBoundingBox();
  const { min, max } = m.geometry.boundingBox!;
  const style = swimStyle(f.id);
  const tall = { up: max.y / FISH_LONG, down: -min.y / FISH_LONG, reach: swimReach(style, m.geometry.getAttribute('position')) / FISH_LONG };
  const long = fishFits(spec, fishDrawLength(f.id, f.cm, spec.long), tall);
  m.scale.setScalar(long / FISH_LONG);
  return { ...own, slot, mesh: m, style, box: swimBox(spec, long, tall) };
}

export interface FishShowTank3d {
  update(now: number): void;
  /** A tap ray: on a tank its fish dart and it opens (true = taken). */
  tap(ray: THREE.Raycaster): boolean;
  dispose(): void;
}

export function setupFishShowTank3d(h: { scene: THREE.Scene; view: RoomView3d; api: GameAPI; open?: (uid: number) => void }): FishShowTank3d {
  const root = new THREE.Group();
  root.name = 'fish-show-tanks';
  h.scene.add(root);
  const tanks = new Map<number, Tank>();
  /** What swims in each tank, as last read. */
  let swim: ReadonlyMap<number, readonly TankFish[]> = new Map();
  let reads = 0;
  let seenItems: readonly FurnitureItem[] | null = null;
  let lastRead = -Infinity;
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
    const want = h.view.items.filter((i) => isTank(i.typeId));
    const keep = new Set(want.map((i) => i.uid));
    for (const uid of [...tanks.keys()]) if (!keep.has(uid)) drop(uid);
    for (const item of want) {
      const mine = swim.get(item.uid) ?? [];
      const key = mine.map((f) => `${f.id}:${f.cm}:${shows(f)}`).join(',');
      const was = tanks.get(item.uid);
      if (was?.key === key) continue;
      drop(item.uid);
      const g = new THREE.Group();
      g.matrixAutoUpdate = false;
      const meshes: ShownFish[] = [];
      for (const [slot, f] of mine.entries()) {
        const m = shows(f) === 'coming' ? null : fishMesh(f, slot, AQUARIUMS[item.typeId]!);
        if (!m) continue;
        g.add(m.mesh);
        meshes.push(m);
      }
      root.add(g);
      tanks.set(item.uid, { key, typeId: item.typeId, n: mine.length, g, fish: meshes, pushed: was?.pushed ?? 0, dartAt: was?.dartAt ?? -Infinity }); // the others swim on
    }
  };

  const readFish = (now: number): void => {
    const run = ++reads;
    lastRead = now;
    const want = h.view.items.filter((i) => isTank(i.typeId));
    void Promise.all(want.map(async (i) => [i.uid, (await h.api.getShowcase(i.uid))?.swim ?? FIRST_FISH.slice(0, AQUARIUMS[i.typeId]!.fish)] as const))
      .then((all) => {
        if (run !== reads || gone) return; // a newer read is on its way
        swim = new Map(all);
        rebuild();
        // Each on its own: a slow one keeps only itself waiting. One that failed is asked for again at the next read.
        for (const id of new Set(all.flatMap(([, fish]) => fish.map((f) => f.id)))) {
          if (!fishLate(id)) continue;
          void fishSoon(id).then(() => {
            waited.add(id);
            rebuild();
          });
        }
      })
      .catch(() => undefined);
  };

  const stop = onFishIn((id) => [...swim.values()].some((fish) => fish.some((f) => f.id === id)) && rebuild());

  let lastNow = 0;
  const tap = (ray: THREE.Raycaster): boolean => {
    const item = h.view.pick(ray);
    const t = item ? tanks.get(item.uid) : undefined;
    if (!t) return false;
    // A dart while one is on finishes the old push at once, then starts again.
    if (Number.isFinite(t.dartAt)) t.pushed += dartPush((lastNow - t.dartAt) / DART_MS);
    t.dartAt = lastNow;
    h.open?.(item!.uid);
    return true;
  };

  const update = (now: number): void => {
    lastNow = now;
    if (h.view.items !== seenItems) {
      seenItems = h.view.items;
      rebuild();
      if (seenItems.some((i) => isTank(i.typeId))) readFish(now);
    } else if (tanks.size > 0 && now - lastRead > REFRESH_MS) readFish(now);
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
      const { z = 0 } = AQUARIUMS[t.typeId]!;
      const k = Number.isFinite(t.dartAt) ? (now - t.dartAt) / DART_MS : -1;
      if (k >= 1) {
        t.pushed += DART_PUSH_S;
        t.dartAt = -Infinity;
      }
      // Reduced motion: a dart still moves them on (a jump, no glide), so the tap visibly answers.
      const push = t.pushed + (k > 0 && k < 1 ? (reducedMotion() ? DART_PUSH_S : dartPush(k)) : 0);
      const shiver = k > 0 && k < 1 && !reducedMotion() ? Math.sin(k * 40) * 0.25 * (1 - k) : 0;
      t.fish.forEach(({ mesh: m, swim: beatOf, style, box, slot: i }) => {
        const at = tS + push + (uid % 97) * 1.3;
        const p = swimAt(i, n, at, box);
        m.position.set(p.x, p.y, p.z + z);
        m.rotation.set(0, p.yaw + shiver, 0);
        if (reducedMotion()) return void beatOf.set(0, 0, 0, 0);
        const beat = tailBeat(style, at + i * 0.37);
        beatOf.set(beat.phase, beat.wide, style.lag, turnBend(swimAt(i, n, at + 0.3, box).yaw - p.yaw));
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
