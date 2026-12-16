// The Inn doors of a room in 3D (suite - tavern - garden, the cellar door): a plank door in an oak frame on the back wall, over the
// doorway the shared data names (innDoorSpots). Only a picture and a tap target; walking onto the spot is how a door is used (game/places3d.ts).
import * as THREE from 'three';
import { innDoorSpots, isPublicRoomId, type Room } from '@pixel-hotel/shared';
import { box, cyl, mat, U } from '../kit.ts';
import { archTop } from './shell/shellKit.ts';
import { shellOn } from './shell/shellFlags.ts';
import { WALL_FACE } from './itemPose.ts';
import { mergeStatic } from './mergeStatic.ts';

export const DOOR_H = 1.75;

export function buildDoors(room: Room): THREE.Group {
  const group = new THREE.Group();
  // L5: a door is static, so its dozen parts merge (picking walks up to userData.doorId); the tavern and shared rooms merge lite.
  const lite = { lite: isPublicRoomId(room.id) || room.kind === 'shop' || room.kind === 'hotel' }; // HOTEL 10 DEC: own room too
  for (const d of innDoorSpots(room)) {
    const g = new THREE.Group();
    const w = (d.w * 32) / U;
    // KITCHEN APART (SAVE 56): a west-wall door (side 'west') stands in the left wall, facing east into the room.
    if (d.side === 'west') {
      g.position.set(d.spot.x / U + WALL_FACE, 0, (d.spot.y + d.spot.h / 2) / U);
      g.rotation.y = Math.PI / 2;
      // KITCHEN APART step 2: a side-wall door hides with ITS wall (roomView applyVisibility), not with the back walls.
      g.userData.wallSide = 'left';
      if (shellOn()) sideFrame(g, w, d.id.includes('cellar'));
    } else g.position.set((d.spot.x + d.spot.w / 2) / U, 0, d.spot.y / U + WALL_FACE);
    g.userData.doorId = d.id;
    // CELLAR 13 DEC (plan A5): the cellar stair door (both sides) is a low stone arch with an iron-banded door and a hanging key.
    if (shellOn() && d.id.includes('cellar')) {
      cellarDoor(g, w);
      mergeStatic(g, lite);
      group.add(g);
      continue;
    }
    const garden = d.id === 'tavern_to_garden';
    // Frame posts and lintel stand a little out of the wall; the door itself is flush with it.
    box(g, 0.16, DOOR_H + 0.12, 0.14, 'oak', -w / 2 + 0.12, 0, 0.06);
    box(g, 0.16, DOOR_H + 0.12, 0.14, 'oak', w / 2 - 0.12, 0, 0.06);
    box(g, w - 0.04, 0.18, 0.16, 'oak', 0, DOOR_H, 0.07);
    box(g, w - 0.4, DOOR_H, 0.05, 'outline', 0, 0, 0.02, 0);
    for (let i = 0; i < 4; i++) box(g, (w - 0.44) / 4 - 0.03, DOOR_H, 0.06, garden ? 'forest' : 'walnut', -w / 2 + 0.22 + ((w - 0.44) / 4) * (i + 0.5), 0, 0.03, 0.01);
    box(g, w - 0.44, 0.07, 0.08, 'ink', 0, 0.45, 0.06, 0);
    box(g, w - 0.44, 0.07, 0.08, 'ink', 0, 1.3, 0.06, 0);
    cyl(g, 0.05, 0.05, 0.05, 'gold', w / 4, 0.85, 0.09).rotation.x = Math.PI / 2;
    // A step mat in front of the door: the spot you walk onto.
    box(g, w - 0.3, 0.03, 0.7, garden ? 'green' : 'crimson', 0, 0, 0.5, 0);
    if (garden) {
      // A brass sprout reads at phone size. All pieces belong to the same walkable door target.
      box(g, 0.065, 0.36, 0.04, 'gold', 0, 0.59, 0.105, 0);
      for (const side of [-1, 1]) {
        const leaf = box(g, 0.33, 0.17, 0.04, 'butter', side * 0.15, 0.9 + side * 0.055, 0.11, 0);
        leaf.rotation.z = side * 0.52;
        box(g, 0.06, 0.008, 0.68, 'gold', side * (w / 2 - 0.29), 0.03, 0.5, 0);
      }
    }
    mergeStatic(g, lite);
    group.add(g);
  }
  return group;
}

/**
 * KITCHEN APART step 2: a west-wall door is set INTO the side wall's timber frame: a walnut post on a stone plinth each side of the opening
 * (the bar room's frame posts, plan A1) and, over a plank door, a head beam with two knee braces. The cellar's stone arch keeps its own top.
 */
function sideFrame(g: THREE.Group, w: number, cellar: boolean): void {
  for (const s of [-1, 1]) {
    box(g, 0.2, 2.3, 0.12, 'walnut', s * (w / 2 + 0.1), 0, 0.02, 0);
    box(g, 0.3, 0.26, 0.17, cellar ? 'slate' : 'tan', s * (w / 2 + 0.1), 0, 0.03, 0);
  }
  if (cellar) return;
  box(g, w + 0.44, 0.16, 0.13, 'walnut', 0, DOOR_H + 0.3, 0.03, 0);
  for (const s of [-1, 1]) {
    const brace = box(g, 0.42, 0.08, 0.06, 'walnut', 0, 0, 0.05, 0);
    brace.position.set(s * (w / 2 - 0.02), DOOR_H + 0.22, 0.05);
    brace.rotation.z = s * 0.7;
  }
}

/** CELLAR 13 DEC: the cellar stair door: stone jambs and a round arch (tan voussoirs), planks under iron bands with studs, a ring pull,
 * a key on a nail beside it, a worn stone step in front. Same size and spot as every Inn door (the tap target is the group). */
function cellarDoor(g: THREE.Group, w: number): void {
  const H = DOOR_H - 0.55;
  const R = w / 2 - 0.16;
  for (const s of [-1, 1]) {
    box(g, 0.22, H, 0.16, 'tan', s * (w / 2 - 0.13), 0, 0.06, 0);
    for (const y of [0.3, 0.85]) box(g, 0.26, 0.2, 0.17, 'sand', s * (w / 2 - 0.13), y, 0.065, 0);
  }
  archTop(g, R + 0.2, 0.12, 'tan', 0, H, 0.03, 10);
  archTop(g, R, 0.03, 'outline', 0, H, 0.085, 10);
  // The door: planks filling the arch, iron bands, studs and a ring.
  box(g, w - 0.44, H, 0.05, 'outline', 0, 0, 0.02, 0);
  for (let i = 0; i < 4; i++) box(g, (w - 0.44) / 4 - 0.03, H, 0.06, 'walnut', -w / 2 + 0.22 + ((w - 0.44) / 4) * (i + 0.5), 0, 0.03, 0.01);
  archTop(g, R - 0.04, 0.07, 'walnut', 0, H, 0.085, 10);
  for (const y of [0.35, 1.05]) {
    box(g, w - 0.44, 0.08, 0.08, 'dusk', 0, y, 0.06, 0);
    for (let i = 0; i < 4; i++) box(g, 0.04, 0.04, 0.03, 'steel', -w / 2 + 0.32 + ((w - 0.64) / 3) * i, y + 0.02, 0.105, 0);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 4, 10), mat('slate'));
  ring.position.set(w / 4, 0.72, 0.11);
  g.add(ring);
  box(g, 0.03, 0.03, 0.06, 'dusk', w / 2 + 0.12, 1.1, 0.04, 0);
  cyl(g, 0.035, 0.035, 0.015, 'gold', w / 2 + 0.12, 0.97, 0.08, 8).rotation.x = Math.PI / 2;
  box(g, 0.025, 0.12, 0.015, 'gold', w / 2 + 0.12, 0.84, 0.08, 0);
  // A worn stone step: the spot you walk onto.
  box(g, w - 0.3, 0.04, 0.6, 'slate', 0, 0, 0.45, 0.02);
}
