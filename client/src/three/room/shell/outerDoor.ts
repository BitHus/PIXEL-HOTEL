// BIG-TAV-3 TAVERN OUTER DOOR (artist 19 Dec, owner 18 Dec: "the tavern door you go out through is ugly"): the tavern's front door seen
// from inside, in the front wall's opening (the door zone: two cells wide on the room's bottom edge). One medieval oak door in the tavern's
// timber frame (docs/ART-TAVERN-STYLE.md): walnut jambs on stone plinths under the wall's head beam, a low walnut arch, two closed oak leaves
// of planks with iron strap hinges, nail heads and ring pulls, an iron lantern on a bracket over the door, and a stone stair outside. The square shows the same door on your tavern's facade (square/townHouses3d.ts tavernFront). Look only: the door zone, the
// mat and every tap stay where they were (game/tavernFrontDoor.ts).
import * as THREE from 'three';
import { box, cyl, mat } from '../../kit.ts';
import { archTop } from './shellKit.ts';
import { BEAM, BOARD, BOARD_LIT, IRON, IRON_LIT, PANEL, STONE, STONE_DARK, STONE_LIT } from './tones.ts';

/** Half the clear opening between the jambs (units); the door zone is two cells, the jambs stand just inside its edges. */
export const DOOR_HALF = 0.86;
/** Where the leaves' straight sides end and the low arch begins. */
export const DOOR_SPRING = 1.5;
/** The arch's rise over DOOR_SPRING (a flattened half circle). */
export const DOOR_RISE = 0.36;

/** A flattened arch (a half disc squashed to `rise`), facing local +z; its straight edge's middle at (x, y, z). */
function lowArch(p: THREE.Object3D, r: number, rise: number, d: number, c: Parameters<typeof archTop>[3], x: number, y: number, z: number): THREE.Mesh {
  const m = archTop(p, r, d, c, x, y, z, 12);
  m.scale.z = rise / r;
  return m;
}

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
  // Jambs: walnut posts on warm stone plinths, the full wall height (the wall's own pilasters stand at +-1.0: the posts sit just inside).
  for (const s of [-1, 1]) {
    box(g, 0.24, 2.3, 0.32, BEAM, s * (H + 0.12), 0, -0.08, 0.03);
    box(g, 0.34, 0.3, 0.38, STONE_LIT, s * (H + 0.12), 0, -0.07, 0.04);
  }
  // Over the door: the wall's head beam runs on across it, plaster under it, and the arch of the frame.
  // (Its faces stay off the neighbouring pieces' beam faces: no two coplanar faces.)
  box(g, 2.0, 0.21, 0.34, BEAM, 0, 2.12, -0.08, 0.03);
  // Behind the arch an oak overdoor board fills the frame up to the beam (a palette colour: it shares the wall's one batch; the wall's
  // style material here cost the tavern a draw call over its phone budget, tavernBudget.test.ts).
  box(g, H * 2, 2.12 - DOOR_SPRING, 0.14, PANEL, 0, DOOR_SPRING, -0.11, 0);
  // The arch: a walnut half disc set back in the opening (its rim frames the leaves' oak head in front of it).
  lowArch(g, H + 0.12, DOOR_RISE + 0.12, 0.2, STONE_DARK, 0, DOOR_SPRING, -0.12);
  box(g, 0.16, 0.22, 0.32, STONE_LIT, 0, DOOR_SPRING + DOOR_RISE - 0.04, -0.05, 0.03); // the keystone
  // The leaves: a walnut back (it shows in the plank seams), six oak planks (one worn tan), the arched head in oak.
  box(g, H * 2, DOOR_SPRING, 0.06, 'walnut', 0, 0, -0.06, 0);
  const pw = (H * 2) / 6;
  for (let i = 0; i < 6; i++) box(g, pw - 0.025, DOOR_SPRING - 0.02, 0.05, i % 2 ? BOARD : BOARD_LIT, -H + pw * (i + 0.5), 0.01, -0.03, 0.012);
  lowArch(g, H, DOOR_RISE, 0.05, BOARD, 0, DOOR_SPRING, -0.03);
  box(g, 0.035, DOOR_SPRING + DOOR_RISE - 0.04, 0.03, 'walnut', 0, 0.01, 0.0, 0); // the meeting seam of the two leaves
  // Iron: strap hinges across each leaf (a wider knuckle at the jamb), nail heads, ring pulls on round plates by the seam.
  for (const s of [-1, 1]) {
    for (const y of [0.3, 1.36]) {
      box(g, H - 0.1, 0.075, 0.03, IRON, s * (H / 2 + 0.02), y, 0.0, 0.01);
      box(g, 0.08, 0.16, 0.05, IRON, s * (H - 0.06), y - 0.04, 0.0, 0.015);
      for (const k of [0.3, 0.62]) box(g, 0.035, 0.035, 0.02, IRON_LIT, s * (H * k + 0.06), y + 0.02, 0.025, 0);
    }
    box(g, 0.1, 0.1, 0.02, 'dusk', s * 0.14, 0.7, 0.01, 0.01);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.017, 4, 10), mat('dusk'));
    ring.position.set(s * 0.14, 0.68, 0.035);
    g.add(ring);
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
