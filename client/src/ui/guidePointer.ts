// ONBOARD-1: the pointer of the first-steps guide. GUIDE PULSE (owner 9 Dec, ui/guideGlow.css): ONE signal at a time: a button or card
// glows ITSELF (class guide-self, following its own shape, no frame laid over it); a world point gets a soft round ring (no arrow); a target
// off screen gets the edge arrow alone.
// It only draws; game/guideWorld.ts says where. It never takes the pointer (CSS pointer-events none) and goes calm under Reduce effects.

import type { Point } from '@pixel-hotel/shared';
import { el } from './dom.ts';
import './guide.css';
import './guideGlow.css';

/** Ring size around a target box: the box plus 8 px, at least 44 (touch size), at most 120 so a wide panel card stays a frame, not a wall. */
export function ringSize(w: number, h: number): { w: number; h: number } {
  const s = (n: number): number => Math.round(Math.min(120, Math.max(44, n + 8)) / 2) * 2;
  return { w: s(w), h: s(h) };
}

/** The HUD bands (css px) a world target hides under: the top bar and the bottom hotbar (edgeOff). */
const EDGE_TOP = 40;
const EDGE_BOTTOM = 60;
/**
 * OW-1: where the small edge arrow sits (its centre, css px): EDGE_SIDE from the left / right edge (the 28 px disc + a small gap), never
 * above EDGE_CLAMP_TOP (top bar + guide pill) or below h - EDGE_CLAMP_BOTTOM (order strip + hotbar). The old 56 px margin put it over the bar.
 */
export const EDGE_SIDE = 22;
export const EDGE_CLAMP_TOP = 118;
export const EDGE_CLAMP_BOTTOM = 150;

/** A HUD box (layer px) the edge arrow keeps off. */
export interface EdgeBox {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Half the edge arrow's disc (28 px) for the keep-off test. */
const EDGE_HALF = 14;

/** OW-1: the edge arrow's spot inside the layer (w x h) for a target p off screen, and its turn (deg; 0 = pointing down) toward p. */
export function edgeSpot(p: Point, w: number, h: number, avoid: readonly EdgeBox[] = [], clampTop = EDGE_CLAMP_TOP): { x: number; y: number; rot: number } {
  let x = Math.min(Math.max(p.x, EDGE_SIDE), Math.max(EDGE_SIDE, w - EDGE_SIDE));
  const top = Math.min(clampTop, h / 2);
  const y = Math.min(Math.max(p.y, top), Math.max(top, h - EDGE_CLAMP_BOTTOM));
  // T14-4 (tester 14 Dec): the arrow sat on the right button column (over Catalog, later Build): a spot inside a HUD box steps beside it,
  // toward the middle of the screen, and still points the way.
  for (const b of avoid) {
    if (x + EDGE_HALF <= b.x || x - EDGE_HALF >= b.x + b.w || y + EDGE_HALF <= b.y || y - EDGE_HALF >= b.y + b.h) continue;
    x = b.x + b.w / 2 >= w / 2 ? b.x - EDGE_HALF - 4 : b.x + b.w + EDGE_HALF + 4;
  }
  const rot = (Math.atan2(-(p.x - x), p.y - y) * 180) / Math.PI;
  return { x, y, rot };
}

/**
 * SQ2 (FIXLIST tester day 1 #1, #3): a world target counts as OFF screen (the edge arrow points the way) when it lies outside the screen
 * OR under the top bar band (EDGE_TOP) or the bottom HUD band (EDGE_BOTTOM): a ring hidden under the HUD helped nobody. w, h = the layer.
 */
export function edgeOff(p: Point, w: number, h: number): boolean {
  return w > 0 && h > 0 && (p.x < 0 || p.x > w || p.y < EDGE_TOP || p.y > h - EDGE_BOTTOM);
}

export interface GuidePointer {
  /** A point in the UI layer's own pixels (null = hide). */
  place(p: Point | null): void;
  /** The pointer sits over the centre of a button or other element (null = hide). */
  placeOn(target: HTMLElement | null): void;
  readonly visible: boolean;
}

/** avoid (T14-4): HUD boxes in the layer's px that the edge arrow steps beside (the 3D right button column); absent = none (2D). */
export function createGuidePointer(parent: HTMLElement, calm: () => boolean, avoid?: () => readonly EdgeBox[], onEdgeTap?: () => void, clampTop?: () => number): GuidePointer {
  const root = el('div', 'guide-pointer');
  root.setAttribute('aria-hidden', 'true');
  // T15D-1: the EDGE arrow is tappable (onEdgeTap): a 44 px hit box over it, live only while the arrow sits at the edge; a tap there never
  // falls through to the room (the tester's tap on the arrow opened the serving hatch behind it).
  const hit = onEdgeTap ? el('button', 'guide-edge-hit') : null;
  if (hit) {
    hit.type = 'button';
    hit.setAttribute('aria-label', 'Show the way');
    Object.assign(hit.style, { position: 'absolute', left: '-22px', top: '-22px', width: '44px', height: '44px', padding: '0', border: '0', background: 'transparent', pointerEvents: 'none', touchAction: 'none' });
    const stop = (e: Event): void => e.stopPropagation();
    hit.addEventListener('pointerdown', stop);
    hit.addEventListener('pointerup', stop);
    hit.addEventListener('click', (e) => {
      e.stopPropagation();
      if (edge && shown) onEdgeTap?.();
    });
  }
  // GUIDE PULSE (9 Dec): a soft ROUND ring for a world point only (the R16 square corner brackets are gone from the guide).
  const ring = el('div', 'guide-ring');
  const hand = el('div', 'guide-hand');
  // A1c: the arrow is a small inline SVG (outline + fill), not CSS border triangles. R16: cream fill, tan shade on the right, stepped tip; no yellow.
  hand.innerHTML = '<svg viewBox="-1 -1 17 20" width="16" height="20" shape-rendering="crispEdges" aria-hidden="true"><path d="M4 0H11V8H15V10H13V12H11V14H10V16H9V18H6V16H5V14H4V12H2V10H0V8H4Z" fill="#2ce8f5" stroke="#262b44" stroke-width="2" stroke-linejoin="miter"/><rect x="8" y="1" width="3" height="8" fill="#ffffff"/></svg>';
  root.append(ring, hand);
  if (hit) root.append(hit);
  parent.appendChild(root);
  let shown = false;
  let lx = Number.NaN;
  let ly = Number.NaN;
  let lrot = Number.NaN;
  let edge = false;
  let scrolled: HTMLElement | null = null;
  let lsize = '';
  let flip = false;
  /** The control that glows itself (placeOn), null = none. */
  let marked: HTMLElement | null = null;
  const mark = (t: HTMLElement | null): void => {
    if (t !== marked) {
      marked?.classList.remove('guide-self', 'guide-self-calm');
      t?.classList.add('guide-self');
      marked = t;
    }
    marked?.classList.toggle('guide-self-calm', calm());
  };
  const set = (p: Point | null, size?: { w: number; h: number }): void => {
    if (p === null || !Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      if (shown) {
        root.classList.remove('on');
        shown = false;
        if (hit) hit.style.pointerEvents = 'none';
        edge = false;
        root.classList.remove('edge');
      }
      return;
    }
    // A1d: whole DEVICE pixels (not CSS px) and never outside the layer, so the ring cannot slide off a phone edge.
    const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    // RUN 12: a target OFF the screen (the camera lock centres the avatar, the bar can lie left of the view): no ring half cut off, an arrow at the edge pointing the way.
    // placeOn (a HUD button) may sit in the HUD bands: only a world point (place) is tested against them.
    const off = size ? w > 0 && h > 0 && (p.x < 0 || p.x > w || p.y < 0 || p.y > h) : edgeOff(p, w, h);
    let px = p.x;
    let py = p.y;
    let rot = 0;
    if (off) {
      // The arrow normally points DOWN (0 deg); it turns to point from the clamped spot toward the real target.
      ({ x: px, y: py, rot } = edgeSpot(p, w, h, avoid?.() ?? [], clampTop?.()));
    }
    if (off !== edge) {
      root.classList.toggle('edge', off);
      edge = off;
      if (hit) hit.style.pointerEvents = off ? 'auto' : 'none';
    }
    if (rot !== lrot) {
      root.style.setProperty('--edge-rot', `${Math.round(rot)}deg`);
      lrot = rot;
    }
    const x = Math.round(Math.min(Math.max(px, 0), w > 0 ? w : px) * dpr) / dpr;
    const y = Math.round(Math.min(Math.max(py, 0), h > 0 ? h : py) * dpr) / dpr;
    if (x !== lx || y !== ly) {
      root.style.transform = `translate(${x}px, ${y}px)`;
      lx = x;
      ly = y;
    }
    const sz = size ?? { w: 44, h: 44 };
    const key = `${sz.w}x${sz.h}`;
    if (key !== lsize) {
      root.style.setProperty('--hl-w', `${sz.w}px`);
      root.style.setProperty('--hl-h', `${sz.h}px`);
      ring.style.setProperty('--hl-w', `${sz.w}px`);
      ring.style.setProperty('--hl-h', `${sz.h}px`);
      lsize = key;
    }
    // Near the top edge the arrow would leave the screen: it flips under the ring and points up.
    const wantFlip = !off && y < sz.h / 2 + 40;
    if (wantFlip !== flip) {
      root.classList.toggle('flip', wantFlip);
      flip = wantFlip;
    }
    root.classList.toggle('calm', calm());
    if (!shown) {
      root.classList.add('on');
      shown = true;
    }
  };
  return {
    place(p) {
      mark(null);
      set(p);
    },
    placeOn(t) {
      if (!t || t.offsetParent === null) {
        mark(null);
        return set(null);
      }
      const r = t.getBoundingClientRect();
      const o = parent.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) {
        mark(null);
        return set(null);
      }
      // RUN 12: a card scrolled out of its panel list (the wall step pointed at the screen bottom): scroll it into view once per target.
      if (scrolled !== t) {
        scrolled = t;
        if (t.closest('.panel-body, .card-grid')) t.scrollIntoView({ block: 'nearest' });
      }
      // A1d: the exact centre of the button's own box (the old +8 px pushed the ring off it), measured against the layer's inner box (border and CSS scale included).
      const sx = parent.offsetWidth > 0 ? o.width / parent.offsetWidth : 1;
      const sy = parent.offsetHeight > 0 ? o.height / parent.offsetHeight : 1;
      const at = { x: (r.left - o.left - parent.clientLeft * sx + r.width / 2) / (sx || 1), y: (r.top - o.top - parent.clientTop * sy + r.height / 2) / (sy || 1) };
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      // On screen: the control glows itself (guideGlow.css), nothing is drawn over it. Off screen: the edge arrow alone points the way.
      if (w > 0 && h > 0 && (at.x < 0 || at.x > w || at.y < 0 || at.y > h)) {
        mark(null);
        return set(at, ringSize(r.width / (sx || 1), r.height / (sy || 1)));
      }
      mark(t);
      set(null);
    },
    get visible() {
      return shown || marked !== null;
    },
  };
}
