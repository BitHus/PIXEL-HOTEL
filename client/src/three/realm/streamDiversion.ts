import { breakable, getCell, isSolid, R_WATER, type RealmCell, type RealmGrid } from '@pixel-hotel/shared';

type Flow = (x: number, y: number, z: number) => boolean;
const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** A visit-only challenge. Close a running outlet and give the same water another way out.
 * Only consider supported water beside the dam. A falling stream cannot run sideways. */
export function streamDiversion() {
  let gate: RealmCell | undefined;
  let banks: RealmCell[] = [];
  let hinted = false;
  let done = false;
  function reset() {
    gate = undefined;
    hinted = done = false;
  }
  function outlets(g: RealmGrid, flows: Flow, dam: RealmCell): RealmCell[] {
    const { x, y, z } = dam;
    const out: RealmCell[] = [];
    for (const [dx, dz] of sides) {
      const sx = x + dx, sz = z + dz;
      if (!isSolid(g, sx, y - 1, sz)) continue;
      if (getCell(g, sx, y, sz) !== R_WATER && !flows(sx, y, sz)) continue;
      for (const sign of [-1, 1]) {
        const bx = sx + dz * sign, bz = sz + dx * sign;
        // A straight bank has another source beside the inlet. A narrow channel turns here.
        if (getCell(g, bx, y, bz) === R_WATER && isSolid(g, bx, y - 1, bz)) {
          out.push({ x: bx - dx, y, z: bz - dz });
        } else out.push({ x: bx, y, z: bz });
      }
    }
    return out;
  }
  function dammed(g: RealmGrid, flows: Flow, cell: RealmCell): string | undefined {
    if (done || !isSolid(g, cell.x, cell.y, cell.z) || flows(cell.x, cell.y, cell.z)) return;
    const choices = outlets(g, flows, cell).filter(c => breakable(g, c.x, c.y, c.z));
    if (!choices.length) return;
    banks = choices;
    gate = cell;
    if (hinted) return;
    hinted = true;
    return 'Dam built! Cut a new outlet in the bank beside it.';
  }
  function check(g: RealmGrid, flows: Flow, broken?: RealmCell): string | undefined {
    if (!gate) return;
    if (!isSolid(g, gate.x, gate.y, gate.z)) {
      gate = undefined;
      return;
    }
    if (!broken || broken.y !== gate.y || !flows(broken.x, broken.y, broken.z)) return;
    const sameBank = (c: RealmCell) => c.x === broken.x && c.z === broken.z;
    if (!banks.some(sameBank) || !outlets(g, flows, gate).some(sameBank)) return;
    gate = undefined;
    done = true;
    return 'Stream diverted! Your dam held.';
  }
  return { reset, dammed, check };
}
