// Where a drawn close look lies: the whole screen of a phone, with what matters between the top bar and `bottom`, or a framed picture on a wide
// screen that leaves the room its left side. Pure.
export interface Place {
  /** The picture on screen (CSS px). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Px per unit, and the unit at the picture's top left. */
  k: number;
  ux: number;
  uy: number;
  /** The whole screen (a phone), or a framed picture. */
  full: boolean;
}
export interface Seen { mid: number; wide: number; top: number; foot: number }
export function closePlace(v: Seen, w: number, h: number, bottom: number): Place {
  const full = w < 700;
  const tall = v.foot - v.top;
  if (full) {
    const k = Math.min(w / v.wide, Math.max(120, bottom - 84) / tall);
    return { x: 0, y: 0, w, h, k, ux: v.mid - w / k / 2, uy: v.foot - bottom / k, full };
  }
  const th = Math.round(Math.max(200, Math.min(620, bottom - 84)));
  const tw = Math.round(th * 0.68);
  const k = Math.min(tw / v.wide, (th - 30) / tall);
  return { x: Math.round(Math.min(w - tw - 90, w * 0.72 - tw / 2)), y: bottom - th, w: tw, h: th, k, ux: v.mid - tw / k / 2, uy: v.foot - (th - 34) / k, full };
}
/** The same view in a panel, `w` x `h` px: all of it seen, standing on the foot. */
export function panelView(v: Seen, w: number, h: number): Place {
  const k = Math.min(w / v.wide, h / (v.foot - v.top));
  return { x: 0, y: 0, w, h, k, ux: v.mid - w / k / 2, uy: v.foot - h / k, full: false };
}
/** The head of a panel, `w` x `h` px: the object fills the `left` px at the left, the wall runs on behind the choices at the right. */
export function headView(v: Seen, w: number, h: number, left: number): Place {
  const k = Math.min(left / v.wide, h / (v.foot - v.top));
  return { x: 0, y: 0, w, h, k, ux: v.mid - left / k / 2, uy: v.foot - h / k, full: false };
}
