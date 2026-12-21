// Visual displacement only. Inputs are the actual full and empty settings from LivingTables3d.
import { BUILD_CELL as U, footprintRect, getFurnitureType, topRect, type FurnitureItem, type MaterialId } from '@pixel-hotel/shared';

type Point = { x: number; z: number };
type Shift = Point & { dy?: number; hidden?: boolean };
type Setting = Point & { item: MaterialId };
// In 3D cells. Flower tips reach .2242 and a plate rim reaches .2068.
export const VASE_PLATE_GAP = 0.44;
const EDGE = 0.23;
const sq = (n: number) => n * n;

export function isTableVase(item: FurnitureItem): boolean {
  return item.typeId === 'sugarglass_vase' && item.onItemUid !== null;
}

// Offsets in unturned model space. Use the actual tops and fixed props from chunky, chunky2 and chunky5.
function clearTop(id: string, x: number, z: number): boolean {
  const inside = (a: number, b: number) => Math.abs(x) <= a - EDGE && Math.abs(z) <= b - EDGE;
  const away = (a: number, b: number, r: number) => sq(x - a) + sq(z - b) >= sq(EDGE + r);
  switch (id) {
    case 'table': return inside(.98, .47) && away(0, 0, .132);
    case 'round_table': return sq(x) + sq(z) <= sq(.84 - EDGE) && away(0, 0, .132);
    case 'long_table': return inside(1.96, .46) && away(-1, .1, .16) && away(1, .1, .16);
    case 'honey_table': return inside(.96, .45) && away(.4, 0, .19);
    case 'glazed_table': return inside(.90, .41);
    case 'coffin_table': return inside(.78, .25) && away(-.32, 0, .21);
    case 'table_for_two': return inside(.92, .43) && away(0, 0, .11) && away(0, -.2, .14)
      && away(-.552, 0, .15) && away(.552, 0, .15);
    case 'prep_table': return inside(.98, .46) && away(-.3, .02, .34)
      && away(.26, -.08, .09) && away(.46, .02, .09) && away(.34, .12, .09);
    default: return false;
  }
}

/** Missing uid means the exact placed pose. Nothing is written to the inventory or to the room. */
export function vaseOffsets(items: readonly FurnitureItem[], settings: Iterable<Setting>): Map<number, Shift> {
  const out = new Map<number, Shift>();
  const vases = items.filter(isTableVase).sort((a, b) => a.uid - b.uid);
  if (!vases.length) return out;
  const dishes = Array.from(settings);
  for (const vase of vases) {
    const r = footprintRect(vase);
    const ox = (r.x + r.w / 2) / U, oz = (r.y + r.h / 2) / U;
    const touches = (x: number, z: number) => dishes.some(d => sq(d.x - x) + sq(d.z - z) < sq(VASE_PLATE_GAP));
    if (!touches(ox, oz)) continue;
    const table = items.find(i => i.uid === vase.onItemUid && i.roomId === vase.roomId);
    if (!table || !table.typeId.includes('table')) continue;
    const top = topRect(table, getFurnitureType(table.typeId));
    if (!top) continue;
    const cx = (top.x + top.w / 2) / U, cz = (top.y + top.h / 2) / U;
    const props = items.filter(i => i.onItemUid === table.uid && i.uid !== vase.uid && !out.get(i.uid)?.hidden).map(i => {
      const p = footprintRect(i), moved = out.get(i.uid);
      return { x: (p.x + p.w / 2) / U + (moved?.x ?? 0), z: (p.y + p.h / 2) / U + (moved?.z ?? 0),
        gap: EDGE + (isTableVase(i) ? EDGE : Math.max(p.w, p.h) / (2 * U)) };
    });
    const side = table.facing === 'left' || table.facing === 'right';
    const sign = table.facing === 'up' || table.facing === 'right' ? -1 : 1;
    // Sample the whole usable top at half-pixel intervals. Stable ties even if the guest list reverses.
    let best = Infinity, shift: Shift = { x: 0, z: 0, hidden: true };
    const w = Math.floor(top.w - 2 * U * EDGE), h = Math.floor(top.h - 2 * U * EDGE);
    for (let i = -w; i <= w; i++) for (let j = -h; j <= h; j++) {
      const dx = i / (2 * U), dz = j / (2 * U);
      const x = cx + dx, z = cz + dz, distance = sq(x - ox) + sq(z - oz);
      if (distance >= best) continue;
      const along = sign * (side ? dz : dx), across = sign * (side ? -dx : dz);
      if (!clearTop(table.typeId, along, across) || touches(x, z)) continue;
      if (props.some(p => sq(x - p.x) + sq(z - p.z) < sq(p.gap))) continue;
      best = distance;
      shift = { x: x - ox, z: z - oz, dy: table.typeId === 'table' && Math.abs(along) <= .48 ? .017 : 0 };
    }
    out.set(vase.uid, shift);
  }
  return out;
}
