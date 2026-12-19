// TRAVEL MAP LABELS (owner 4 Dec: "Your land" sat inside "Your tavern" on a phone). Pure px placement, no DOM: game/travelMap3d.ts
// measures the words and applies the boxes. Each word tries below its pin, then above, right, left; it is clamped inside the board and
// never overlaps a word placed before it or another pin's dot. A word that fits nowhere is hidden (the list under the board names it).

export interface LabelIn {
  /** Pin centre on the board (px). */
  x: number;
  y: number;
  /** Word size (px). */
  w: number;
  h: number;
}

export interface LabelBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Half the pin dot's box (px) a word keeps clear of; and the gap between pin and word. */
export const TRAVEL_PIN_R = 12;
export const TRAVEL_LABEL_GAP = 2;
/** Tester 19 Dec D ('Town park' sat right under the Castle Square pin): another pin keeps the strip just under its dot clear too (its
 *  tip plus air, px), so a word never reads as the name of the pin above it. */
export const TRAVEL_PIN_TAIL = 16;
/** Free px kept between a word and the board's edge. */
export const TRAVEL_LABEL_EDGE = 3;

const hit = (a: LabelBox, b: LabelBox): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** BIG-ALL-8 THE MAPS: a drawn place picture is bigger than a dot: `r` = half its box, `tail` = the strip kept clear under it,
 *  `extra` = more boxes no word may cover (the 'you are here' doll). Absent = the old dot sizes. */
export interface LabelRoom {
  r?: number;
  tail?: number;
  extra?: readonly LabelBox[];
  /** A word first tries spots clear of its OWN picture too (a word clamped onto its drawing at the board's edge); only then on it. */
  self?: boolean;
}

/** Boxes in input order; null = hidden. Earlier inputs win a shared spot (put the important ones first). */
export function placeTravelLabels(pins: readonly LabelIn[], board: { w: number; h: number }, room: LabelRoom = {}): (LabelBox | null)[] {
  const r = room.r ?? TRAVEL_PIN_R;
  const tail = room.tail ?? TRAVEL_PIN_TAIL;
  const dots: LabelBox[] = pins.map((p) => ({ x: p.x - r, y: p.y - r, w: r * 2, h: r * 2 + tail }));
  const extra = room.extra ?? [];
  const placed: LabelBox[] = [];
  const e = TRAVEL_LABEL_EDGE;
  return pins.map((p, i) => {
    const w = Math.min(p.w, board.w - 2 * e);
    const d = r + TRAVEL_LABEL_GAP;
    const tries: [number, number][] = [
      [p.x - w / 2, p.y + d],
      [p.x - w / 2, p.y - d - p.h],
      [p.x + d, p.y - p.h / 2],
      [p.x - d - w, p.y - p.h / 2],
    ];
    const own: LabelBox = { x: p.x - r + 4, y: p.y - r + 4, w: 2 * r - 8, h: 2 * r - 8 };
    for (const selfClear of room.self ? [true, false] : [false]) {
      for (const [tx, ty] of tries) {
        const box = { x: Math.round(Math.max(e, Math.min(board.w - e - w, tx))), y: Math.round(Math.max(e, Math.min(board.h - e - p.h, ty))), w, h: p.h };
        if (placed.some((q) => hit(q, box))) continue;
        if (dots.some((q, j) => j !== i && hit(q, box))) continue;
        if (extra.some((q) => hit(q, box))) continue;
        if (selfClear && hit(own, box)) continue;
        placed.push(box);
        return box;
      }
    }
    return null;
  });
}
