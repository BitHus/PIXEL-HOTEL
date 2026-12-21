// Visual only. Two settings at one table must not overlap and no setting may sit with its centre off the tabletop.
// Pure: positions in 3D cells in, positions out; nothing is written to the room or the save.

/** Plate rim .2068 twice plus a small gap (see VASE_PLATE_GAP in vaseMotion.ts). */
export const PLATE_SPACING = 0.44;
/** How far a setting centre stays inside the tabletop edge. */
export const PLATE_EDGE = 0.05;

export interface PlateSlot { x: number; z: number; top?: { x0: number; x1: number; z0: number; z1: number } }

function clamp(p: PlateSlot): void {
  if (!p.top) return;
  const { x0, x1, z0, z1 } = p.top;
  p.x = Math.min(Math.max(p.x, x0 + PLATE_EDGE), x1 - PLATE_EDGE);
  p.z = Math.min(Math.max(p.z, z0 + PLATE_EDGE), z1 - PLATE_EDGE);
}

/** Moves settings that are too close apart (each by half the missing distance), keeping them on their tabletop. */
export function spreadPlates<T extends PlateSlot>(slots: readonly T[]): T[] {
  const out = slots.map(s => ({ ...s }));
  for (const p of out) clamp(p);
  for (let round = 0; round < 8; round++) {
    const push = out.map(() => ({ x: 0, z: 0 }));
    let moved = false;
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const a = out[i]!, b = out[j]!;
      if (!a.top || !b.top) continue;
      let dx = b.x - a.x, dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d >= PLATE_SPACING) continue;
      // Exactly on top of each other: split along x, stable by list order.
      if (d < 1e-6) { dx = 1; dz = 0; } else { dx /= d; dz /= d; }
      const half = (PLATE_SPACING - d) / 2;
      push[i]!.x -= dx * half; push[i]!.z -= dz * half;
      push[j]!.x += dx * half; push[j]!.z += dz * half;
      moved = true;
    }
    if (!moved) break;
    out.forEach((p, i) => { p.x += push[i]!.x; p.z += push[i]!.z; clamp(p); });
  }
  return out;
}
