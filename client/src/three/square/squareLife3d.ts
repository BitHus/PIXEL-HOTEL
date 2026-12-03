// CS2 SQUARE LIFE in 3D (docs/PLAN-CASTLE-SQUARE.md 1.4): the day's 4-6 browsing townsfolk (guest dolls, looks only) walking between the stall
// sides, the well and the notice board, plus the invisible tap boxes of the notice board and the Grand Hotel front door. Who browses and where
// they go next is pure (shared squareLife.ts squareFolk / folkNext); this only walks them on the square's grid. No rules here.
import * as THREE from 'three';
import { BUILD_CELL, folkNext, folkStops, guestLook, squareFolk, squareGrid, squareHotelDoorRect, squarePath, type Point, type SquareScene } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { YAW } from '../core/facing.ts';
import { U } from '../kit.ts';
import { guestLook3d } from '../people/guestDress3d.ts';

export type SquareSpot = 'board' | 'hotel' | 'errand';

export interface SquareLife3d {
  /** The notice board or the hotel door under a ray, or null. */
  pick(ray: THREE.Raycaster): SquareSpot | null;
  update(dt: number, t: number): void;
  dispose(): void;
}

interface Folk {
  c: Character;
  i: number;
  step: number;
  stop: number;
  /** ms left to linger at the stop (counts down only while standing). */
  wait: number;
}

/** Board footprint (cells 12-13, row 1) and its height, world units. */
const BOARD = { x: 12, z: 1, w: 2, d: 1, h: 2.2 };

/** GP3-13: where the errand townsfolk stands (cell 8, 10: by the south gate, left of the arrival) and the cell to walk to (just below). */
const ERRAND_AT: Point = { x: 8 * BUILD_CELL + BUILD_CELL / 2, y: 10 * BUILD_CELL + BUILD_CELL / 2 };
export const errandFront = (): Point => ({ x: ERRAND_AT.x, y: ERRAND_AT.y + BUILD_CELL });

export function buildSquareLife(parent: THREE.Object3D, scene: SquareScene, day: number, errandSeed: number | null = null): SquareLife3d {
  const group = new THREE.Group();
  const hits = new THREE.Group();
  group.add(hits);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const owned: { dispose(): void }[] = [hitMat];
  const hitBox = (spot: SquareSpot, x: number, z: number, w: number, d: number, h: number): void => {
    const geo = new THREE.BoxGeometry(w, h, d);
    owned.push(geo);
    const m = new THREE.Mesh(geo, hitMat);
    m.position.set(x + w / 2, h / 2, z + d / 2);
    m.userData.spot = spot;
    hits.add(m);
  };
  hitBox('board', BOARD.x, BOARD.z, BOARD.w, BOARD.d, BOARD.h);
  const door = squareHotelDoorRect();
  hitBox('hotel', door.x / U - 0.35, -0.2, door.w / U + 0.7, 0.6, 2.6);

  // The errand asker: one doll standing still by the gate (only while an errand is on offer), tap box on it.
  let asker: Character | null = null;
  if (errandSeed !== null) {
    asker = new Character(guestLook3d(guestLook(errandSeed)), { ...ERRAND_AT }, 0, 900);
    asker.face(YAW.down);
    asker.root.rotation.y = YAW.down;
    asker.root.traverse((o) => void (o.castShadow = false));
    group.add(asker.root);
    hitBox('errand', ERRAND_AT.x / U - 0.5, ERRAND_AT.y / U - 0.5, 1, 1, 2);
  }

  const grid = squareGrid(scene);
  const stops = folkStops();
  const folk: Folk[] = squareFolk(day).map((f, i) => {
    // Spread them out: each starts at its own stop of the day.
    const start = folkNext(day, i, -1, -1).stop;
    const c = new Character(guestLook3d(guestLook(f.look)), { ...stops[start]!.at }, f.speed, 200 + i);
    c.face(YAW[stops[start]!.face]);
    c.root.rotation.y = YAW[stops[start]!.face];
    // Contact shadows only (the dolls' own shadow-map pass would cost about 1.4k triangles each: the square's budget, NOTES CS2).
    c.root.traverse((o) => void (o.castShadow = false));
    group.add(c.root);
    return { c, i, step: 0, stop: start, wait: 1500 + i * 900 };
  });

  function next(f: Folk): void {
    const n = folkNext(day, f.i, f.step++, f.stop);
    const to: Point = stops[n.stop]!.at;
    const path = squarePath(scene, f.c.pos, to, grid);
    f.wait = n.waitMs;
    if (!path || path.length < 2) {
      f.stop = n.stop;
      return;
    }
    f.stop = n.stop;
    f.c.walk([{ ...f.c.pos }, ...path.slice(1)], () => {
      const s = stops[f.stop]!;
      f.c.face(YAW[s.face]);
    });
  }

  parent.add(group);
  return {
    pick(ray) {
      const hit = ray.intersectObjects(hits.children, false)[0];
      return (hit?.object.userData.spot as SquareSpot | undefined) ?? null;
    },
    update(dt, t) {
      asker?.update(dt, t);
      for (const f of folk) {
        if (!f.c.walking) {
          f.wait -= dt * 1000;
          if (f.wait <= 0) next(f);
        }
        f.c.update(dt, t);
      }
    },
    dispose() {
      group.removeFromParent();
      asker?.dispose();
      for (const f of folk) f.c.dispose();
      for (const o of owned) o.dispose();
    },
  };
}

/** Where to stand to read the board: the cell in front of its right half. */
export const boardFront = (): Point => ({ x: (BOARD.x + 1) * BUILD_CELL + BUILD_CELL / 2, y: (BOARD.z + BOARD.d) * BUILD_CELL + BUILD_CELL / 2 });
