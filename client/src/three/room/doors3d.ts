// The Inn doors of a room in 3D (suite - tavern - garden, the cellar door): a plank door in an oak frame on the back wall, over the
// doorway the shared data names (innDoorSpots). Only a picture and a tap target; walking onto the spot is how a door is used (game/places3d.ts).
import * as THREE from 'three';
import { innDoorSpots, isPublicRoomId, type InnDoorSpot, type Room } from '@pixel-hotel/shared';
import { box, cyl, mat, U } from '../kit.ts';
import { archTop, disc, lump } from './shell/shellKit.ts';
import { shellOn } from './shell/shellFlags.ts';
import { WALL_FACE } from './itemPose.ts';
import { mergeStatic } from './mergeStatic.ts';
import { buildDoorMats } from './doorMats3d.ts';
import { wordSign } from './wordSign3d.ts';

export const DOOR_H = 1.75;

/** The stair foot (the worn step in front of the arch) lies below this height: a tap there is a floor tap, never the door. */
export const STAIR_FOOT_TOP = 0.06;

/** The Inn door whose picture the ray hits, or null. A stairs door answers only above its foot slab (shared doorTapAt: only the arch travels). */
export function pickDoorId(doors: THREE.Group, ray: THREE.Raycaster): string | null {
  const shown = doors.children.filter((d) => d.visible);
  if (!doors.visible || !shown.length) return null;
  for (const hit of ray.intersectObjects(shown, true)) {
    let o: THREE.Object3D | null = hit.object;
    while (o && o.userData.doorId === undefined) o = o.parent;
    if (o?.userData.stairs && hit.point.y <= STAIR_FOOT_TOP) continue;
    return o ? (o.userData.doorId as string) : null;
  }
  return null;
}

export function buildDoors(room: Room): THREE.Group {
  const group = new THREE.Group();
  // L5: a door is static, so its dozen parts merge (picking walks up to userData.doorId); the tavern and shared rooms merge lite.
  const lite = { lite: isPublicRoomId(room.id) || room.kind === 'shop' || room.kind === 'hotel', house: room.kind === 'shop', ...(room.kind === 'shop' ? { paint: 'shell' as const } : {}) }; // HOTEL 10 DEC: own room too
  for (const d of innDoorSpots(room)) {
    const g = new THREE.Group();
    const w = (d.w * 32) / U;
    // KITCHEN APART (SAVE 56): a west-wall door (side 'west') stands in the left wall, facing east into the room.
    if (d.side === 'west') {
      g.position.set(d.spot.x / U + WALL_FACE, 0, (d.spot.y + d.spot.h / 2) / U);
      g.rotation.y = Math.PI / 2;
      // KITCHEN APART step 2: a side-wall door hides with ITS wall (roomView applyVisibility), not with the back walls.
      g.userData.wallSide = 'left';
      if (shellOn()) sideFrame(g, w, d.id.includes('cellar'), d.id.includes('suite'));
    } else g.position.set((d.spot.x + d.spot.w / 2) / U, 0, d.spot.y / U + WALL_FACE);
    g.userData.doorId = d.id;
    // CELLAR 13 DEC (plan A5): the cellar stair door (both sides) is a low stone arch with an iron-banded door and a hanging key.
    if (shellOn() && d.id.includes('cellar')) {
      if (d.stairs) {
        g.userData.stairs = true; // pickDoorId: its foot slab is floor
        stairsArch(g, w);
        // R21-LAYOUT-1a: flush in the wall behind the bar it casts nothing worth a shadow-pass call (tavern budget: 120 calls).
        g.traverse((o) => (o.castShadow = false));
      } else if (d.tight) cellarWallDoor(g, w);
      else cellarDoor(g, w);
      mergeStatic(g, lite);
      group.add(g);
      continue;
    }
    // TAVERN SLICE 5 (plan A5, T3): the suite door (both sides) is a carved oak double door under a crescent-moon crest; its lantern hangs
    // on the wall beside it (world.ts suiteLanterns: the wall's lit-glass batch, no new draw call).
    if (shellOn() && d.id.includes('suite')) {
      suiteDoor(g, w);
      // FIRST HOUR 23 DEC (blind playtest: the biggest door was taken for the way to town): a board on an arm over the door says whose it is.
      const board = d.id === 'tavern_to_suite' ? wordSign('Your room') : null;
      if (board) box(g, 0.06, 0.06, 0.9, 'walnut', 0, 2.42, 0.45, 0);
      mergeStatic(g, lite);
      if (board) {
        board.position.set(0, 2.2, 0.82);
        g.add(board);
      }
      group.add(g);
      continue;
    }
    // DOORS D4 (PLAN-DOORS-14DEC 3, nr 3): the way out to your land is a GARDEN ARCH, not a plank door.
    if (shellOn() && d.id === 'tavern_to_garden') {
      gardenArch(g, w);
      mergeStatic(g, lite);
      group.add(g);
      continue;
    }
    // Frame posts and lintel stand a little out of the wall; the door itself is flush with it.
    box(g, 0.16, DOOR_H + 0.12, 0.14, 'oak', -w / 2 + 0.12, 0, 0.06);
    box(g, 0.16, DOOR_H + 0.12, 0.14, 'oak', w / 2 - 0.12, 0, 0.06);
    box(g, w - 0.04, 0.18, 0.16, 'oak', 0, DOOR_H, 0.07);
    box(g, w - 0.4, DOOR_H, 0.05, 'outline', 0, 0, 0.02, 0);
    const garden = d.id === 'tavern_to_garden'; // only without the shell (the arch above has it)
    for (let i = 0; i < 4; i++) box(g, (w - 0.44) / 4 - 0.03, DOOR_H, 0.06, garden ? 'forest' : 'walnut', -w / 2 + 0.22 + ((w - 0.44) / 4) * (i + 0.5), 0, 0.03, 0.01);
    box(g, w - 0.44, 0.07, 0.08, 'ink', 0, 0.45, 0.06, 0);
    box(g, w - 0.44, 0.07, 0.08, 'ink', 0, 1.3, 0.06, 0);
    cyl(g, 0.05, 0.05, 0.05, 'gold', w / 4, 0.85, 0.09).rotation.x = Math.PI / 2;
    // DOORS D1: the red step mat gave way to the light mat (doorMats3d.ts); a low oak threshold stays.
    box(g, w - 0.3, 0.03, 0.12, 'walnut', 0, 0, 0.12, 0);
    // DOORS D1 picture sign: a door back to the tavern hangs a board with a foaming mug over its lintel.
    if (d.id.endsWith('_to_tavern')) mugSign(g);
    mergeStatic(g, lite);
    group.add(g);
  }
  // DOORS D1: the light mats of every doorway (one mesh, one draw call; not a pick target).
  const mats = buildDoorMats(room);
  if (mats) group.add(mats);
  return group;
}

/** DOORS D1: a small oak board on two chains over the lintel with a foaming mug on it (the same mug as the map's tavern pin). */
function mugSign(g: THREE.Group): void {
  const y = DOOR_H + 0.32;
  for (const s of [-1, 1]) box(g, 0.02, 0.16, 0.02, 'dusk', s * 0.2, DOOR_H + 0.17, 0.12, 0);
  box(g, 0.56, 0.34, 0.05, 'walnut', 0, y - 0.17, 0.12, 0);
  box(g, 0.5, 0.28, 0.02, 'oak', 0, y - 0.14, 0.15, 0);
  // The mug: body, foam, handle.
  box(g, 0.14, 0.15, 0.03, 'butter', -0.02, y - 0.12, 0.17, 0);
  box(g, 0.17, 0.05, 0.035, 'cream', -0.02, y + 0.02, 0.17, 0);
  box(g, 0.05, 0.1, 0.03, 'butter', 0.08, y - 0.095, 0.17, 0);
}

/**
 * DOORS D4 (PLAN-DOORS-14DEC nr 3): the GARDEN ARCH: two oak posts wound with ivy under a round oak arch with leaves and a few flowers,
 * daylight and a hedge seen through it, and a low picket gate in the opening. Same size and spot as every Inn door (the tap target is the
 * group); nothing reaches past the spot into the room. Under the 1,000 triangles the plan allows a door (flat boxes, no rounding).
 */
function gardenArch(g: THREE.Group, w: number): void {
  const H = DOOR_H - 0.45;
  const R = w / 2 - 0.12;
  // K1 22 DEC: a garden seen through the arch: low golden light, a round tree and rows of leafy bushes in front of it (the flat slate sheet
  // read as a dark blue panel). The light is the lanterns' own lit material (no new draw call).
  const lit = mat('butter', LAND_LANTERN_GLOW);
  box(g, w - 0.36, 0.6, 0.04, lit, 0, H - 0.6, 0.01, 0);
  box(g, w - 0.36, 0.72, 0.03, 'forest', 0, 0, 0.02, 0);
  box(g, 0.1, 0.6, 0.02, 'oak', -0.44, 0.5, 0.035, 0);
  for (const [x, y, r, c, z] of [[-0.44, 1.3, 0.34, 'forest', 0.036], [-0.52, 1.38, 0.2, 'green', 0.05], [-0.2, 0.72, 0.26, 'forest', 0.04], [0.24, 0.78, 0.3, 'forest', 0.04],
    [0.62, 0.8, 0.26, 'forest', 0.04], [-0.6, 0.66, 0.22, 'green', 0.05], [0.02, 0.62, 0.24, 'green', 0.05], [0.46, 0.64, 0.26, 'green', 0.05]] as const) disc(g, r, 0.02, c, x, y, z, 9);
  for (const [x, y, c] of [[-0.55, 0.72, 'crimson'], [0.06, 0.7, 'butter'], [0.4, 0.74, 'crimson'], [0.58, 0.66, 'butter']] as const) disc(g, 0.05, 0.02, c, x, y, 0.066, 6);
  // Posts and the arch.
  for (const s of [-1, 1]) {
    box(g, 0.18, H, 0.16, 'oak', s * (w / 2 - 0.12), 0, 0.07, 0);
    box(g, 0.26, 0.18, 0.2, 'tan', s * (w / 2 - 0.12), 0, 0.08, 0);
  }
  archTop(g, R + 0.04, 0.14, 'oak', 0, H, 0.03, 10);
  const sky = archTop(g, R - 0.12, 0.15, 'cream', 0, H, 0.035, 10);
  sky.material = lit;
  // Ivy up the posts and along the arch, flowers in it.
  const leaf = (x: number, y: number, c: 'forest' | 'green' | 'lime', r = 0.6): void => {
    const m = box(g, 0.13, 0.09, 0.04, c, x, y, 0.17, 0);
    m.rotation.z = r;
  };
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) leaf(s * (w / 2 - 0.12) + (k % 2 ? 0.06 : -0.06), 0.25 + k * 0.24, k % 2 ? 'forest' : 'green', s * (k % 2 ? 0.7 : -0.5));
  }
  for (let k = 0; k <= 8; k++) {
    const a = (k / 8) * Math.PI;
    leaf(Math.cos(a) * (R - 0.02), H + Math.sin(a) * (R - 0.02), k % 2 ? 'forest' : 'green', a + 0.4);
  }
  for (const [x, y, c] of [[-(w / 2 - 0.14), 0.95, 'crimson'], [w / 2 - 0.1, 0.6, 'cream'], [-0.42, H + 0.62, 'crimson'], [0.3, H + 0.7, 'gold'], [0.62, H + 0.36, 'cream']] as const) {
    box(g, 0.08, 0.08, 0.04, c, x, y, 0.2, 0);
  }
  // The low picket gate (two leaves, a small gap in the middle), a latch.
  const gw = (w - 0.4) / 2 - 0.03;
  for (const s of [-1, 1]) {
    const cx = s * (gw / 2 + 0.03);
    for (const y of [0.18, 0.5]) box(g, gw, 0.07, 0.04, 'tan', cx, y, 0.1, 0);
    for (let i = 0; i < 4; i++) box(g, 0.1, 0.62, 0.04, 'sand', cx - gw / 2 + 0.06 + ((gw - 0.12) / 3) * i, 0.02, 0.12, 0);
  }
  box(g, 0.1, 0.04, 0.04, 'dusk', 0, 0.5, 0.15, 0);
  // A worn plank step: the spot you walk onto (the light mat lies over it).
  box(g, w - 0.3, 0.03, 0.12, 'walnut', 0, 0, 0.12, 0);
  landSign(g, w, H);
}

/**
 * PHONE VIEW 20 DEC: the lantern glass AND the evening light in the garden arch share ONE lit material (a warm butter glow), so the land door
 * adds a single draw call (the tavern's phone budget, tavernBudget.test.ts); everything else on the sign uses the arch's own colours.
 */
export const LAND_LANTERN_GLOW = 0.7;

/**
 * PHONE VIEW 20 DEC (tester 20 Dec #9, owner "the phone screen is unclear": the land door was a faint frame at the kitchen's far edge, no
 * label, and the two big front doors looked like the way out): the garden arch says what it is without HUD text. A SPROUT SIGN (an oak
 * board with a green seedling on a soil mound, the land's picture) hangs on two chains from the arch crown, and a LIT LANTERN sits on
 * each post, so the doorway glows in the dark kitchen corner. Everything stays inside the door's width and within 0.35 of the wall face.
 */
export function landSign(g: THREE.Group, w: number, H: number): void {
  const y = H + 0.06;
  const lit = mat('butter', LAND_LANTERN_GLOW);
  // Chains from the crown, the board (walnut rim, a pale face: K1 22 Dec, the light now stands behind it in the arch).
  for (const s of [-1, 1]) box(g, 0.025, 0.3, 0.025, 'dusk', s * 0.3, y + 0.44, 0.2, 0);
  box(g, 0.68, 0.48, 0.05, 'walnut', 0, y, 0.2, 0);
  box(g, 0.58, 0.38, 0.02, 'cream', 0, y + 0.05, 0.23, 0);
  // K1 22 DEC: a fat turnip with its leaves (the seedling on a soil mound read as a black little man).
  const root = disc(g, 0.13, 0.03, 'crimson', 0, y + 0.19, 0.25, 9);
  root.scale.x = 1.2;
  disc(g, 0.075, 0.03, 'cream', 0, y + 0.13, 0.262, 7);
  for (const [s, c] of [[-1, 'forest'], [1, 'forest'], [0, 'green']] as const) {
    const leaf = box(g, 0.08, 0.17, 0.03, c, s * 0.085, y + 0.28, 0.25 + (s ? 0 : 0.01), 0.02);
    leaf.rotation.z = -s * 0.7;
  }
  // A lit lantern on each post: an iron bracket out of the post, a cap, glowing glass, a base.
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.12);
    box(g, 0.04, 0.04, 0.16, 'dusk', x, 1.28, 0.22, 0);
    box(g, 0.17, 0.04, 0.17, 'dusk', x, 1.24, 0.26, 0);
    box(g, 0.13, 0.18, 0.13, lit, x, 1.06, 0.26, 0);
    box(g, 0.16, 0.03, 0.16, 'dusk', x, 1.03, 0.26, 0);
  }
}

/**
 * KITCHEN APART step 2: a west-wall door is set INTO the side wall's timber frame: a walnut post on a stone plinth each side of the opening
 * (the bar room's frame posts, plan A1) and, over a plank door, a head beam with two knee braces. The cellar's stone arch keeps its own top.
 */
function sideFrame(g: THREE.Group, w: number, cellar: boolean, ownHead = false): void {
  for (const s of [-1, 1]) {
    box(g, 0.2, 2.3, 0.12, 'walnut', s * (w / 2 + 0.1), 0, 0.02, 0);
    box(g, 0.3, 0.26, 0.17, cellar ? 'slate' : 'tan', s * (w / 2 + 0.1), 0, 0.03, 0);
  }
  // TAVERN SLICE 5: the suite door's pediment and crest are its head (a beam there would cut through them).
  if (cellar || ownHead) return;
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

/**
 * TAVERN 22 DEC (owner: "the cellar door on the wall left of the bar"): the cellar door of the planV 3 tavern. A round-topped oak door, lighter
 * than the panelling so it stands out, in a ring of wedge stones; in its round top the head of a cask with a tap (the picture of what is
 * behind it), under it planks on two long strap hinges and a ring; an iron lantern on each side, two worn steps at its foot. Nothing leaves
 * the wall by over 0.35 and the door's width is the doorway's. The lit glass is cellarLanterns (the wall's own batch: no draw call).
 */
export function cellarWallDoor(g: THREE.Group, w: number): void {
  const H = 1.22;
  const R = w / 2 - 0.3;
  for (const s of [-1, 1]) {
    const x = s * (R + 0.12);
    box(g, 0.26, H, 0.2, 'tan', x, 0, 0.07, 0);
    for (const y of [0.02, 0.62]) box(g, 0.32, 0.27, 0.23, 'sand', x, y, 0.075, 0);
  }
  for (let i = 0; i < 9; i++) {
    const a = ((i + 0.5) / 9) * Math.PI;
    const stone = box(g, 0.27, 0.27, 0.21, i === 4 ? 'sand' : i % 2 ? 'clay' : 'tan', 0, 0, 0.07, 0);
    stone.position.set(Math.cos(a) * (R + 0.12), H + Math.sin(a) * (R + 0.12), 0.075);
    stone.rotation.z = a;
  }
  // The leaf: a dark back, five oak planks, the round top.
  box(g, 2 * R, H, 0.04, 'outline', 0, 0, 0.02, 0);
  archTop(g, R, 0.03, 'outline', 0, H, 0.02, 12);
  const pw = (2 * R - 0.06) / 5;
  for (let i = 0; i < 5; i++) box(g, pw - 0.025, H - 0.02, 0.05, i % 2 ? 'clay' : 'oak', -R + 0.03 + pw * (i + 0.5), 0.02, 0.055, 0);
  // The cask head over the planks: hoop, staves, a brass tap.
  disc(g, R - 0.05, 0.05, 'dusk', 0, H + 0.02, 0.075, 14);
  disc(g, R - 0.13, 0.05, 'tan', 0, H + 0.02, 0.095, 14);
  for (const x of [-0.27, 0, 0.27]) box(g, 0.025, 2 * Math.sqrt((R - 0.15) ** 2 - x * x), 0.02, 'walnut', x, H + 0.02 - Math.sqrt((R - 0.15) ** 2 - x * x), 0.115, 0);
  box(g, 0.09, 0.09, 0.2, 'gold', 0, H - 0.2, 0.2, 0);
  box(g, 0.07, 0.12, 0.07, 'gold', 0, H - 0.3, 0.27, 0);
  box(g, 0.04, 0.12, 0.04, 'gold', 0, H - 0.12, 0.22, 0);
  box(g, 0.2, 0.05, 0.05, 'gold', 0, H - 0.02, 0.22, 0);
  // Long strap hinges with studs, the ring pull.
  for (const y of [0.22, 0.52]) {
    box(g, 2 * R - 0.24, 0.09, 0.03, 'ink', -0.09, y, 0.09, 0);
    for (let i = 0; i < 4; i++) box(g, 0.05, 0.05, 0.02, 'steel', -R + 0.16 + i * 0.3, y + 0.02, 0.11, 0);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 4, 10), mat('gold'));
  ring.position.set(R - 0.16, 0.76, 0.11);
  g.add(ring);
  // The lanterns' iron: a plate, an arm, a cap and a base (their glass: cellarLanterns).
  for (const s of [-1, 1]) {
    const x = s * CELLAR_LANTERN.x;
    box(g, 0.12, 0.2, 0.03, 'ink', x, 1.62, 0.02, 0);
    box(g, 0.04, 0.04, CELLAR_LANTERN.out + 0.02, 'ink', x, 1.74, CELLAR_LANTERN.out / 2, 0);
    box(g, 0.2, 0.05, 0.2, 'ink', x, CELLAR_LANTERN.y + 0.23, CELLAR_LANTERN.out, 0);
    box(g, 0.19, 0.04, 0.19, 'ink', x, CELLAR_LANTERN.y - 0.04, CELLAR_LANTERN.out, 0);
  }
  box(g, 2 * R + 0.3, 0.06, 0.34, 'tan', 0, 0, 0.27, 0);
  box(g, 2 * R + 0.06, 0.03, 0.62, 'sand', 0, 0, 0.42, 0);
}

/** TAVERN 22 DEC: the lanterns beside the planV 3 cellar door: from the doorway's middle, up, out of the wall face (units). */
export const CELLAR_LANTERN = { x: 1.0, y: 1.42, out: 0.22 };

/** Their lit glass, in the back wall's own glass batch. */
export function cellarLanterns(wall: THREE.Object3D, spot: InnDoorSpot['spot'], glass: THREE.Material): void {
  for (const s of [-1, 1]) box(wall, 0.15, 0.23, 0.15, glass, (spot.x + spot.w / 2) / U + s * CELLAR_LANTERN.x, CELLAR_LANTERN.y, spot.y / U + WALL_FACE + CELLAR_LANTERN.out, 0).castShadow = false;
}

/**
 * TAVERN 22 DEC: the same door from behind (world.ts puts it in the static batch): the sloping cellar hatch outside against the footing,
 * stone cheeks, two plank leaves with iron straps, a cask beside it. It stays when the wall is cut away, so the cellar also reads from the
 * back. Origin = the middle of the doorway on the wall line, -z = outside.
 */
export function cellarHatch(p: THREE.Object3D, x: number, z: number): void {
  const G = -0.65;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  p.add(g);
  for (const s of [-1, 1]) {
    box(g, 0.24, 0.62, 0.62, 'tan', s * 0.92, G, -0.56, 0);
    box(g, 0.24, 0.34, 0.55, 'sand', s * 0.92, G, -1.1, 0);
  }
  box(g, 2.08, 0.16, 0.2, 'sand', 0, G, -1.46, 0);
  const slope = new THREE.Group();
  slope.position.set(0, G + 0.36, -0.82);
  slope.rotation.x = -0.42;
  g.add(slope);
  box(slope, 1.62, 0.05, 1.28, 'outline', 0, -0.05, 0, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) box(slope, 0.24, 0.05, 1.24, i % 2 ? 'clay' : 'oak', s * (0.15 + i * 0.26), 0, 0, 0);
    for (const dz of [-0.38, 0.38]) box(slope, 0.68, 0.03, 0.09, 'ink', s * 0.42, 0.05, dz, 0);
    box(slope, 0.05, 0.05, 0.16, 'gold', s * 0.1, 0.05, 0, 0);
  }
  cyl(g, 0.27, 0.24, 0.66, 'oak', 1.5, G, -0.72, 9);
  for (const y of [0.12, 0.48]) cyl(g, 0.29, 0.29, 0.06, 'dusk', 1.5, G + y, -0.72, 9);
}

/**
 * R21-LAYOUT-1a: the cellar STAIRS behind the bar (planV 2): the same low stone arch, but open. K1 22 DEC: the opening is really open up to
 * the crown (a full stone disc hid it, so it read as a black gap): stone treads run away into it, each one narrower and darker, side walls
 * close in, and a cool green light hangs at the bottom of the stairs. The hatch leans open on the left, a big lit lantern hangs on the right.
 * The bar hides everything under about 0.9 from the front, so the picture sits high. One merged group; nothing leaves the wall by over 0.3.
 */
export function stairsArch(g: THREE.Group, w: number): void {
  const H = DOOR_H - 0.45;
  const R = w / 2 - 0.16;
  for (const s of [-1, 1]) {
    box(g, 0.22, H, 0.16, 'tan', s * (w / 2 - 0.13), 0, 0.06, 0);
    for (const y of [0.3, 0.85]) box(g, 0.26, 0.2, 0.17, 'sand', s * (w / 2 - 0.13), y, 0.065, 0);
  }
  // The arch: seven wedge stones round the opening, the keystone lighter.
  for (let i = 0; i < 7; i++) {
    const a = ((i + 0.5) / 7) * Math.PI;
    const stone = box(g, 0.25, 0.41, 0.15, i === 3 ? 'sand' : i % 2 ? 'clay' : 'tan', 0, 0, 0.06, 0);
    stone.position.set(Math.cos(a) * (R + 0.06), H + Math.sin(a) * (R + 0.06), 0.06);
    stone.rotation.z = a;
  }
  // The well: dark stone to the crown, the cool light low in the distance, side walls closing in.
  box(g, w - 0.44, H, 0.03, 'outline', 0, 0, -0.005, 0);
  archTop(g, R, 0.03, 'outline', 0, H, -0.005, 10);
  // Plain palette colours in here (no glow material: the tavern has no draw call to spare).
  archTop(g, 0.4, 0.02, 'pine', 0, 1.24, 0.015, 8);
  archTop(g, 0.27, 0.02, 'forest', 0, 1.24, 0.025, 8);
  const TREADS = ['sand', 'sand', 'tan', 'tan', 'oak', 'oak'] as const;
  TREADS.forEach((c, i) => {
    const y = i * 0.21;
    const tw = w - 0.48 - i * 0.14;
    const out = 0.05 + (5 - i) * 0.018;
    box(g, tw, 0.21, out - 0.015, 'walnut', 0, y, 0.02, 0);
    box(g, tw, 0.13, out, c, 0, y + 0.08, 0.02, 0);
  });
  // The oak hatch, folded open against the wall left of the arch.
  box(g, 0.08, H - 0.2, 0.05, 'walnut', -w / 2 - 0.12, 0.05, 0.06, 0);
  box(g, 0.1, 0.06, 0.06, 'ink', -w / 2 - 0.12, 0.4, 0.09, 0);
  box(g, 0.1, 0.06, 0.06, 'ink', -w / 2 - 0.12, 0.9, 0.09, 0);
  // A lantern on an iron hook, high on the right post where the bar never hides it. Its lit glass is stairsLantern (the wall's batch).
  const lx = w / 2 - STAIRS_LANTERN.inset;
  box(g, 0.05, 0.05, 0.24, 'outline', lx, 1.5, 0.16, 0);
  box(g, 0.2, 0.05, 0.2, 'outline', lx, 1.4, 0.24, 0);
  box(g, 0.19, 0.04, 0.19, 'outline', lx, 1.14, 0.24, 0);
  // A worn stone step at the foot: the spot you stand on (never a pick target: its top stays under STAIR_FOOT_TOP).
  box(g, w - 0.3, 0.04, 0.6, 'tan', 0, 0, 0.45, 0.02);
}

/** K1 22 DEC: where the stairs lantern hangs: from the doorway's right edge inward, up and out of the wall face (units). */
export const STAIRS_LANTERN = { inset: 0.1, y: 1.18, out: 0.24 };

/** The stairs lantern's lit glass: world.ts hands it to the back wall's own glass batch, so the light costs no draw call. */
export function stairsLantern(wall: THREE.Object3D, spot: InnDoorSpot['spot'], glass: THREE.Material): void {
  box(wall, 0.15, 0.22, 0.15, glass, (spot.x + spot.w) / U - STAIRS_LANTERN.inset, STAIRS_LANTERN.y, spot.y / U + WALL_FACE + STAIRS_LANTERN.out, 0);
}

/**
 * K1 22 DEC: the garden's edge outside the land door (world.ts puts it in the static batch): two stone steps down to the grass between two
 * round bushes and a bit of fence. It stays when the wall is cut away, so the way to the garden also reads from behind. Origin = the middle
 * of the doorway on the wall line, -z = outside; the grass lies at GRASS_Y.
 */
export function gardenEdge(p: THREE.Object3D, x: number, z: number): void {
  const G = -0.65;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  p.add(g);
  box(g, 1.5, 0.45, 0.42, 'tan', 0, G, -0.42, 0);
  box(g, 1.7, 0.22, 0.42, 'sand', 0, G, -0.84, 0);
  for (const s of [-1, 1]) {
    lump(g, 0.42, 0.5, 0.4, 'forest', s * 1.18, G + 0.36, -0.62, 1);
    lump(g, 0.27, 0.32, 0.26, 'green', s * 1.05, G + 0.62, -0.72, 1);
    for (const [dx, dy, dz] of [[0.02, 0.82, -0.88], [0.3, 0.52, -0.98], [-0.2, 0.44, -0.96]] as const) lump(g, 0.07, 0.07, 0.07, s < 0 ? 'crimson' : 'gold', s * (1.1 + dx), G + dy, dz);
    for (const dx of [1.75, 2.1]) box(g, 0.12, 0.75, 0.1, 'oak', s * dx, G, -0.5, 0);
    for (const y of [0.28, 0.54]) box(g, 0.72, 0.08, 0.06, 'tan', s * 1.92, G + y, -0.5, 0);
  }
}

/**
 * TAVERN SLICE 5 (plan A5): the suite door, the way to your rooms: carved oak jambs on stone plinths, a lintel with a low pediment and a
 * crescent moon on a night-blue medallion, two oak leaves with raised panels, strap hinges and brass ring pulls, a plum mat with a gold
 * edge. Same size and spot as every Inn door (the tap target is the group); nothing reaches past the door spot into the room but the mat.
 */
function suiteDoor(g: THREE.Group, w: number): void {
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.12);
    box(g, 0.2, DOOR_H + 0.12, 0.16, 'oak', x, 0, 0.06, 0);
    box(g, 0.05, DOOR_H - 0.25, 0.02, 'walnut', x, 0.3, 0.145, 0); // a fluted groove down the jamb
    box(g, 0.26, 0.28, 0.2, 'tan', x, 0, 0.07, 0);
    box(g, 0.24, 0.08, 0.2, 'walnut', x, DOOR_H - 0.1, 0.07, 0); // a carved capital under the lintel
  }
  box(g, w + 0.06, 0.2, 0.18, 'oak', 0, DOOR_H, 0.07, 0);
  box(g, w - 0.1, 0.04, 0.02, 'walnut', 0, DOOR_H + 0.08, 0.165, 0);
  // The pediment: two sloped boards meeting over the medallion.
  for (const s of [-1, 1]) {
    const board = box(g, w / 2 + 0.06, 0.08, 0.12, 'walnut', 0, 0, 0.06, 0);
    board.position.set(s * (w / 4 - 0.02), DOOR_H + 0.3, 0.06);
    board.rotation.z = -s * 0.24;
  }
  const disc = (r: number, c: Parameters<typeof cyl>[4], x: number, y: number, z: number): void => {
    cyl(g, r, r, 0.03, c, x, y, z, 12).rotation.x = Math.PI / 2;
  };
  disc(0.15, 'gold', 0, DOOR_H + 0.2, 0.14);
  disc(0.12, 'navy', 0, DOOR_H + 0.2, 0.16);
  disc(0.075, 'butter', -0.02, DOOR_H + 0.2, 0.18);
  disc(0.065, 'navy', 0.025, DOOR_H + 0.225, 0.19);
  // The two leaves: an outline back, oak boards, raised panels in walnut frames, hinges and rings.
  box(g, w - 0.4, DOOR_H, 0.05, 'outline', 0, 0, 0.02, 0);
  const lw = (w - 0.44) / 2 - 0.02;
  for (const s of [-1, 1]) {
    const lx = s * (lw / 2 + 0.02);
    box(g, lw, DOOR_H - 0.02, 0.06, 'oak', lx, 0, 0.035, 0);
    for (const [y, h] of [[0.15, 0.62], [0.95, 0.66]] as const) {
      box(g, lw - 0.14, h, 0.02, 'walnut', lx, y, 0.075, 0);
      box(g, lw - 0.24, h - 0.1, 0.03, 'oak', lx, y + 0.05, 0.08, 0);
    }
    for (const y of [0.3, 1.38]) box(g, 0.32, 0.05, 0.03, 'dusk', s * (lw - 0.12), y, 0.085, 0);
    const ring = cyl(g, 0.045, 0.045, 0.02, 'gold', s * 0.08, 0.86, 0.1, 8);
    ring.rotation.x = Math.PI / 2;
  }
  // The mat: the spot you walk onto (as wide as every Inn door's).
  box(g, w - 0.3, 0.03, 0.7, 'plum', 0, 0, 0.5, 0);
  for (const s of [-1, 1]) box(g, w - 0.36, 0.008, 0.05, 'gold', 0, 0.03, 0.5 + s * 0.29, 0);
}

/** Where a suite door's lantern hangs (pure): on the wall beside the door, 0.32 past its edge; normal (nx, nz) points into the room. */
export function suiteLanternSpot(d: InnDoorSpot): { x: number; z: number; nx: number; nz: number } {
  if (d.side === 'west') return { x: d.spot.x / U, z: (d.spot.y + d.spot.h) / U + 0.32, nx: 1, nz: 0 };
  return { x: (d.spot.x + d.spot.w) / U + 0.32, z: d.spot.y / U, nx: 0, nz: 1 };
}

/**
 * TAVERN SLICE 5 (plan T3): a small lit lantern on an iron bracket beside every suite door, so the way to your rooms reads before its label.
 * Built into the door wall's own group with the windows' lit glass (merged with that wall: no new draw call; it lowers with the wall).
 * Every part stays within 0.3 of the wall face, above head height of the walk (y 1.55 up).
 */
export function suiteLanterns(room: Room, wallGroup: (outX: number, outZ: number) => THREE.Group, glass: THREE.Material): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  if (!shellOn()) return out;
  for (const d of innDoorSpots(room)) {
    if (!d.id.includes('suite')) continue;
    const at = suiteLanternSpot(d);
    const l = new THREE.Group();
    l.position.set(at.x + at.nx * WALL_FACE, 0, at.z + at.nz * WALL_FACE);
    l.rotation.y = Math.atan2(at.nx, at.nz);
    box(l, 0.12, 0.18, 0.03, 'dusk', 0, 1.82, 0.015, 0);
    box(l, 0.04, 0.04, 0.22, 'dusk', 0, 1.95, 0.12, 0);
    box(l, 0.02, 0.07, 0.02, 'dusk', 0, 1.88, 0.2, 0);
    cyl(l, 0.02, 0.085, 0.07, 'dusk', 0, 1.81, 0.2, 4).rotation.y = Math.PI / 4;
    box(l, 0.11, 0.15, 0.11, glass, 0, 1.64, 0.2, 0);
    for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) box(l, 0.02, 0.17, 0.02, 'dusk', sx * 0.06, 1.63, 0.2 + sz * 0.06, 0);
    box(l, 0.15, 0.03, 0.15, 'dusk', 0, 1.6, 0.2, 0);
    l.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = false;
    });
    wallGroup(-at.nx, -at.nz).add(l); // world.ts names a wall's group by its OUTWARD normal (the west wall = -1, 0)
    out.push({ x: at.x + at.nx * 0.6, z: at.z + at.nz * 0.6 });
  }
  return out;
}
