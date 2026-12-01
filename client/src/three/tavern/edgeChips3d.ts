// OFF-SCREEN TAG EDGE (K1 polish): a service tag whose station is off the screen shows a small arrow chip at the edge of the free area
// (core/freeArea.ts) that points to it, with the same icon. Never more than EDGE_CHIP_MAX. Pure placement here (tested); ServiceTags3d draws it.
import type { FreeArea } from '../core/freeArea.ts';
import type { ServiceTag } from './tavernLooks.ts';

export const EDGE_CHIP_MAX = 3;
/** Half the chip's size: the chip centre stays this far inside the free area. */
export const EDGE_CHIP_INSET = 24;
/** Chips closer than this (px) would overlap: the later one is pushed along the edge. */
const EDGE_CHIP_GAP = 46;
const URGENCY: Record<ServiceTag['level'], number> = { ready: 0, empty: 1, low: 2 };

export interface EdgeTarget {
  key: string;
  level: ServiceTag['level'];
  /** The station's screen point, CSS px (may be far outside the screen). */
  x: number;
  y: number;
}

export interface EdgeChip {
  key: string;
  x: number;
  y: number;
  /** Radians, 0 = pointing right, clockwise (CSS rotate). */
  angle: number;
}

/** The chips for the targets that are NOT visible: most urgent first, then nearest to the area centre; at most EDGE_CHIP_MAX. */
export function edgeChips(targets: readonly EdgeTarget[], area: FreeArea, visible: (t: EdgeTarget) => boolean): EdgeChip[] {
  const cx = area.x + area.w / 2;
  const cy = area.y + area.h / 2;
  const hw = Math.max(1, area.w / 2 - EDGE_CHIP_INSET);
  const hh = Math.max(1, area.h / 2 - EDGE_CHIP_INSET);
  const dist = (t: EdgeTarget): number => Math.hypot(t.x - cx, t.y - cy);
  const away = targets.filter((t) => !visible(t)).sort((a, b) => URGENCY[a.level] - URGENCY[b.level] || dist(a) - dist(b) || (a.key < b.key ? -1 : 1));
  const out: EdgeChip[] = [];
  for (const t of away.slice(0, EDGE_CHIP_MAX)) {
    const dx = t.x - cx;
    const dy = t.y - cy;
    // Scale the direction so it ends on the inset rectangle's border.
    const k = Math.max(Math.abs(dx) / hw, Math.abs(dy) / hh, 1e-6);
    let x = cx + dx / k;
    let y = cy + dy / k;
    // Push a chip off one that already sits there (along the edge it is on).
    for (const o of out) {
      if (Math.hypot(o.x - x, o.y - y) >= EDGE_CHIP_GAP) continue;
      if (Math.abs(Math.abs(x - cx) - hw) < 1) y += y <= o.y ? -EDGE_CHIP_GAP : EDGE_CHIP_GAP;
      else x += x <= o.x ? -EDGE_CHIP_GAP : EDGE_CHIP_GAP;
    }
    x = Math.min(cx + hw, Math.max(cx - hw, x));
    y = Math.min(cy + hh, Math.max(cy - hh, y));
    out.push({ key: t.key, x, y, angle: Math.atan2(dy, dx) });
  }
  return out;
}
