// THE WAY BACK TO THE TAVERN ON THE LAND, the PURE part: a low garden gate in a bit of fence (owner 23 Dec: no little houses on your land;
// until then a whole tavern front stood here). Where the gate stands, which way it faces, where the avatar arrives. The cells and the
// fence come from the shared rule (landEntrance.ts); gardenGate3d.ts draws it, realm3d.ts wires it. New lands (gen 2) have no gate.
import { gardenFence, gardenGateColumn, tavernPlot, topSolid, type RealmCell, type RealmGrid, type RealmPlot } from '@pixel-hotel/shared';

/** The ground a body stands on in this column (top solid block + 1), or -1 when the column is empty. */
export function groundY(g: RealmGrid, x: number, z: number): number {
  const t = topSolid(g, x, z);
  return t < 0 ? -1 : t + 1;
}

export interface GatePlan {
  /** The tavern plot (protected ground behind the gate). */
  plot: RealmPlot;
  /** The side the gate faces: 'south' = +z (the plot lies north of the doorstep), 'north' = -z. */
  side: 'south' | 'north';
  /** Where the avatar arrives (cell, standing level); it faces away from the gate. */
  doorstep: RealmCell;
  /** The facing (radians, atan2(dx, dz) as the character uses it) that looks away from the gate. */
  awayYaw: number;
  /** The gate's trigger cell: the plot's front row at the doorstep column (walking into it = back to the tavern). */
  door: RealmCell;
  /** The fence cells beside the gate, each on its own ground. */
  fence: RealmCell[];
}

/** The gate of a land: pure, from the grid. Null on a gen 2 land. */
export function gatePlan(g: RealmGrid): GatePlan | null {
  const gate = gardenGateColumn(g);
  if (!gate) return null;
  const p = tavernPlot(g);
  const side = p.tavern.z0 >= p.door.z ? 'north' : 'south';
  return {
    plot: p.tavern,
    side,
    doorstep: { x: p.door.x, y: Math.max(0, groundY(g, p.door.x, p.door.z)), z: p.door.z },
    // The avatar arrives looking out, the way the gate faces (south = +z = yaw 0).
    awayYaw: side === 'south' ? 0 : Math.PI,
    door: { x: gate.x, y: Math.max(0, groundY(g, gate.x, gate.z)), z: gate.z },
    fence: gardenFence(g),
  };
}
