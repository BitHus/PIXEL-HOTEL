// SQ4 CASTLE FRONT (docs/PLAN-SQUARE-POLISH.md SQ4): what stands at and behind the top of Castle walk, built in code: the Grand Hotel as the castle's guest
// wing, the gate's iron grille and its two torches, and the life in the castle yard. The castle itself (gatehouse, keep, towers, walls) is a file since
// 29 Dec: castleModel3d.ts. Positions come from the data: the gate at TOWN.exits north, the guest wing at square.hotelDoor. Baked with the town
// (squareBake.ts). ALL SIDES (owner 7 Dec): the free camera turns round the town, so backs and sides are finished too. No rules here.
import * as THREE from 'three';
import { flameInstanced } from '../fx/flame3d.ts';
import { mat } from '../kit.ts';
import { painted } from '../nature/paint3d.ts';
import { archRing, archWindow, CASTLE, faceFrame, flag, forkedBanner, head, merlons, plankDoor, portcullis, quoins, ring, roundWindow, towerRoof } from './buildingParts3d.ts';
import { gableSnow, pillow, ringSnow, spire } from './snowCap3d.ts';
import { littleSnow } from './townRoofs3d.ts';
import { boxFaces, cone, disc, material, openBox, plate, poly, shell, STRAW, tint, tube, type Tone } from './townPieces3d.ts';

/** Where the castle front stands (world units): the gate's middle x, the guest wing door's middle x and its width. */
export interface CastleFrontAt {
  gateX: number;
  doorX: number;
  doorW: number;
  snow?: boolean;
}

type V3 = readonly [number, number, number];

/** The gatehouse's two round towers in the file (castleModel3d.ts): how far from the gate's middle, their middle z, and their radius at the torches. */
export const DRUM = { off: 2.37, z: -0.35, r: 1.07 } as const;
/** The guest wing (half-width, height, front z); its middle bay stands `bay` out and is 2 * bayHalf wide. East it stops at `right`, inside
 * the gate tower: a longer roof stuck out through the tower's slates. */
export const WING = { half: 2.9, right: 2.32, h: 5.0, front: 0.16, bay: 0.2, bayHalf: 1.5 } as const;
/** The gate opening of the file: its width and the height where the round head starts. */
const GATE_W = 1.86;
const GATE_SPRING = 2.0;
/** SQ10: the portcullis is UP while the great hall is open to this player (set by square3d.ts before the square's world is built). */
let gateOpen = false;
export function setCastleGateOpen(on: boolean): void {
  gateOpen = on;
}
export const castleGateOpen = (): boolean => gateOpen;
/** A castle stone body without its underside. */
const body = (p: THREE.Object3D, w: number, h: number, d: number, color: Tone, x: number, y: number, z: number): THREE.Mesh => painted(shell(p, w, h, d, color, x, y, z), 'stone');

/** 29 DEC (manager: "still orange cones"): A REAL TORCH on the tower: an iron wall plate with two arms and rings, an ash pole that leans out of them,
 * and a head wound with cloth in two rolls, charred on top. Its fire is the game's own living flame (castleFires, one draw call for both). */
function wallTorch(p: THREE.Object3D, x: number, y: number, face: number): void {
  const iron = tint('night', 'slate', 0.35);
  painted(boxFaces(p, 0.24, 0.74, 0.05, iron, x, y - 0.56, face, [0, 1, 4]), 'none');
  const t = new THREE.Group();
  t.position.set(x, y - 0.62, face + 0.15);
  t.rotation.x = TORCH_LEAN;
  p.add(t);
  painted(tube(t, 0.065, 0.045, 0.86, tint('walnut', 'oak', 0.5), 0, 0, 0, 4), 'planks');
  for (const [h, out] of [[0.2, 0.2], [0.56, 0.3]] as const) {
    tube(t, 0.1, 0.1, 0.08, iron, 0, h, 0, 4);
    boxFaces(p, 0.06, 0.07, out, iron, x, y - 0.655 + h * Math.cos(TORCH_LEAN), face + out / 2 + 0.02, [0, 1, 2]);
  }
  // Two rolls of wound cloth, the upper one burnt.
  painted(tube(t, 0.17, 0.08, 0.13, tint('tan', 'walnut', 0.35), 0, 0.72, 0, 4), 'thatch');
  painted(tube(t, 0.14, 0.185, 0.15, tint('walnut', 'outline', 0.4), 0, 0.85, 0, 4), 'thatch');
}
const TORCH_LEAN = 0.3;

/** The fire on both torches: placed by castleBraziers; the caller hides it when the castle side sinks. */
export function castleFires(gateX: number): THREE.InstancedMesh {
  const m = flameInstanced(0.42, 2, 'torch');
  castleBraziers(gateX).forEach((f, i) => m.setMatrixAt(i, new THREE.Matrix4().setPosition(f.x, f.y, f.z)));
  m.name = 'town-castle-fires';
  return m;
}

/** The two torches hang on the gate towers beside the arch, turned a little toward the walk: the cloths keep the towers' fronts to themselves. */
const TORCH = { y: 1.62, turn: 0.66 } as const;
/** Where their fire burns (world units; pure: the night pools sit under it). */
export function castleBraziers(gateX: number): { x: number; y: number; z: number }[] {
  const out = DRUM.r + 0.15 + 0.96 * Math.sin(TORCH_LEAN);
  return [-1, 1].map((s) => ({ x: gateX + s * (DRUM.off - out * Math.sin(TORCH.turn)), y: TORCH.y - 0.62 + 0.96 * Math.cos(TORCH_LEAN), z: DRUM.z + out * Math.cos(TORCH.turn) }));
}

/** The gate's iron grille (up while the great hall is open to you) and the torches beside it. */
function gate(p: THREE.Object3D, gx: number): void {
  portcullis(p, gx, -0.1, GATE_W, GATE_SPRING, gateOpen ? 1.7 : 0);
  for (const s of [-1, 1]) wallTorch(faceFrame(p, gx + s * DRUM.off, DRUM.z, -s * TORCH.turn), 0, TORCH.y, DRUM.r);
}

/** The Grand Hotel as the castle's guest wing: white limestone under teal tiles, a gabled middle bay with a tall round-headed door standing open on a
 * warm passage, lanterns, flower boxes. The drum tower covers its last metre, so everything that counts stands in the bay or west of it. */
function guestWing(p: THREE.Object3D, dx: number, doorW: number, snow: boolean): void {
  const { half, right, h, front, bay, bayHalf } = WING;
  const wall = tint('white', 'cream', 0.42);
  const stone = tint('silver', 'cream', 0.4);
  const teal = CASTLE.teal();
  const wood = CASTLE.wood();
  const zb = front + bay;
  painted(shell(p, half + right, h, 1.6, wall, dx - (half - right) / 2, 0, front - 0.8), 'plaster');
  painted(boxFaces(p, bayHalf * 2, h, bay, wall, dx, 0, front + bay / 2, [0, 1, 4]), 'plaster');
  // A stone foot and a string course round wing and bay, pale corner stones.
  const wx = dx - half / 2 - bayHalf / 2;
  const ww = half - bayHalf;
  for (const [y, hh, out, tone] of [[0, 0.5, 0.05, stone], [2.62, 0.13, 0.09, CASTLE.trim()]] as const) {
    if (y === 0) for (const s of [-1, 1]) painted(openBox(p, bayHalf - doorW / 2 + 0.05, hh, out, tone, dx + s * (bayHalf + doorW / 2 + 0.05) / 2, y, zb + out / 2), 'stone');
    else openBox(p, bayHalf * 2 + 0.1, hh, out, tone, dx, y, zb + out / 2);
    painted(openBox(p, ww + 0.05, hh, out, tone, wx - 0.025, y, front + out / 2), y === 0 ? 'stone' : 'none');
  }
  for (const s of [-1, 1] as const) quoins(p, dx + s * bayHalf, zb, s, 0.5, h, 7);
  quoins(p, dx - half, front, -1, 0.5, h, 7);
  // The door: a deep warm passage under a fanlight, a ring of wedge stones, two oak leaves swung out, a step and a crimson runner.
  const dw = Math.min(1.7, doorW - 0.3);
  const spring = 1.62;
  const z = zb + 0.01;
  const warm = mat('orange', 0.6);
  plate(p, dw, spring, warm, dx, 0, z);
  for (const s of [-1, 1]) plate(p, dw * 0.14, spring, 'dusk', dx + s * dw * 0.43, 0, z + 0.008);
  plate(p, dw * 0.8, 0.3, 'walnut', dx, 0, z + 0.012);
  plate(p, dw * 0.26, 0.3, 'crimson', dx, 0, z + 0.016);
  const inner = mat('butter', 0.85);
  plate(p, dw * 0.28, 0.75, inner, dx, 0.3, z + 0.018);
  head(p, dw * 0.14, inner, dx, 1.05, z + 0.018);
  head(p, dw / 2, mat('gold', 0.75), dx, spring, z + 0.01);
  openBox(p, dw, 0.11, 0.1, wood, dx, spring - 0.06, zb + 0.06);
  for (const a of [-0.8, 0, 0.8]) {
    const bar = plate(p, 0.055, dw / 2, wood, 0, 0, 0);
    bar.position.set(dx - Math.sin(a) * (dw / 4), spring + Math.cos(a) * (dw / 4), z + 0.03);
    bar.rotation.z = a;
  }
  archRing(p, dx, spring, zb, dw / 2, dw / 2 + 0.26, 0.17, 7);
  for (const s of [-1, 1]) openBox(p, 0.26, spring, 0.17, CASTLE.trim(), dx + s * (dw / 2 + 0.13), 0, zb + 0.085);
  openBox(p, dw + 0.8, 0.07, 0.42, stone, dx, 0, zb + 0.21);
  plate(p, dw * 0.62, 0.72, 'crimson', dx, 0.024, zb + 0.78, 'y');
  plate(p, dw * 0.62, 0.42, 'crimson', dx, 0.08, zb + 0.21, 'y');
  for (const s of [-1, 1]) {
    const leaf = new THREE.Group();
    painted(shell(leaf, dw / 2, spring - 0.12, 0.08, 'oak', s * (dw / 4), 0, 0), 'planks');
    for (const y of [0.3, 1.1]) plate(leaf, dw / 2 - 0.05, 0.08, 'night', s * (dw / 4), y, 0.05);
    leaf.position.set(dx - s * (dw / 2), 0.07, zb + 0.19);
    leaf.rotation.y = -s * 1.15; // swung OUT toward the square: the open door reads as an invitation
    p.add(leaf);
    // A lantern on each side (glass in the glow mesh).
    const lx = dx + s * (bayHalf - 0.24);
    openBox(p, 0.06, 0.06, 0.3, 'night', lx, 2.05, zb + 0.15);
    openBox(p, 0.2, 0.28, 0.2, mat('gold', 1.6), lx, 1.7, zb + 0.24);
    cone(p, 0.2, 0.16, 'night', lx, 1.98, zb + 0.24, 4);
  }
  // Windows with teal shutters: two over the sign, one over the other west of the bay, flower boxes.
  const win = (x: number, y: number, zz: number, box: boolean): void => {
    archWindow(p, x, y, zz, true, teal, 0.44, 0.6);
    if (!box) return;
    openBox(p, 0.72, 0.17, 0.22, 'walnut', x, y - 0.24, zz + 0.13);
    painted(plate(p, 0.68, 0.2, 'green', x, y - 0.06, zz + 0.13, 'y'), 'leaves');
    for (const [fx, tone] of [[-0.2, 'red'], [0, 'white'], [0.2, 'red']] as const) plate(p, 0.15, 0.14, tone, x + fx, y - 0.1, zz + 0.2);
  };
  for (const s of [-1, 1]) win(dx + s * 0.72, 3.62, zb, false);
  win(dx - 2.15, 3.5, front, true);
  win(dx - 2.15, 1.05, front, false);
  // The roofs: teal tiles on the wing, the bay's gable running back into them (it ends in the valley).
  const [ridge, rz, eave] = [h + 1.5, front - 0.8, 1.06];
  const zAt = (y: number): number => rz + ((ridge - y) / (ridge - h)) * eave;
  const [top, pat] = [teal, 'tiles'] as const;
  const [xl, xr] = [dx - half - 0.2, dx + right];
  for (const s of [-1, 1] as const) {
    const zs = rz + s * eave;
    painted(poly(p, top, [[xl, h, zs], [xr, h, zs], [xr, ridge, rz], [xl, ridge, rz]], [0, 1, s]), pat);
    poly(p, wood, [[xl, h - 0.14, zs], [xr, h - 0.14, zs], [xr, h + 0.01, zs], [xl, h + 0.01, zs]], [0, 0, s]);
    poly(p, wood, [[xl - 0.01, h - 0.14, zs], [xl - 0.01, h + 0.03, zs], [xl - 0.01, ridge + 0.04, rz], [xl - 0.01, ridge - 0.16, rz]], [-1, 0, 0]);
    const xe = s > 0 ? dx + right : dx - half;
    painted(poly(p, wall, [[xe, h, front], [xe, h, front - 1.6], [xe, ridge - 0.05, rz]], [s, 0, 0]), 'plaster');
  }
  if (snow) {
    const g = new THREE.Group();
    g.position.set((xl + xr) / 2, 0, rz);
    p.add(g);
    gableSnow(g, { len: xr - xl + 0.04, run: eave, yAt: (u) => ridge + 0.02 - ((ridge - h) * u) / eave, seed: 21 });
  } else openBox(p, xr - xl + 0.04, 0.12, 0.2, CASTLE.tealLow(), (xl + xr) / 2, ridge - 0.03, rz);
  const [gw, low, peak, out] = [bayHalf + 0.22, h - 0.12, ridge - 0.08, zb + 0.2];
  for (const s of [-1, 1] as const) {
    painted(poly(p, top, [[dx, peak, out], [dx, peak, zAt(peak) - 0.04], [dx + s * gw, low, zAt(low) - 0.04], [dx + s * gw, low, out]], [s, 1, 0]), pat);
    poly(p, wood, [[dx, peak + 0.05, out + 0.01], [dx + s * gw, low + 0.05, out + 0.01], [dx + s * gw, low - 0.12, out + 0.01], [dx, peak - 0.17, out + 0.01]], [0, 0, 1]);
    poly(p, wood, [[dx + s * gw, low + 0.03, out + 0.01], [dx + s * gw, low + 0.03, front], [dx + s * gw, low - 0.12, front], [dx + s * gw, low - 0.12, out + 0.01]], [s, 0, 0]);
  }
  if (snow) littleSnow(p, dx, out + 0.03, zAt(peak) - 0.04, gw, peak + 0.02, low + 0.02, { small: false, lobe: 1.2, thick: 0.17 });
  painted(poly(p, wall, [[dx - gw + 0.2, h - 0.05, zb], [dx + gw - 0.2, h - 0.05, zb], [dx, peak - 0.08, zb]], [0, 0, 1]), 'plaster');
  roundWindow(p, dx, h + 0.46, zb, 0.27);
  // A chimney on the west end.
  body(p, 0.5, 1.5, 0.5, stone, dx - half + 0.55, h + 0.5, rz - 0.2);
  shell(p, 0.64, 0.14, 0.64, CASTLE.foot(), dx - half + 0.55, h + 2.0, rz - 0.2);
  if (snow) pillow(p, 0.72, 0.72, 0.26, dx - half + 0.55, h + 2.14, rz - 0.2);
}

/** The guest wing's back (it stands out past the town wall's yard face). Its west side runs into the wall's covered walk. */
function guestWingBack(p: THREE.Object3D, dx: number): void {
  const { half, right, front } = WING;
  const b = faceFrame(p, dx, front - 1.6, Math.PI);
  openBox(b, half + right + 0.06, 0.13, 0.08, CASTLE.trim(), (half - right) / 2, 2.62, 0.04);
  const teal = CASTLE.teal();
  for (const x of [-1.6, 1.6]) archWindow(b, x, 3.5, 0, true, teal, 0.44, 0.6);
  plankDoor(b, 1.3, 0, 0.9, 1.5);
}

/** A little castle-yard life on the paving between the gate and the keep (townBackdrop3d.ts lays it): a well, barrels, crates,
 * a weapon rack and a hay cart (all low-poly, baked with the outskirts). */
function castleYard(p: THREE.Object3D, gx: number, snow: boolean): void {
  // The well, east of the path.
  const wx = gx + 2.6;
  const wz = -2.8;
  ring(p, 0.5, 0.55, 0.55, CASTLE.trim(), wx, 0, wz, 'stone');
  disc(p, 0.44, 'navy', wx, 0.5, wz, 8).rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) tube(p, 0.04, 0.04, 1.1, 'walnut', wx + s * 0.48, 0, wz, 3);
  ring(p, 0, 0.76, 0.55, CASTLE.slate(), wx, 1.1, wz, 'tiles');
  if (snow) ringSnow(p, { sides: 4, seed: 6, thick: 0.1, at: spire(wx, wz, 0.76, 1.1, 1.65, 8, Math.PI / 8) });
  // Barrels and crates against the keep's front corner (west), a weapon rack and a hay cart (east of the well).
  for (const [x, z] of [[-2.9, -3.7], [-2.35, -3.85]] as const) {
    tube(p, 0.26, 0.26, 0.62, 'oak', gx + x, 0, z, 6);
    disc(p, 0.26, 'walnut', gx + x, 0.62, z, 5).rotation.x = -Math.PI / 2;
  }
  for (const [x, z, s] of [[-3.6, -2.6, 0.55], [-3.5, -2.6, 0.38]] as const) shell(p, s, s, s, 'tan', gx + x, x === -3.5 ? 0.55 : 0, z);
  const rx = gx + 4.2;
  for (const s of [-1, 1]) tube(p, 0.04, 0.04, 1.2, 'walnut', rx + s * 0.55, 0, -2.5, 3);
  plate(p, 1.2, 0.08, 'walnut', rx, 1.0, -2.48);
  for (let i = 0; i < 3; i++) plate(p, 0.05, 1.45, i % 2 ? 'silver' : 'walnut', rx - 0.3 + i * 0.3, 0, -2.44);
  shell(p, 1.1, 0.5, 0.7, 'oak', gx - 4.4, 0.32, -3.3);
  shell(p, 0.95, 0.4, 0.6, STRAW, gx - 4.4, 0.82, -3.3);
  if (snow) pillow(p, 1, 0.66, 0.2, gx - 4.4, 1.22, -3.3);
  for (const s of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.CircleGeometry(0.32, 6), material('walnut'));
    wheel.rotation.y = s * (Math.PI / 2);
    wheel.position.set(gx - 4.4 + s * 0.6, 0.32, -3.3);
    p.add(wheel);
  }
}

/** Builds the whole castle front into the town template `p` (baked by the caller). */
export function buildCastleFront(p: THREE.Object3D, at: CastleFrontAt): void {
  const snow = at.snow ?? false;
  gate(p, at.gateX);
  guestWing(p, at.doorX, at.doorW, snow);
  guestWingBack(p, at.doorX);
  castleYard(p, at.gateX, snow);
}
