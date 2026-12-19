import { BEACH_FINDS, rngInt, rngPick, seededRng } from '@pixel-hotel/shared';

// World units. The surf, jetty rails and stall must stop both steering and tap paths.
export type Spot = readonly [number, number];
const front = -1.35, surf = 5.7;
const west = 4, east = 10;
const pierLeft = -4.65, pierRight = -3.35;
/** BIG-BEACH-2 (19 Dec): the coast walk east past the headland, a straight strip of sand out to the small lighthouse on the point. */
export const EAST_COAST = { x0: 11.6, x1: 24.6, z0: 1.4, z1: 5.5 } as const;
const eastGate = EAST_COAST.x0 - 0.2;
const inEast = ([x,z]: Spot) => x > EAST_COAST.x0 && x <= EAST_COAST.x1 && z >= EAST_COAST.z0 && z <= EAST_COAST.z1;
const clampZ = (z: number) => Math.max(EAST_COAST.z0, Math.min(EAST_COAST.z1, z));

/** Draw the whole tide, even after pickups. A separate seed keeps the layout independent of item order. */
export function tideSpots(id: number): readonly Spot[] {
  const rand = seededRng(id ^ 0x74696465);
  const spots: Spot[] = [];
  const left = rngPick(rand, [0, 1, 1, 1, 2, 2, 2, 3]);

  // Reserve enough room between neighbours before scattering the remaining space.
  // Some tides carry a little cluster onto the shorter stretch west of the pier.
  function scatter(lo: number, hi: number, count: number) {
    const gap = (count === 3 && hi < 0) || rand() < 0.25 ? 2.3 : 3.1;
    const slack = hi - lo - (count - 1) * gap;
    const offsets = Array.from({ length: count }, () => rand() * slack).sort((a,b) => a - b);
    offsets.forEach((offset, i) => {
      const x = lo + i * gap + offset;
      let z = 4.2 + rand() * 1.25;
      // Leave room for the three decorative shells beside the surf.
      if (Math.abs(x + 9) < 0.65) z = Math.max(z, 4.75);
      if (Math.abs(x - 3) < 0.65) z = Math.min(z, 4.85);
      if (Math.abs(x - 8) < 0.65) z = 5.45;
      spots.splice(rngInt(rand, 0, spots.length), 0, [x, z]);
    });
  }
  scatter(-11.1, -5.7, left);
  scatter(-2.3, 11.1, BEACH_FINDS.length - left);
  return spots;
}

/** Leave through the north posts. Sliding sideways along the sand must not take you away. */
export function throughArch([x,z]: Spot, dx: number, dz: number): boolean {
  return dz < -Math.abs(dx) && z + dz <= -5.7 && Math.abs(x + dx) < 1.25;
}

export function onBeach([x,z]: Spot): boolean {
  if (x > EAST_COAST.x0) return inEast([x,z]);
  if (z > surf) return z <= 10.5 && x >= pierLeft && x <= pierRight;
  return Math.abs(x) <= 11.6 && z >= -5.7 && (z >= front || x <= west || x >= east);
}

// The sand between the stall and surf is open. Each extension meets it along a straight edge.
// The coast walk meets it along the headland's straight edge (x = EAST_COAST.x0).
function entrance([x,z]: Spot, [other, otherZ]: Spot): Spot | undefined {
  if (x > EAST_COAST.x0) return [eastGate, clampZ(otherZ)];
  if (z > surf) return [Math.max(pierLeft, Math.min(pierRight, other)), surf];
  if (z < front) return [x <= west ? Math.min(west, other) : Math.min(eastGate, Math.max(east, other)), front];
}

function clear(a: Spot, b: Spot): boolean {
  const eastA = a[0] > EAST_COAST.x0, eastB = b[0] > EAST_COAST.x0;
  if (eastA && eastB) return true; // the strip is one rectangle
  if (!eastA && !eastB) return clearMain(a, b);
  // One end on the coast walk: the line must cross the headland edge inside the strip, and the rest must be clear on the main sand.
  const [[mx,mz], [ex,ez]] = eastA ? [b, a] : [a, b];
  const zc = mz + (ez - mz) * ((EAST_COAST.x0 - mx) / (ex - mx));
  return zc >= EAST_COAST.z0 && zc <= EAST_COAST.z1 && clearMain([mx,mz], [EAST_COAST.x0, zc]);
}

function clearMain([x,z]: Spot, [u,v]: Spot): boolean {
  if (z > v) return clearMain([u,v], [x,z]);
  const cross = (at: number) => x + (u - x) * ((at - z) / (v - z));
  if (z < front) {
    const end = v <= front ? u : cross(front);
    if (x <= west ? end > west : end < east) return false;
  }
  if (v > surf && z < surf) {
    const start = cross(surf);
    return start >= pierLeft && start <= pierRight;
  }
  return v <= surf || z > surf || (x >= pierLeft && x <= pierRight);
}

export function beachRoute(from: Spot, to: Spot): Spot[] {
  if (!onBeach(to)) return [];
  if (clear(from, to)) return [to];
  const a = entrance(from, to), b = entrance(to, from);
  return [...(a ? [a] : []), ...(b ? [b] : []), to];
}

/** Slide along a blocked edge, without queuing an automatic detour or cutting a corner. */
export function beachStep(from: Spot, dx: number, dz: number): Spot {
  const [x,z] = from;
  const options: Spot[] = [[x + dx, z + dz], [x + dx, z], [x, z + dz]];
  return options.find(p => (p[0] !== x || p[1] !== z) && onBeach(p) && clear(from,p)) ?? from;
}
