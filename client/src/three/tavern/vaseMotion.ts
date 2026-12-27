// Visual displacement only. Inputs are the actual full and empty settings from LivingTables3d.
import { BUILD_CELL as U, footprintRect, getFurnitureType, topRect, type FurnitureItem, type MaterialId } from '@pixel-hotel/shared';
import { YAW } from '../core/facing.ts';
import { freeYaw } from '../room/itemPose.ts';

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

export function isTableProp(item: FurnitureItem): boolean {
  return isTableVase(item) || (item.typeId === 'cheese_board' && item.onItemUid !== null);
}

// hearthSupper.ts: board radius .34 plus a short handle extending to local x=.46.
function boardTouches(board: FurnitureItem, x: number, z: number, dishes: readonly Setting[]): boolean {
  const yaw = freeYaw(YAW[board.facing], board.rot);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return dishes.some(d => {
    const dx = d.x - x, dz = d.z - z;
    if (sq(dx) + sq(dz) < sq(.34 + .21)) return true;
    const u = Math.max(0, Math.abs(dx * c - dz * s - .38) - .08);
    const v = Math.max(0, Math.abs(dx * s + dz * c) - .045);
    return sq(u) + sq(v) < sq(.21);
  });
}

// Offsets in unturned model space. Use the actual tops and fixed props from chunky, chunky2 and chunky5.
function clearTop(id: string, x: number, z: number, half: Point): boolean {
  const inside = (a: number, b: number) => Math.abs(x) <= a - EDGE && Math.abs(z) <= b - EDGE;
  const away = (a: number, b: number, r: number) => sq(x - a) + sq(z - b) >= sq(EDGE + r);
  switch (id) {
    case 'table': return inside(.98, .47) && away(0, 0, .132);
    case 'round_table': return sq(x) + sq(z) <= sq(.84 - EDGE) && away(0, 0, .132);
    case 'long_table': return inside(1.96, .46) && away(-1, .1, .16) && away(1, .1, .16);
    case 'honey_table': return inside(.96, .45) && away(.4, 0, .19);
    case 'hunters_table': return inside(1.43, .45) && away(0, 0, .42) && away(-.95, 0, .25) && away(1, .02, .2);
    case 'feast_table': return inside(1.96, .95) && away(-.62, 0, .36) && away(.62, 0, .27) && away(-1.3, 0, .12) && away(1.3, 0, .12);
    case 'glazed_table': return inside(.90, .41);
    case 'coffin_table': return inside(.78, .25) && away(-.32, 0, .21);
    case 'table_for_two': return inside(.92, .43) && away(0, 0, .11) && away(0, -.2, .14)
      && away(-.552, 0, .15) && away(.552, 0, .15);
    case 'prep_table': return inside(.98, .46) && away(-.3, .02, .34)
      && away(.26, -.08, .09) && away(.46, .02, .09) && away(.34, .12, .09);
    // Plain tops without fixed props (crate, barrel, desk, a chest): the whole top minus the rim.
    default: return inside(half.x, half.z);
  }
}

/** A table or any plain eating surface (crate, barrel, desk); never the bar, whose settings are served from behind. */
function isDiningTop(table: FurnitureItem): boolean {
  const type = getFurnitureType(table.typeId);
  return !!type.surface && !type.servedFromBehind && !type.onSurface;
}

/** Missing uid means the exact placed pose. Nothing is written to the inventory or to the room. */
export function vaseOffsets(items: readonly FurnitureItem[], settings: Iterable<Setting>): Map<number, Shift> {
  const out = new Map<number, Shift>();
  const vases = items.filter(isTableProp);
  if (!vases.length) return out;
  const dishes = Array.from(settings);
  const touches = (x: number, z: number) => dishes.some(d => sq(d.x - x) + sq(d.z - z) < sq(VASE_PLATE_GAP));
  const tops = new Set(vases.map(v => v.onItemUid));
  for (const table of items) {
    if (!tops.has(table.uid) || !isDiningTop(table)) continue;
    const top = topRect(table, getFurnitureType(table.typeId));
    if (!top) continue;
    const cx = (top.x + top.w / 2) / U, cz = (top.y + top.h / 2) / U;
    const props = items.filter(i => i.onItemUid === table.uid && i.roomId === table.roomId).map(i => {
      const p = footprintRect(i);
      const x = (p.x + p.w / 2) / U, z = (p.y + p.h / 2) / U;
      if (i.typeId === 'cheese_board') {
        const along = top.w > top.h ? x - cx : z - cz;
        if (boardTouches(i, x, z, dishes)) out.set(i.uid, { x: 0, z: 0, hidden: true });
        else if (table.typeId === 'table' && Math.abs(along) < .48 + .34) out.set(i.uid, { x: 0, z: 0, dy: .017 });
      }
      return { uid: i.uid, vase: isTableVase(i), x, z,
        gap: EDGE + (isTableVase(i) ? EDGE : Math.max(p.w, p.h) / (2 * U)) };
    });
    // Use positions, not creation order. A displaced vase gives up its home before neighbours choose a spot.
    const moving = props.filter(p => p.vase && touches(p.x, p.z)).sort((a, b) => a.x - b.x || a.z - b.z || a.uid - b.uid);
    if (!moving.length) continue;
    const fixed = props.filter(p => !moving.includes(p) && !out.get(p.uid)?.hidden);
    const side = table.facing === 'left' || table.facing === 'right';
    const sign = table.facing === 'up' || table.facing === 'right' ? -1 : 1;
    const arrange = (order: typeof moving) => {
      const occupied = fixed.slice();
      const shifts = new Map<number, Shift>();
      let hidden = 0, travel = 0;
      for (const vase of order) {
        const { x: ox, z: oz } = vase;
        // Sample the whole usable top at half-pixel intervals. Stable ties even if the guest list reverses.
        let best = Infinity, shift: Shift = { x: 0, z: 0, hidden: true };
        const w = Math.floor(top.w - 2 * U * EDGE), h = Math.floor(top.h - 2 * U * EDGE);
        for (let i = -w; i <= w; i++) for (let j = -h; j <= h; j++) {
          const dx = i / (2 * U), dz = j / (2 * U);
          const x = cx + dx, z = cz + dz, distance = sq(x - ox) + sq(z - oz);
          if (distance >= best) continue;
          const along = sign * (side ? dz : dx), across = sign * (side ? -dx : dz);
          if (!clearTop(table.typeId, along, across, side ? { x: top.h / 2 / U, z: top.w / 2 / U } : { x: top.w / 2 / U, z: top.h / 2 / U }) || touches(x, z)) continue;
          if (occupied.some(p => sq(x - p.x) + sq(z - p.z) < sq(p.gap))) continue;
          best = distance;
          shift = { x: x - ox, z: z - oz, dy: table.typeId === 'table' && Math.abs(along) <= .48 ? .017 : 0 };
        }
        shifts.set(vase.uid, shift);
        if (shift.hidden) hidden++;
        else {
          travel += best;
          occupied.push({ ...vase, x: ox + shift.x, z: oz + shift.z });
        }
      }
      return { shifts, hidden, travel };
    };
    let best = arrange(moving);
    // Compare both directions. If space is tight give each vase first choice once.
    for (let i = moving.length - 1; i > 0; i--) {
      const trial = arrange(i === moving.length - 1 ? moving.slice().reverse() : moving.slice(i).concat(moving.slice(0, i)));
      if (trial.hidden < best.hidden || (trial.hidden === best.hidden && trial.travel < best.travel)) best = trial;
      if (!best.hidden) break;
    }
    for (const [uid, shift] of best.shifts) out.set(uid, shift);
  }
  return out;
}

type VaseView = { home: Point; model: { position: Point }; tucked: boolean };

function crosses(x: number, z: number, dx: number, dz: number, gap: number): boolean {
  const speed2 = sq(dx) + sq(dz);
  if (!speed2) return false;
  const t = -(x * dx + z * dz) / speed2;
  return t > 0 && t < 1 && sq(x + t * dx) + sq(z + t * dz) < sq(gap);
}

/** A single exponential blend for all models means the relative path is a straight line.
 * Check the actual start (also when interrupted). Snap just the affected table if paths cross.
 * Called once on a layout or setting change, never during the rest of the animation. */
export function vaseSlideStarts(items: readonly FurnitureItem[], views: ReadonlyMap<number, VaseView>, shifts: ReadonlyMap<number, Shift>, dishes: readonly Setting[]): Map<number, number> {
  const blocked = new Set<number>();
  const paths = [];
  for (const i of items) {
    const view = views.get(i.uid);
    if (!view || i.onItemUid === null) continue;
    const shift = shifts.get(i.uid);
    if (shift?.hidden) continue;
    const { x, z } = view.model.position;
    const endX = view.home.x + (shift?.x ?? 0), endZ = view.home.z + (shift?.z ?? 0);
    const dx = endX - x, dz = endZ - z;
    const table = items.find(t => t.uid === i.onItemUid);
    // A long diagonal can run into the flame even if both endpoints clear the candle base.
    if (table && (table.typeId === 'table' || table.typeId === 'round_table')) {
      const r = footprintRect(table);
      if (crosses(x - (r.x + r.w / 2) / U, z - (r.y + r.h / 2) / U, dx, dz, EDGE + .132)) blocked.add(i.uid);
    }
    if (view.tucked) blocked.add(i.uid);
    paths.push(blocked.has(i.uid) ? { uid: i.uid, table: i.onItemUid, x: endX, z: endZ, dx: 0, dz: 0 }
      : { uid: i.uid, table: i.onItemUid, x, z, dx, dz });
  }
  const unsafe = new Set<number>();
  const starts = new Map<number, number>();
  for (const a of paths) {
    if (!a.dx && !a.dz) continue;
    // The plate is already drawn this frame. Keep the final .025 cells of easing
    // (.44 endpoint clearance minus .20 body and .207 rim). Clear paths keep their full slide.
    if (dishes.some(d => sq(a.x - d.x) + sq(a.z - d.z) < sq(.41) || crosses(a.x - d.x, a.z - d.z, a.dx, a.dz, .41))) {
      starts.set(a.table, Math.max(starts.get(a.table) ?? 0, 1 - .025 / Math.hypot(a.dx, a.dz)));
    }
    for (const b of paths) {
      if (a.table !== b.table || a === b) continue;
      const x = a.x - b.x, z = a.z - b.z, dx = a.dx - b.dx, dz = a.dz - b.dz;
      if (crosses(x, z, dx, dz, 2 * EDGE) || sq(x) + sq(z) < sq(2 * EDGE)) unsafe.add(a.table);
    }
  }
  const blend = new Map<number, number>();
  for (const p of paths) blend.set(p.uid, unsafe.has(p.table) || blocked.has(p.uid) ? 1 : starts.get(p.table) ?? 0);
  return blend;
}
