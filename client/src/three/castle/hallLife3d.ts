// SQ10 THE GREAT HALL's people in 3D: the STEWARD behind her desk (Quests), the HERALD at his stand (festivals and events) and two HALL
// GUARDS by the door. Who, where and what they say is data (shared/data/castle.json figures, castle.ts castleLine). They turn to you when
// you come close; a tap = they face you, wave and say their next line (castle3d.ts then opens their panel). Looks only: nobody sells,
// pays or asks for anything; nothing is saved. The same dolls, looks and bubbles as the Grand Hotel lobby (hotel/lobbyLife3d.ts).
import * as THREE from 'three';
import { BUILD_CELL, CASTLE_FIGURES, castleFigureAt, castleLine, type CastleFigure, type Point } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { YAW } from '../core/facing.ts';
import { lobbyLook3d } from '../hotel/lobbyLife3d.ts';
import { reducedMotion, U } from '../kit.ts';
import { mergeDollShadows } from '../square/dollShadows3d.ts';
import { createTownBubbles } from '../square/townBubbles3d.ts';

/** How close (px) you must come before a figure turns to you. */
const NOTICE_PX = 3 * BUILD_CELL;

interface Figure {
  def: CastleFigure;
  c: Character;
  home: number;
  said: number;
  hit: THREE.Mesh;
}

export interface HallLife3d {
  /** The figure under a ray (its invisible tap box), or null. */
  pick(ray: THREE.Raycaster): string | null;
  /** A tap on a figure: it faces `me`, waves and says its next line. */
  talk(id: string, me: Point): void;
  update(dt: number, t: number, me: Point): void;
  dispose(): void;
}

const yawTo = (from: Point, to: Point): number => Math.atan2(to.x - from.x, to.y - from.y);

export function buildHallLife(parent: THREE.Object3D): HallLife3d {
  const group = new THREE.Group();
  group.name = 'hallLife';
  parent.add(group);
  const bubbles = createTownBubbles(group);
  const hitGeo = new THREE.BoxGeometry(0.8, 1.9, 0.8);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hits = new THREE.Group();
  group.add(hits);
  const figures = new Map<string, Figure>();
  let now = 0;

  for (const def of CASTLE_FIGURES) {
    const at = castleFigureAt(def);
    const c = new Character(lobbyLook3d(def.look), at, 0, 800 + figures.size, true);
    const home = YAW[def.face];
    c.face(home);
    c.root.rotation.y = home;
    // Contact shadows only (a doll in the shadow-map pass costs about 1.4k triangles; NOTES GRAND HOTEL 7 DEC).
    c.root.traverse((o) => void (o.castShadow = false));
    group.add(c.root);
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.userData.figure = def.id;
    hit.position.set(at.x / U, 0.95, at.y / U);
    hits.add(hit);
    figures.set(def.id, { def, c, home, said: 0, hit });
  }
  const shadows = mergeDollShadows(group, [...figures.values()].map((f) => f.c.root));

  return {
    pick(ray) {
      const hit = ray.intersectObjects(hits.children, false)[0];
      return (hit?.object.userData.figure as string | undefined) ?? null;
    },
    talk(id, me) {
      const f = figures.get(id);
      if (!f) return;
      f.c.face(yawTo(f.c.pos, me));
      if (!reducedMotion()) f.c.gesture('wave', 900);
      const line = castleLine(id, f.said++);
      if (line) bubbles.say(f.c.root, line, now, true); // a tap: never waits (CALM PLACES 20 DEC)
    },
    update(dt, t, me) {
      now += dt * 1000;
      for (const f of figures.values()) {
        if (!bubbles.talking(f.c.root)) {
          const close = Math.hypot(me.x - f.c.pos.x, me.y - f.c.pos.y) < NOTICE_PX;
          f.c.face(close ? yawTo(f.c.pos, me) : f.home);
        }
        f.c.update(dt, t);
      }
      shadows.sync();
      bubbles.update(now);
    },
    dispose() {
      group.removeFromParent();
      bubbles.dispose();
      shadows.dispose();
      for (const f of figures.values()) f.c.dispose();
      hitGeo.dispose();
      hitMat.dispose();
    },
  };
}
