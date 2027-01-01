// The Inn doors of a room in 3D (suite - tavern - garden, the cellar door): a plank door in an oak frame on the back wall, over the
// doorway the shared data names (innDoorSpots). Only a picture and a tap target; walking onto the spot is how a door is used (game/places3d.ts).
// DOORS 30 DEC (owner: "not all equally beautiful yet"): one kit (shell/doorKit.ts) for all of them, and each its own shape and things, so you know a
// door before you read anything: your room = blue-green paint, a round lit window and a key; cellar = a cask end with a tap; up from the cellar =
// a ring of red brick; your land = an ivy arch with a picket gate and flower pots; the town = the big double door (shell/outerDoor.ts).
import * as THREE from 'three';
import { innDoorSpots, isPublicRoomId, type InnDoorSpot, type Point, type Room } from '@pixel-hotel/shared';
import { box, cyl, mat, U } from '../kit.ts';
import { archTop, disc, lump } from './shell/shellKit.ts';
import { board, DOOR_BRICK, DOOR_OAK, DOOR_PAINT, DOOR_STONE, doorArc, hoop, hungKey, plankLeaf, plate, ringPull, stoneJambs, stoneRing, strap, stud } from './shell/doorKit.ts';
import { shellOn } from './shell/shellFlags.ts';
import { WALL_FACE } from './itemPose.ts';
import { mergeStatic } from './mergeStatic.ts';
import { buildDoorMats } from './doorMats3d.ts';
import { BEAM, BOARD, BOARD_LIT, IRON, STONE, STONE_LIT, GRAIN, tone } from './shell/tones.ts';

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

/** The top of the big cellar stair in the room's space: foot, landing edge, back wall (shared room.ts stairHides has the same slope). */
function stairTreads(): THREE.BufferGeometry {
  const [foot, edge, back] = [[0.05, 6.9], [2.16, 1.6], [2.16, 0]] as const;
  const quad = (a: readonly [number, number], b: readonly [number, number]): number[] => {
    const [p, q, r, s] = [[0, ...a], [2.7, ...a], [2.7, ...b], [0, ...b]];
    return [p, q, r, p, r, s].flat() as number[];
  };
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...quad(foot, edge), ...quad(edge, back)], 3));
}

/**
 * The floor at the big cellar stair that means "up": only the lit arrows before its foot. The rest of the door's spot is floor you walk on (1 Jan: a tap
 * beside the foot sent you upstairs). Every other door: its whole spot.
 */
export function doorFloorCounts(room: Pick<Room, 'kind' | 'planV'>, d: InnDoorSpot, p: Point): boolean {
  if (room.kind !== 'cellar' || room.planV !== 4) return true;
  return p.y >= d.spot.y && Math.hypot((p.x - d.spot.x - d.spot.w / 2) / (1.15 * U), (p.y - d.spot.y) / (0.95 * U)) <= 1;
}

export function buildDoors(room: Room): THREE.Group {
  const group = new THREE.Group();
  // L5: a door is static, so its dozen parts merge (picking walks up to userData.doorId); the tavern and shared rooms merge lite.
  const lite = { lite: isPublicRoomId(room.id) || room.kind === 'shop' || room.kind === 'hotel', house: room.kind === 'shop', ...(room.kind === 'shop' ? { paint: 'shell' as const } : {}) }; // HOTEL 10 DEC: own room too
  // R21-LAYOUT-1a, 30 DEC: flat in its wall a tavern door throws no shadow worth its triangles a second time (tavernBudget.test.ts).
  const done = (g: THREE.Group): void => {
    if (room.kind === 'shop') g.traverse((o) => void (o.castShadow = false));
    mergeStatic(g, lite);
  };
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
    if (shellOn() && room.kind === 'cellar' && room.planV === 4) {
      // The big stair is drawn by the vault itself (shell/bigVault.ts): here only where a tap means "up".
      // Only its treads and the landing, one sheet over them: a solid also caught taps on the bare stone flank, seen from your casks (1 Jan).
      const hit = new THREE.Mesh(stairTreads().translate(-g.position.x, 0, -g.position.z), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      hit.material.visible = false;
      g.userData.onFloor = true; // never hidden with a wall
      g.add(hit);
      group.add(g);
      continue;
    }
    // CELLAR 13 DEC (plan A5): the cellar stair door (both sides) is a low stone arch with an iron-banded door and a hanging key.
    if (shellOn() && d.id.includes('cellar')) {
      if (d.stairs) {
        g.userData.stairs = true; // pickDoorId: its foot slab is floor
        stairsArch(g, w);
      } else if (d.tight) cellarWallDoor(g, w, lanternSides(room, d.spot));
      else cellarDoor(g, w);
      done(g);
      group.add(g);
      continue;
    }
    // TAVERN SLICE 5 (plan A5, T3): the suite door (both sides) is a carved oak double door under a crescent-moon crest; its lantern hangs
    // on the wall beside it (world.ts suiteLanterns: the wall's lit-glass batch, no new draw call).
    if (shellOn() && d.id.includes('suite')) {
      // FIRST HOUR 23 DEC (blind playtest: the biggest door was taken for the way to town): from the tavern it looks like the door of a home, with a
      // round rug, and its lantern beside it (29 Dec: the board 'Your room' that hung over it is gone).
      suiteDoor(g, w, d.id === 'tavern_to_suite');
      done(g);
      group.add(g);
      continue;
    }
    // DOORS D4 (PLAN-DOORS-14DEC 3, nr 3): the way out to your land is a GARDEN ARCH, not a plank door.
    if (shellOn() && d.id === 'tavern_to_garden') {
      gardenArch(g, w);
      done(g);
      group.add(g);
      continue;
    }
    if (shellOn()) {
      plainDoor(g, w);
      done(g);
      group.add(g);
      continue;
    }
    // Without the shell (?shell=0): the old plank door. Frame posts and lintel stand a little out of the wall; the door itself is flush with it.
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
    done(g);
    group.add(g);
  }
  // DOORS D1: the light mats of every doorway (one mesh, one draw call; not a pick target).
  const mats = buildDoorMats(room);
  if (mats) group.add(mats);
  return group;
}

/** A door with nothing of its own behind it to show (the old garden's way back in): one round-topped oak leaf in the house's stone ring. */
function plainDoor(g: THREE.Group, w: number): void {
  const [a, H] = [w / 2 - 0.32, 1.14];
  const arc = doorArc(a, H);
  stoneJambs(g, a, H, { t: 0.24, d: 0.2 });
  stoneRing(g, arc, { n: 11, t: 0.26, d: 0.2 });
  plankLeaf(g, arc, a + 0.02, { n: 5 });
  for (const y of [0.34, 1.1]) strap(g, -a, y, 1, 2 * a - 0.18, { studs: 4 });
  ringPull(g, a - 0.17, 0.82, 0.08);
  board(g, 2 * a + 0.34, 0.05, 0.36, STONE_LIT, 0, 0, 0.02);
}

/**
 * DOORS D4 (PLAN-DOORS-14DEC nr 3): the GARDEN ARCH, the way to your land: no door but an arch of bent oak on two posts, wound with ivy, a
 * picket gate, a flower pot at each foot and the garden behind it. 30 DEC: the leaves are clumps and not loose squares, the garden lies in
 * layers under a soft evening sky, and the empty board that hung in the middle of the view is gone. Same size and spot as every Inn door (the
 * tap target is the group); nothing reaches past the spot into the room.
 */
function gardenArch(g: THREE.Group, w: number): void {
  const [a, H] = [w / 2 - 0.22, 1.24];
  const arc = doorArc(a, H);
  // The view: the sky (its own faint light, in the vertices: no draw call), far hills, a path between hedges.
  const back = archTop(g, a + 0.02, 0.012, SKY, 0, H, 0.004, 16);
  back.castShadow = false;
  box(g, 2 * a, H, 0.012, SKY, 0, 0, 0.004, 0).castShadow = false;
  for (const [x, y, r, sx, c] of [[-0.42, 0.62, 0.46, 1.15, FAR], [0.4, 0.56, 0.44, 1.2, FAR]] as const) disc(g, r, 0.012, c, x, y, 0.014, 14).scale.x = sx;
  box(g, 2 * a, 0.72, 0.012, GRASS, 0, 0, 0.022, 0);
  plate(g, [[-0.34, 0], [0.34, 0], [0.1, 0.72], [-0.02, 0.72]], 0.01, PATH, 0.03, 0.002);
  // A round fruit tree on the left, hedges that close the sides.
  board(g, 0.09, 0.5, 0.02, BEAM, -0.45, 0.6, 0.03, 0.006);
  for (const [x, y, r, k] of [[-0.45, 1.24, 0.27, 0], [-0.6, 1.1, 0.17, 1], [-0.29, 1.09, 0.17, 1], [-0.38, 1.36, 0.15, 2]] as const) leafClump(g, x, y, 0.05, r, k);
  for (const [x, y] of [[-0.52, 1.18], [-0.34, 1.26], [-0.44, 1.38], [-0.28, 1.1]] as const) stud(g, x, y, 0.09, 'crimson', 0.035);
  for (const [x, y, r, k] of [[-0.62, 0.62, 0.22, 0], [-0.4, 0.5, 0.18, 1], [0.62, 0.66, 0.24, 0], [0.4, 0.52, 0.19, 1], [0.66, 0.92, 0.15, 2]] as const) leafClump(g, x, y, 0.06, r, k);
  // The posts on stone feet and the bent oak over them.
  for (const s of [-1, 1]) {
    board(g, 0.17, H, 0.17, BEAM, s * (a + 0.085), 0, 0, 0.03);
    board(g, 0.27, 0.2, 0.22, DOOR_STONE[s > 0 ? 0 : 2], s * (a + 0.085), 0, 0, 0.03);
  }
  stoneRing(g, arc, { n: 7, t: 0.16, d: 0.15, z: 0, stones: [BEAM, BEAM, RAIL_OAK] });
  // Ivy: single folded leaves, up both posts and over the arch, thick at the shoulders; blossoms between them.
  const ivy = (x: number, y: number, k: number, size: number): void => {
    const leaf = new THREE.Mesh(LEAFLET, LEAF[(k * 5) % 3]);
    leaf.scale.setScalar(size);
    leaf.position.set(x, y, 0.165 + (k % 4) * 0.012);
    leaf.rotation.set(-0.25 + (k % 3) * 0.2, 0.25 - (k % 5) * 0.12, k * 2.4);
    leaf.receiveShadow = true;
    g.add(leaf);
  };
  for (let k = 0; k < 74; k++) {
    const t = (k / 73 - 0.5) * Math.PI;
    const r = arc.r + 0.08 + ((k * 7) % 5 - 2) * 0.042;
    ivy(Math.sin(t) * r, arc.cy + Math.cos(t) * r, k, 0.07 + ((k * 3) % 4) * 0.009);
  }
  for (const s of [-1, 1]) for (let k = 0; k < 22; k++) ivy(s * (a + 0.085) + ((k * 7) % 5 - 2) * 0.034, H - 0.02 - k * (s < 0 ? 0.043 : 0.034), k + 2, 0.078 - k * 0.0012);
  for (const [x, y, c] of [[-(a + 0.02), 1.36, 'crimson'], [-0.5, H + 0.68, 'cream'], [-0.13, H + 0.88, 'crimson'], [0.36, H + 0.8, 'cream'], [a, 1.46, 'crimson'], [a + 0.1, 0.98, 'cream'], [-(a + 0.14), 0.82, 'cream']] as const) blossom(g, x, y, 0.23, c);
  // The picket gate: two leaves with pointed pales and a brace, an iron latch.
  const gw = a - 0.03;
  for (const s of [-1, 1]) {
    for (const y of [0.13, 0.44]) board(g, gw, 0.075, 0.035, RAIL_OAK, s * (gw / 2 + 0.015), y, 0.085, 0.01);
    for (let i = 0; i < 4; i++) {
      const x = s * (0.085 + (i * (gw - 0.14)) / 3);
      const top = 0.6 + i * 0.045;
      plate(g, [[x - 0.05, 0.04], [x + 0.05, 0.04], [x + 0.05, top], [x, top + 0.07], [x - 0.05, top]], 0.035, PALE[i % 2]!, 0.115, 0.01);
    }
  }
  board(g, 0.15, 0.045, 0.025, IRON, 0, 0.46, 0.15, 0.006);
  // A worn stone step (the light mat lies in front of it) and a pot of flowers at each foot.
  board(g, 2 * a, 0.04, 0.3, STONE_LIT, 0, 0, 0.02);
  for (const s of [-1, 1]) flowerPot(g, s * (a + 0.07), 0.29, s < 0 ? 'crimson' : 'cream');
  landSign(g, w);
}

/** The garden's own colours: an evening sky with a little light of its own, and the greens of the yard outside. */
const SKY = ((): THREE.MeshStandardMaterial => {
  const m = tone('#8fa9b8');
  m.emissive = new THREE.Color('#8fa9b8');
  m.emissiveIntensity = 0.32;
  return m;
})();
const FAR = tone('#7f9d8f');
const GRASS = tone('#6f9455');
const PATH = tone('#b7a184');
const LEAF = [tone('#4f7f45'), tone('#6b9a4c'), tone('#87b05a')];
const RAIL_OAK = tone('#8f7050');
const PALE = [tone('#b59c7c'), tone('#a68c6d')];
const CLAY = tone('#a8694c');

/** A clump of leaves in the garden behind: a soft cushion. */
function leafClump(g: THREE.Object3D, x: number, y: number, z: number, r: number, k: number): void {
  const m = new THREE.Mesh(LEAF_GEO, LEAF[k % 3]);
  m.scale.set(r, r * 0.92, Math.min(r * 0.7, 0.085));
  m.rotation.z = x * 7 + y * 3;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  g.add(m);
}
/** Half a ball, its round side to the room. */
const LEAF_GEO = new THREE.SphereGeometry(1, 7, 2, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
/** One ivy leaf, its tip along +y, folded along the middle so its halves catch the light apart. */
const LEAFLET = new THREE.BufferGeometry().setFromPoints([[-0.75, -0.05, -0.28], [0, -0.7, 0], [0, 1, 0], [0, -0.7, 0], [0.75, -0.05, -0.28], [0, 1, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
LEAFLET.computeVertexNormals();

/** Five petals would be lost at this size: a pale or red head with a gold heart. */
function blossom(g: THREE.Object3D, x: number, y: number, z: number, c: 'crimson' | 'cream'): void {
  stud(g, x, y, z, c, 0.045);
  stud(g, x, y, z + 0.018, 'gold', 0.018);
}

function flowerPot(g: THREE.Object3D, x: number, z: number, c: 'crimson' | 'cream'): void {
  cyl(g, 0.095, 0.07, 0.15, CLAY, x, 0, z, 9);
  cyl(g, 0.108, 0.108, 0.035, CLAY, x, 0.135, z, 9);
  for (const [dx, dy, dz, k] of [[-0.05, 0.22, 0, 0], [0.055, 0.21, 0.01, 1], [0, 0.27, -0.02, 2]] as const) {
    const m = new THREE.Mesh(LEAF_GEO, LEAF[k]);
    m.scale.setScalar(0.078);
    m.rotation.x = -0.9;
    m.position.set(x + dx, dy, z + dz);
    m.castShadow = true;
    g.add(m);
  }
  for (const [dx, dy, dz] of [[-0.06, 0.28, 0.045], [0.05, 0.27, 0.05], [0.0, 0.34, 0.02]] as const) lump(g, 0.034, 0.034, 0.034, c, x + dx, dy, z + dz);
}

/**
 * PHONE VIEW 20 DEC: the glow of the garden arch's two lanterns (a soft evening glow; 24 Dec: butter at 0.7 read as a pale yellow spot).
 */
export const LAND_LANTERN_GLOW = 0.4;

/**
 * PHONE VIEW 20 DEC (tester 20 Dec #9: the land door was a faint frame at the kitchen's far edge): a LIT LANTERN on each post of the garden
 * arch, so the way out glows in the dark kitchen corner. Inside the door's width and within 0.35 of the wall face. (30 Dec: the empty board
 * between them is gone, owner: no boards.)
 */
export function landSign(g: THREE.Group, w: number): void {
  const lit = mat('tan', LAND_LANTERN_GLOW);
  // An iron bracket out of the post, a peaked cap, glass between two bars, a base.
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.15);
    box(g, 0.04, 0.04, 0.16, IRON, x, 1.36, 0.2, 0);
    cyl(g, 0.025, 0.1, 0.08, IRON, x, 1.25, 0.2, 4).rotation.y = Math.PI / 4;
    box(g, 0.12, 0.17, 0.12, lit, x, 1.08, 0.2, 0);
    for (const k of [-1, 1]) box(g, 0.02, 0.18, 0.02, IRON, x + k * 0.058, 1.075, 0.258, 0);
    box(g, 0.15, 0.03, 0.15, IRON, x, 1.05, 0.2, 0);
  }
}

/**
 * KITCHEN APART step 2: a west-wall door is set INTO the side wall's timber frame: a walnut post on a stone plinth each side of the opening
 * (the bar room's frame posts, plan A1) and, over a plank door, a head beam with two knee braces. The cellar's stone arch keeps its own top.
 */
function sideFrame(g: THREE.Group, w: number, cellar: boolean, ownHead = false): void {
  for (const s of [-1, 1]) {
    box(g, 0.2, 2.3, 0.12, BEAM, s * (w / 2 + 0.1), 0, 0.02, 0);
    box(g, 0.3, 0.26, 0.17, STONE_LIT, s * (w / 2 + 0.1), 0, 0.03, 0);
  }
  // TAVERN SLICE 5: the suite door's pediment and crest are its head (a beam there would cut through them).
  if (cellar || ownHead) return;
  box(g, w + 0.44, 0.16, 0.13, BEAM, 0, DOOR_H + 0.3, 0.03, 0);
  for (const s of [-1, 1]) {
    const brace = box(g, 0.42, 0.08, 0.06, BEAM, 0, 0, 0.05, 0);
    brace.position.set(s * (w / 2 - 0.02), DOOR_H + 0.22, 0.05);
    brace.rotation.z = s * 0.7;
  }
}

/** CELLAR 13 DEC: the cellar stair door: stone jambs under a round ring of red brick, planks up to the crown under two long straps, a ring pull,
 * a barred slit with light, a key on a nail beside it, a worn stone step in front. Same size and spot as every Inn door (the tap target is the group). */
function cellarDoor(g: THREE.Group, w: number): void {
  const [a, H] = [w / 2 - 0.3, 1.16];
  const arc = doorArc(a, H);
  stoneJambs(g, a, H, { t: 0.24, d: 0.2 });
  // The ring of red brick: the one red arch down here is the way out (innDoorHint says so). Two rows, so it reads as brick and not as stone.
  stoneRing(g, arc, { n: 13, t: 0.15, d: 0.2, stones: DOOR_BRICK });
  stoneRing(g, { ...arc, r: arc.r + 0.155 }, { n: 17, t: 0.12, d: 0.15, stones: [DOOR_BRICK[2], DOOR_BRICK[0], DOOR_BRICK[2]] });
  plankLeaf(g, arc, a + 0.02, { n: 5 });
  for (const y of [0.32, 1.12]) strap(g, -a, y, 1, 2 * a - 0.14, { studs: 4 });
  ringPull(g, a - 0.17, 0.86, 0.08);
  // A barred slit at eye height: the light of the house up there falls through it.
  board(g, 0.36, 0.25, 0.02, IRON, 0, 1.34, 0.08, 0.008);
  board(g, 0.28, 0.17, 0.02, SLIT, 0, 1.38, 0.088, 0.004);
  for (const x of [-0.07, 0.07]) board(g, 0.026, 0.19, 0.02, IRON, x, 1.37, 0.1, 0.006);
  hungKey(g, w / 2 + 0.13, 1.16, 0.02);
  // A worn stone step: the spot you walk onto.
  box(g, w - 0.3, 0.04, 0.6, STONE, 0, 0, 0.45, 0.02);
}
/** Candlelight behind the slit: a plain pale colour, no lamp (the cellar has no draw call to spare). */
const SLIT = tone('#e8d3a6');

/**
 * TAVERN 22 DEC (owner: "the cellar door on the wall left of the bar"): the cellar door of the planV 3 tavern. A round-topped oak door, lighter
 * than the panelling so it stands out, in a ring of wedge stones; in its round top the head of a cask with a tap (the picture of what is
 * behind it), under it planks on two long strap hinges and a ring; an iron lantern on each side, two worn steps at its foot. Nothing leaves
 * the wall by over 0.35 and the door's width is the doorway's. The lit glass is cellarLanterns (the wall's own batch: no draw call).
 */
export function cellarWallDoor(g: THREE.Group, w: number, sides: readonly number[] = [-1, 1]): void {
  const [a, H] = [w / 2 - 0.3, 1.2];
  const arc = doorArc(a, H);
  stoneJambs(g, a, H, { t: 0.25, d: 0.21 });
  stoneRing(g, arc, { n: 11, t: 0.27, d: 0.21 });
  plankLeaf(g, arc, a + 0.02, { n: 5 });
  // The cask end in the round top: staves in two iron hoops, a cross board, a brass tap that sticks out.
  const [cy, r] = [H + 0.02, a - 0.12];
  disc(g, r, 0.05, 'walnut', 0, cy, 0.09, 20);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const x = -r + 0.04 + ((2 * r - 0.08) / n) * (i + 0.5);
    const half = (2 * r - 0.08) / n / 2 - 0.006;
    const y = (q: number): number => Math.sqrt(Math.max(0, r * r - q * q)); // both ends follow the hoop
    const [l, e] = [x - half, x + half];
    plate(g, [[l, cy - y(l)], [x, cy - y(x)], [e, cy - y(e)], [e, cy + y(e)], [x, cy + y(x)], [l, cy + y(l)]], 0.03, CASK[i % 3]!, 0.105, 0.008);
  }
  hoop(g, r, 0.036, IRON, 0, cy, 0.115, 22);
  board(g, 2 * r - 0.16, 0.13, 0.03, CASK[2], 0, cy - 0.25, 0.128, 0.012);
  const brass = 'gold';
  const spout = cyl(g, 0.042, 0.05, 0.17, brass, 0, 0, 0, 8);
  spout.rotation.x = Math.PI / 2;
  spout.position.set(0, cy - 0.185, 0.225);
  cyl(g, 0.034, 0.028, 0.12, brass, 0, cy - 0.29, 0.29, 8);
  cyl(g, 0.022, 0.03, 0.09, brass, 0, cy - 0.15, 0.25, 7);
  const grip = cyl(g, 0.022, 0.022, 0.17, brass, 0, 0, 0, 7);
  grip.rotation.z = Math.PI / 2;
  grip.position.set(0, cy - 0.05, 0.25);
  for (const y of [0.2, 0.52]) strap(g, -a, y, 1, 2 * a - 0.14, { studs: 4 });
  ringPull(g, a - 0.13, 0.8, 0.08, 'gold', 0.065);
  // The lanterns' iron: a plate, an arm, a cap and a base (their glass: cellarLanterns).
  for (const s of sides) {
    const x = s * CELLAR_LANTERN.x;
    box(g, 0.12, 0.2, 0.03, IRON, x, 1.62, 0.02, 0);
    box(g, 0.04, 0.04, CELLAR_LANTERN.out + 0.02, IRON, x, 1.74, CELLAR_LANTERN.out / 2, 0);
    box(g, 0.2, 0.05, 0.2, IRON, x, CELLAR_LANTERN.y + 0.23, CELLAR_LANTERN.out, 0);
    box(g, 0.19, 0.04, 0.19, IRON, x, CELLAR_LANTERN.y - 0.04, CELLAR_LANTERN.out, 0);
  }
  board(g, 2 * a + 0.3, 0.06, 0.44, STONE, 0, 0, 0);
  board(g, 2 * a + 0.06, 0.03, 0.7, STONE_LIT, 0, 0, 0.03, 0.01);
}
/** The staves of the cask end: a shade lighter than the door they sit in. */
const CASK = [tone('#a98259', GRAIN), tone('#b99269', GRAIN), tone('#94704b', GRAIN)] as const;

/** TAVERN 22 DEC: the lanterns beside the planV 3 cellar door: from the doorway's middle, up, out of the wall face (units). */
export const CELLAR_LANTERN = { x: 1.0, y: 1.42, out: 0.22 };

/** The sides of the cellar door with a lantern: in the big tavern (planV 4) the door stands in the corner, its right one would hang in the east wall. */
export const lanternSides = (room: Pick<Room, 'w'>, spot: InnDoorSpot['spot']): readonly number[] => ((spot.x + spot.w / 2) / U + CELLAR_LANTERN.x < room.w / U - 0.2 ? [-1, 1] : [-1]);

/** Their lit glass, in the back wall's own glass batch. */
export function cellarLanterns(wall: THREE.Object3D, room: Pick<Room, 'w'>, spot: InnDoorSpot['spot'], glass: THREE.Material): void {
  for (const s of lanternSides(room, spot)) box(wall, 0.15, 0.23, 0.15, glass, (spot.x + spot.w / 2) / U + s * CELLAR_LANTERN.x, CELLAR_LANTERN.y, spot.y / U + WALL_FACE + CELLAR_LANTERN.out, 0).castShadow = false;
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
    box(g, 0.24, 0.62, 0.62, STONE, s * 0.92, G, -0.56, 0);
    box(g, 0.24, 0.34, 0.55, STONE_LIT, s * 0.92, G, -1.1, 0);
  }
  box(g, 2.08, 0.16, 0.2, STONE_LIT, 0, G, -1.46, 0);
  const slope = new THREE.Group();
  slope.position.set(0, G + 0.36, -0.82);
  slope.rotation.x = -0.42;
  g.add(slope);
  box(slope, 1.62, 0.05, 1.28, 'outline', 0, -0.05, 0, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) box(slope, 0.24, 0.05, 1.24, i % 2 ? BOARD : BOARD_LIT, s * (0.15 + i * 0.26), 0, 0, 0);
    for (const dz of [-0.38, 0.38]) box(slope, 0.68, 0.03, 0.09, IRON, s * 0.42, 0.05, dz, 0);
    box(slope, 0.05, 0.05, 0.16, 'gold', s * 0.1, 0.05, 0, 0);
  }
  cyl(g, 0.27, 0.24, 0.66, 'oak', 1.5, G, -0.72, 9);
  for (const y of [0.12, 0.48]) cyl(g, 0.29, 0.29, 0.06, IRON, 1.5, G + y, -0.72, 9);
}

/**
 * R21-LAYOUT-1a: the cellar STAIRS behind the bar (planV 2): the same low stone arch, but open. K1 22 DEC: the opening is really open up to
 * the crown (a full stone disc hid it, so it read as a black gap): stone treads run away into it, each one narrower and darker, side walls
 * close in, and a cool green light hangs at the bottom of the stairs. The hatch leans open on the left, a big lit lantern hangs on the right.
 * The bar hides everything under about 0.9 from the front, so the picture sits high. One merged group; nothing leaves the wall by over 0.3.
 */
export function stairsArch(g: THREE.Group, w: number): void {
  const H = DOOR_H - 0.45;
  const R = w / 2 - 0.24;
  stoneJambs(g, R, H, { t: 0.24, d: 0.19 });
  stoneRing(g, doorArc(R, H), { n: 11, t: 0.21, d: 0.19 });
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

/** The braided rug before your own door, from its rim to its middle. */
const RUG = [tone('#34486a'), tone('#c0ad8a'), tone('#8a2f35'), tone('#c0ad8a'), tone('#5d7a5a')];
/** The warm pane in the home door. */
const PANE = ((): THREE.MeshStandardMaterial => {
  const m = tone('#e6c58d');
  m.emissive = new THREE.Color('#e6c58d');
  m.emissiveIntensity = 0.42;
  return m;
})();

/**
 * The suite door, the way to your rooms: the door of a HOME. 30 DEC: one wide round-topped leaf in old blue-green paint (the window shutters' own),
 * a round window with a light behind it, long straps, a brass knob and knocker, the key on a nail beside it; the only painted door of the house.
 * From your room it is the same door. Same size and spot as every Inn door (the tap target is the group); nothing reaches past the door spot
 * into the room but the mat.
 */
function suiteDoor(g: THREE.Group, w: number, home: boolean): void {
  const [a, H] = [w / 2 - 0.3, 1.2];
  const arc = doorArc(a, H);
  stoneJambs(g, a, H, { t: 0.25, d: 0.21 });
  stoneRing(g, arc, { n: 11, t: 0.27, d: 0.21 });
  plankLeaf(g, arc, a + 0.02, { n: 5, wood: DOOR_PAINT });
  // The round window: a brass-bound pane with a cross.
  const cy = 1.36;
  disc(g, 0.235, 0.03, PANE, 0, cy, 0.085, 18);
  board(g, 0.034, 0.46, 0.02, BEAM, 0, cy - 0.23, 0.098, 0.006);
  board(g, 0.46, 0.034, 0.02, BEAM, 0, cy - 0.017, 0.096, 0.006);
  hoop(g, 0.245, 0.036, RAIL_OAK, 0, cy, 0.1, 20);
  for (const y of [0.3, 0.94]) strap(g, -a, y, 1, 2 * a - 0.34, { studs: 3 });
  // The knob and the knocker.
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 9, 6), mat('gold'));
  knob.position.set(a - 0.15, 0.78, 0.135);
  g.add(knob);
  stud(g, a - 0.15, 0.78, 0.082, 'gold', 0.07);
  board(g, 0.24, 0.05, 0.02, IRON, a - 0.17, 0.92, 0.081, 0.006);
  hungKey(g, home ? w / 2 + 0.1 : -(w / 2 + 0.17), 1.52, home ? 0.08 : 0.02); // the side without the lantern
  board(g, 2 * a + 0.3, 0.05, 0.38, STONE_LIT, 0, 0, 0);
  // The mat: the spot you walk onto (as wide as every Inn door's). At home: a half-round braided rug.
  if (home) {
    RUG.forEach((c, i) => {
      const r = 0.96 - i * 0.17;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.016 + i * 0.004, 20, 1, false, -Math.PI / 2, Math.PI), c);
      ring.position.set(0, 0.008 + i * 0.002, 0.18);
      ring.receiveShadow = true;
      g.add(ring);
    });
    return;
  }
  box(g, w - 0.3, 0.03, 0.6, 'navy', 0, 0, 0.55, 0);
  for (const s of [-1, 1]) box(g, w - 0.36, 0.008, 0.05, 'gold', 0, 0.03, 0.55 + s * 0.24, 0);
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
    box(l, 0.12, 0.18, 0.03, IRON, 0, 1.82, 0.015, 0);
    box(l, 0.04, 0.04, 0.22, IRON, 0, 1.95, 0.12, 0);
    box(l, 0.02, 0.07, 0.02, IRON, 0, 1.88, 0.2, 0);
    cyl(l, 0.02, 0.085, 0.07, IRON, 0, 1.81, 0.2, 4).rotation.y = Math.PI / 4;
    box(l, 0.11, 0.15, 0.11, glass, 0, 1.64, 0.2, 0);
    for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) box(l, 0.02, 0.17, 0.02, IRON, sx * 0.06, 1.63, 0.2 + sz * 0.06, 0);
    box(l, 0.15, 0.03, 0.15, IRON, 0, 1.6, 0.2, 0);
    l.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = false;
    });
    wallGroup(-at.nx, -at.nz).add(l); // world.ts names a wall's group by its OUTWARD normal (the west wall = -1, 0)
    out.push({ x: at.x + at.nx * 0.6, z: at.z + at.nz * 0.6 });
  }
  return out;
}
