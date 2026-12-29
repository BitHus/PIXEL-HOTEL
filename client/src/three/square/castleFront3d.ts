// SQ4 CASTLE FRONT (docs/PLAN-SQUARE-POLISH.md SQ4): what stands at and behind the top of Castle walk, built in code: the gate's
// iron grille and its two torches, and the life in the castle yard. The castle itself (gatehouse, keep, towers, walls) and the Grand Hotel are files since
// 29 Dec: castleModel3d.ts, hotelModel3d.ts. The gate's place comes from the data (TOWN.exits north). Baked with the town
// (squareBake.ts). ALL SIDES (owner 7 Dec): the free camera turns round the town, so backs and sides are finished too. No rules here.
import * as THREE from 'three';
import { flameInstanced } from '../fx/flame3d.ts';
import { painted } from '../nature/paint3d.ts';
import { CASTLE, faceFrame, portcullis, ring } from './buildingParts3d.ts';
import { ringSnow, spire } from './snowCap3d.ts';
import { boxFaces, disc, plate, tint, tube } from './townPieces3d.ts';

/** Where the castle front stands (world units): the gate's middle x. */
export interface CastleFrontAt {
  gateX: number;
  snow?: boolean;
}

/** The gatehouse's two round towers in the file (castleModel3d.ts): how far from the gate's middle, their middle z, and their radius at the torches. */
export const DRUM = { off: 2.37, z: -0.35, r: 1.07 } as const;
/** The gate opening of the file: its width and the height where the round head starts. */
const GATE_W = 1.86;
const GATE_SPRING = 2.0;
/** SQ10: the portcullis is UP while the great hall is open to this player (set by square3d.ts before the square's world is built). */
let gateOpen = false;
export function setCastleGateOpen(on: boolean): void {
  gateOpen = on;
}
export const castleGateOpen = (): boolean => gateOpen;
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
  // A weapon rack east of the well. (29 DEC: the cart, the crates and the barrels stood where the hotel's house is now.)
  const rx = gx + 4.2;
  for (const s of [-1, 1]) tube(p, 0.04, 0.04, 1.2, 'walnut', rx + s * 0.55, 0, -2.5, 3);
  plate(p, 1.2, 0.08, 'walnut', rx, 1.0, -2.48);
  for (let i = 0; i < 3; i++) plate(p, 0.05, 1.45, i % 2 ? 'silver' : 'walnut', rx - 0.3 + i * 0.3, 0, -2.44);
}

/** Builds the whole castle front into the town template `p` (baked by the caller). */
export function buildCastleFront(p: THREE.Object3D, at: CastleFrontAt): void {
  const snow = at.snow ?? false;
  gate(p, at.gateX);
  castleYard(p, at.gateX, snow);
}
