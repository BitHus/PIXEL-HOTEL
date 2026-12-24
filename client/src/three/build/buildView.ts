// MOVING THE VIEW WHILE BUILDING (owner 24 Dec, on his phone: "I first have to leave build mode to drag to the right"). Pure decisions, no DOM.
// One finger: a drag moves the VIEW, unless it starts on the piece in your hand (the ghost, or the selected piece), or a placed piece was held
// HOLD_GRAB_MS first (a tick answers). Before, any drag that began on furniture picked it up, and a finger that rested 300 ms did nothing.
// A mouse has other buttons for the view (right, middle, SHIFT) and WASD, so it still drags a placed piece at once.
// A piece dragged to the screen edge scrolls the view along (edgeScroll); WASD / arrows move the view (viewKeysScroll).

/** A finger that rests this long (ms) on a placed piece picks it up. */
export const HOLD_GRAB_MS = 300;

export interface DragStart {
  /** What the press went down on: the ghost being placed, the piece whose menu is open, or another placed piece. */
  on: 'ghost' | 'selected' | 'piece';
  mouse: boolean;
  /** How long (ms) the press rested before it began to move. */
  restedMs: number;
}

/** What a drag that starts here moves: the piece or the view. */
export function dragMoves(d: DragStart): 'piece' | 'view' {
  return d.on !== 'piece' || d.mouse || d.restedMs >= HOLD_GRAB_MS ? 'piece' : 'view';
}

/** The edge bands (CSS px) where a dragged piece scrolls the view: the top bar and the docked place bar make theirs deeper. */
export const EDGE = { left: 52, right: 52, top: 96, bottom: 116 } as const;
/** The scroll at the very edge (CSS px per second); it grows from 0 at the band's inner side. Gentle: 560 ran off the tavern in a second (24 Dec). */
export const EDGE_PX_S = 240;
/** The finger must have moved this far toward an edge first, so a piece picked up beside the edge does not run off. */
export const EDGE_TOWARD_PX = 12;

interface Pt {
  x: number;
  y: number;
}

/** How fast (CSS px per second) the FLOOR moves on screen for a piece dragged from `from` to `at`: at the right edge it moves left. */
export function edgeScroll(from: Pt, at: Pt, w: number, h: number): Pt {
  const axis = (f: number, p: number, size: number, lo: number, hi: number): number => {
    if (p < lo && f - p >= EDGE_TOWARD_PX) return Math.min(1, (lo - p) / lo) * EDGE_PX_S;
    if (p > size - hi && p - f >= EDGE_TOWARD_PX) return -Math.min(1, (p - (size - hi)) / hi) * EDGE_PX_S;
    return 0;
  };
  return { x: axis(from.x, at.x, w, EDGE.left, EDGE.right), y: axis(from.y, at.y, h, EDGE.top, EDGE.bottom) };
}

/** The scroll goes on only while there is room this far (CSS px) past the finger. */
export const EDGE_AHEAD_PX = 28;

/** The edge scroll stops where the room ends under the finger: there is nothing to put the piece on past it. `inRoom` = this screen point shows room. */
export function keepRoom(v: Pt, at: Pt, inRoom: (p: Pt) => boolean): Pt {
  return {
    x: v.x !== 0 && inRoom({ x: at.x - Math.sign(v.x) * EDGE_AHEAD_PX, y: at.y }) ? v.x : 0,
    y: v.y !== 0 && inRoom({ x: at.x, y: at.y - Math.sign(v.y) * EDGE_AHEAD_PX }) ? v.y : 0,
  };
}

/** The scroll stops on an axis before it would push the piece itself off the screen (a wall that ended: the finger goes on, the piece stays). */
export function keepPiece(v: Pt, piece: Pt, w: number, h: number): Pt {
  const axis = (s: number, p: number, size: number, lo: number, hi: number): number => ((s < 0 && p < lo) || (s > 0 && p > size - hi) ? 0 : s);
  return { x: axis(v.x, piece.x, w, EDGE.left * 1.5, EDGE.right * 1.5), y: axis(v.y, piece.y, h, EDGE.top * 1.5, EDGE.bottom * 1.5) };
}

/** WASD / arrows in build mode: the view goes that way at this speed (CSS px per second), eased in and out over about KEY_EASE_S. */
export const KEY_PX_S = 620;
export const KEY_EASE_S = 0.08;

/** One frame of the key scroll: `vel` eases to the held direction (x right, y down); the floor moves against it. */
export function viewKeysScroll(vel: Pt, dir: Pt, dtS: number): Pt {
  const k = 1 - Math.exp(-dtS / KEY_EASE_S);
  const ease = (v: number, d: number): number => {
    const goal = d === 0 ? 0 : -d * KEY_PX_S;
    const n = v + (goal - v) * k;
    return goal === 0 && Math.abs(n) < 4 ? 0 : n;
  };
  return { x: ease(vel.x, dir.x), y: ease(vel.y, dir.y) };
}
