// The Inn doors of a room in 3D (suite - tavern - garden, the cellar door): a plank door in an oak frame on the back wall, over the
// doorway the shared data names (innDoorSpots). Only a picture and a tap target; walking onto the spot is how a door is used (game/places3d.ts).
import * as THREE from 'three';
import { innDoorSpots, isPublicRoomId, type Room } from '@pixel-hotel/shared';
import { box, cyl, U } from '../kit.ts';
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
    g.position.set((d.spot.x + d.spot.w / 2) / U, 0, d.spot.y / U + WALL_FACE);
    g.userData.doorId = d.id;
    // Frame posts and lintel stand a little out of the wall; the door itself is flush with it.
    box(g, 0.16, DOOR_H + 0.12, 0.14, 'oak', -w / 2 + 0.12, 0, 0.06);
    box(g, 0.16, DOOR_H + 0.12, 0.14, 'oak', w / 2 - 0.12, 0, 0.06);
    box(g, w - 0.04, 0.18, 0.16, 'oak', 0, DOOR_H, 0.07);
    box(g, w - 0.4, DOOR_H, 0.05, 'outline', 0, 0, 0.02, 0);
    for (let i = 0; i < 4; i++) box(g, (w - 0.44) / 4 - 0.03, DOOR_H, 0.06, 'walnut', -w / 2 + 0.22 + ((w - 0.44) / 4) * (i + 0.5), 0, 0.03, 0.01);
    box(g, w - 0.44, 0.07, 0.08, 'ink', 0, 0.45, 0.06, 0);
    box(g, w - 0.44, 0.07, 0.08, 'ink', 0, 1.3, 0.06, 0);
    cyl(g, 0.05, 0.05, 0.05, 'gold', w / 4, 0.85, 0.09).rotation.x = Math.PI / 2;
    // A step mat in front of the door: the spot you walk onto.
    box(g, w - 0.3, 0.03, 0.7, 'crimson', 0, 0, 0.5, 0);
    mergeStatic(g, lite);
    group.add(g);
  }
  return group;
}
