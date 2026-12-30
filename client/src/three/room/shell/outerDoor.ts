// BIG-TAV-3 TAVERN OUTER DOOR (artist 19 Dec, owner 18 Dec: "the tavern door you go out through is ugly"): the tavern's front door seen
// from inside, in the front wall's opening (the door zone: two cells wide on the room's bottom edge). One medieval oak door in the tavern's
// timber frame (docs/ART-TAVERN-STYLE.md): stone jambs and a low stone arch under the wall's head beam, two closed oak leaves
// of planks (30 Dec, doorKit.ts) with braces, iron strap hinges, ring pulls and a small barred window each, an iron lantern on a bracket over the door, and a stone stair outside. The square shows the same door on your tavern's facade (square/townHouses3d.ts tavernFront). Look only: the door zone, the
// mat and every tap stay where they were (game/tavernFrontDoor.ts).
import * as THREE from 'three';
import { box, cyl } from '../../kit.ts';
import { board, DOOR_OAK, doorArc, hoop, plankLeaf, plate, ringPull, stoneJambs, stoneRing, strap } from './doorKit.ts';
import { disc } from './shellKit.ts';
import { BEAM, IRON, PANEL, STONE, STONE_DARK, STONE_LIT, tone } from './tones.ts';

/** Half the clear opening between the jambs (units); the door zone is two cells, the jambs stand just inside its edges. */
export const DOOR_HALF = 0.86;
/** Where the leaves' straight sides end and the low arch begins. */
export const DOOR_SPRING = 1.5;
/** The arch's rise over DOOR_SPRING (a flattened half circle). */
export const DOOR_RISE = 0.36;

/** Behind the two small windows: dusk with a lantern in it. */
const TOWN_LIGHT = ((): THREE.MeshStandardMaterial => {
  const m = tone('#e6c58d');
  m.emissive = new THREE.Color('#e6c58d');
  m.emissiveIntensity = 0.42;
  return m;
})();

/**
 * The front door, built into the front wall's group (`front`, world units; it lowers with the wall). cx = the door's middle, z = the inner
 * face of the front wall (the room is at smaller z, outside at larger z). `glass` = the windows' lit glass (the lantern shares it: no new
 * material). The lantern stands out of the wall, so it goes into `lamps`, a group of its own: lowered with the wall it would lie squashed
 * on the sill as a dark lump, so world.ts hides it while the wall is down. (No lanterns outside: the outer face is never seen while the
 * wall stands, and the lowered wall hides them anyway; the square's facade has its own pair.)
 */
export function buildOuterDoor(front: THREE.Object3D, lamps: THREE.Object3D, cx: number, z: number, glass: THREE.Material): void {
  const at = (parent: THREE.Object3D): THREE.Group => {
    const o = new THREE.Group();
    o.position.set(cx, 0, z);
    // The door faces the room (-z): turn it so its local +z points into the room.
    o.rotation.y = Math.PI;
    parent.add(o);
    return o;
  };
  const g = at(front);
  const l = at(lamps);
  const H = DOOR_HALF;
  // Local frame now: +z = into the room, the wall's inner face at z 0, the wall's body at z -0.2..0.
  // The wall's head beam runs on across the door. (Its faces stay off the neighbouring pieces' beam faces: no two coplanar faces.) Under it the oak
  // overdoor board (a palette colour: it shares the wall's one batch; the wall's style material here cost a draw call, tavernBudget.test.ts).
  box(g, 2.0, 0.21, 0.34, BEAM, 0, 2.12, -0.08, 0.03);
  box(g, 2.3, 2.14 - DOOR_SPRING, 0.14, PANEL, 0, DOOR_SPRING, -0.13, 0);
  // 30 DEC: the frame is stone like every door of the house: big jambs and a low ring of wedges (it was a thin grey line on a board).
  const arc = doorArc(H, DOOR_SPRING, DOOR_RISE);
  stoneJambs(g, H, DOOR_SPRING, { t: 0.25, d: 0.2, z: -0.09, foot: 0.045 });
  stoneRing(g, arc, { n: 9, t: 0.21, d: 0.2, z: -0.09 });
  // The leaves: six oak boards up to the arch, on each leaf a brace from the hinge foot to the middle (it carries the leaf) between two straps.
  plankLeaf(g, arc, H + 0.02, { n: 6, z: -0.05, two: true });
  for (const s of [-1, 1]) {
    const brace: [number, number][] = [[0.75, 0.32], [0.79, 0.46], [0.2, 1.22], [0.12, 1.22], [0.12, 1.12]];
    plate(g, s > 0 ? brace : brace.map(([x, y]) => [-x, y] as [number, number]).reverse(), 0.03, DOOR_OAK[1], -0.005, 0.01);
    for (const y of [0.3, 1.26]) strap(g, s * H, y, s > 0 ? -1 : 1, H - 0.1, { z: 0.0, h: 0.12 });
    ringPull(g, s * 0.13, 0.86, 0.0, IRON, 0.08);
    // A small barred window in each leaf: the lights of the town.
    disc(g, 0.13, 0.02, TOWN_LIGHT, s * 0.42, 1.52, 0.005, 10);
    hoop(g, 0.135, 0.024, IRON, s * 0.42, 1.52, 0.012, 12);
    board(g, 0.024, 0.25, 0.018, IRON, s * 0.42, 1.395, 0.012, 0.005);
    board(g, 0.25, 0.024, 0.018, IRON, s * 0.42, 1.508, 0.01, 0.005);
  }
  // The lantern over the door: a wall plate on the head beam, an arm out into the room, an iron cage round the lit glass, a little roof.
  box(l, 0.14, 0.16, 0.03, 'dusk', 0, 2.08, 0.1, 0);
  box(l, 0.04, 0.04, 0.3, 'dusk', 0, 2.16, 0.24, 0);
  box(l, 0.025, 0.07, 0.025, 'dusk', 0, 2.09, 0.34, 0);
  cyl(l, 0.02, 0.1, 0.07, 'dusk', 0, 2.02, 0.34, 4).rotation.y = Math.PI / 4;
  box(l, 0.12, 0.16, 0.12, glass, 0, 1.86, 0.34, 0);
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) box(l, 0.025, 0.18, 0.025, 'dusk', sx * 0.065, 1.85, 0.34 + sz * 0.065, 0);
  box(l, 0.16, 0.03, 0.16, 'dusk', 0, 1.83, 0.34, 0);
}

/**
 * The stone stair outside the door, down from the floor (y 0) to the island's grass (about -0.65): a threshold sill in the opening and two
 * treads. Built into the room's static group (it never lowers: it is floor). cx, z as buildOuterDoor.
 */
export function buildOuterStep(stat: THREE.Object3D, cx: number, z: number): void {
  box(stat, DOOR_HALF * 2, 0.04, 0.2, STONE_LIT, cx, -0.02, z + 0.1, 0.01); // the oak threshold in the wall
  box(stat, 1.9, 0.63, 0.52, STONE, cx, -0.65, z + 0.26, 0.03);
  box(stat, 2.04, 0.32, 0.34, STONE_LIT, cx, -0.65, z + 0.68, 0.03);
  // A walnut edge line on each tread's nose (worn stone with a darker joint).
  box(stat, 1.9, 0.04, 0.04, STONE_DARK, cx, -0.06, z + 0.51, 0);
  box(stat, 2.04, 0.04, 0.04, STONE_DARK, cx, -0.37, z + 0.84, 0);
}

/** Two low lanterns on posts at the foot of the tavern's steps (29 Dec: they and the runner show the way to town; a board 'Town' stood here). Low: the
 * room stays in sight from outside. They stand on the yard's ground, in the room's static batch with the windows' lit glass. */
export function buildStepLanterns(stat: THREE.Object3D, cx: number, z: number, glass: THREE.Material): void {
  for (const s of [-1, 1]) {
    const at = (w: number, h: number, c: Parameters<typeof box>[4], y: number, r = 0): void => void box(stat, w, h, w, c, cx + s * 1.38, y, z + 1.05, r);
    at(0.36, 0.14, STONE_LIT, -0.67, 0.03);
    at(0.17, 0.86, BEAM, -0.54, 0.02);
    at(0.28, 0.07, BEAM, 0.32, 0.02);
    at(0.22, 0.04, IRON, 0.39);
    at(0.17, 0.26, glass, 0.43);
    for (const [dx, dz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) box(stat, 0.035, 0.27, 0.035, IRON, cx + s * 1.38 + dx * 0.095, 0.42, z + 1.05 + dz * 0.095, 0);
    cyl(stat, 0.04, 0.2, 0.14, IRON, cx + s * 1.38, 0.69, z + 1.05, 4).rotation.y = Math.PI / 4;
    at(0.05, 0.06, IRON, 0.82);
  }
}
