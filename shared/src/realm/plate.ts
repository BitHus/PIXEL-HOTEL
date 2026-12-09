// GEN 3 "YOUR PLATE" (docs/PLAN-LAND-PLATE.md S1, flag REALM_PLATE_ENABLED off): one flat plate of your own, no hills, no underground,
// no lava, no wild trees, no seeded pond (a pond is a basin you build). PURE PER CELL and the same for every seed: y 0 = the plate
// (R_BEDROCK: solid, never breaks), REALM_PLATE_DIG_LAYERS dirt on top of it (0 = no digging, owner Q3), air above. Blocks go up to
// y REALM_PLATE_BUILD_TOP. The footprint is REALM_PLATE_MAX square; the window starts at REALM_PLATE_START and grows in rings of
// REALM_PLATE_RING (a later slice). The tavern front stands on the north edge of the START window, so a ring grown later never moves it.
// Imports only config and grid (terrain.ts and plots.ts both read it).
import { REALM_CHUNK, REALM_GEN_PLATE, REALM_H, REALM_PLATE_BUILD_TOP, REALM_PLATE_DIG_LAYERS, REALM_PLATE_MAX, REALM_PLATE_START, REALM_TAVERN_PLOT } from '../config/realm.ts';
import { R_AIR, R_BEDROCK, R_DIRT, realmWindow } from './grid.ts';

/** The highest solid y of every plate column (the plate itself is y 0). */
export const PLATE_TOP_Y = REALM_PLATE_DIG_LAYERS;

/** The base kind of one plate cell (an index into the gen 1 base palette). Outside the footprint: air (below y 0 bedrock). */
export function plateCell(x: number, y: number, z: number): number {
  if (y < 0) return R_BEDROCK;
  if (x < 0 || z < 0 || x >= REALM_PLATE_MAX || z >= REALM_PLATE_MAX || y >= REALM_H) return R_AIR;
  if (y === 0) return R_BEDROCK;
  return y <= PLATE_TOP_Y ? R_DIRT : R_AIR;
}

/** The plate's ground (top solid y) of a column: the same everywhere inside the footprint. */
export const plateGround = (): number => PLATE_TOP_Y;

/** The base cells of chunk (cx, cz) in the codec's order ((y * C + lz) * C + lx). */
export function plateChunk(cx: number, cz: number): Uint8Array {
  const C = REALM_CHUNK;
  const out = new Uint8Array(C * REALM_H * C);
  for (let y = 0; y < REALM_H; y++) for (let lz = 0; lz < C; lz++) for (let lx = 0; lx < C; lx++) out[(y * C + lz) * C + lx] = plateCell(cx * C + lx, y, cz * C + lz);
  return out;
}

/** A plot rectangle (the same shape as plots.ts RealmPlot; kept here so this file needs nothing above grid.ts). */
interface PlateRect {
  x0: number;
  z0: number;
  w: number;
  d: number;
}

/**
 * The plots of a plate: the tavern footprint (REALM_TAVERN_PLOT) centred on the north edge of the START window, its doorstep the column
 * just south of the footprint's middle. No shaft house and no seeded pond: both are empty rectangles at the doorstep (nothing protected).
 */
export function platePlots(): { tavern: PlateRect; door: { x: number; z: number }; shaft: PlateRect; pond: PlateRect } {
  const win = realmWindow(REALM_PLATE_START, { w: REALM_PLATE_MAX, d: REALM_PLATE_MAX });
  const T = REALM_TAVERN_PLOT;
  const cx = win.x0 + Math.floor(REALM_PLATE_START / 2);
  const tavern = { x0: cx - Math.floor(T.w / 2), z0: win.z0, w: T.w, d: T.d };
  const door = { x: cx, z: win.z0 + T.d };
  const none = { x0: door.x, z0: door.z, w: 0, d: 0 };
  return { tavern, door, shaft: { ...none }, pond: { ...none } };
}

/** The highest y a block may be placed at in a land of this generator (the plate caps building at REALM_PLATE_BUILD_TOP). */
export const realmBuildTop = (gen: number): number => (gen === REALM_GEN_PLATE ? REALM_PLATE_BUILD_TOP : REALM_H - 1);
