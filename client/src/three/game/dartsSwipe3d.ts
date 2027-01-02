// DARTS 2.0 (ROADMAP 2.16d): press on a dartboard and drag. The finger direction aims, the drag length sets the power (sweet spot 0.7),
// an aim line + a power bar show it while dragging (mouse works too); release throws. A press that never drags (under DART_SWIPE_MIN_PX)
// keeps the old one-tap throw (`tapFallback`). A second finger on the world = the two-finger camera, no throw (28 Dec).
// Rules: shared/src/dartsAim.ts (gesture) + pastimes.ts throwDartsAimed. No rules here.
import type * as THREE from 'three';
import { swipeToDart, type DartSwipe, type FurnitureItem } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import './dartsSwipe3d.css';

export interface DartsSwipe3dHooks {
  ui: HTMLElement;
  /** The game's pick ray at a screen point. */
  rayAt(s: { x: number; y: number }): THREE.Raycaster;
  /** The furniture under a ray (RoomView3d.pick). */
  pick(ray: THREE.Raycaster): FurnitureItem | null;
  /** True when the piece is a dartboard. */
  isBoard(item: FurnitureItem): boolean;
  /** Nothing else owns the screen: room in play mode, no panel, menu, build or paint. */
  free(): boolean;
  /** A completed swipe on a board. */
  throwAimed(item: FurnitureItem, swipe: DartSwipe): void;
  /** No swipe: the old one-tap throw. */
  tapFallback(item: FurnitureItem): void;
  /** Dragged and brought back: no throw. */
  cancelled(): void;
}

export function setupDartsSwipe3d(h: DartsSwipe3dHooks): void {
  let id = -1;
  let last: PointerEvent | null = null;
  /** The first finger is being handed to the camera. */
  let passing = false;
  let item: FurnitureItem | null = null;
  let x0 = 0;
  let y0 = 0;
  let root: HTMLElement | null = null;
  let line: SVGLineElement | null = null;
  let fill: HTMLElement | null = null;
  let bar: HTMLElement | null = null;

  const clear = (): void => {
    root?.remove();
    root = line = fill = bar = null;
    id = -1;
    item = null;
  };

  const draw = (x: number, y: number): void => {
    const s = swipeToDart(x - x0, y - y0);
    if (!s) {
      if (root) root.hidden = true;
      return;
    }
    if (!root) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      svg.append(line);
      fill = el('div', 'fill');
      const track = el('div', 'track');
      track.append(fill, el('div', 'mark'));
      bar = el('div', 'dart-power');
      bar.append(track);
      root = el('div', 'dart-aim');
      root.append(svg, bar);
      h.ui.append(root);
    }
    root.hidden = false;
    line!.setAttribute('x1', String(x0));
    line!.setAttribute('y1', String(y0));
    line!.setAttribute('x2', String(x));
    line!.setAttribute('y2', String(y));
    root.classList.toggle('sweet', s.sweet);
    fill!.style.height = `${Math.round(s.power * 100)}%`;
    // The bar sits beside the press point, inside the screen.
    bar!.style.left = `${Math.max(8, Math.min(innerWidth - 52, x0 + 24))}px`;
    bar!.style.top = `${Math.max(8, Math.min(innerHeight - 148, y0 - 70))}px`;
  };

  // Capture on the window: a press on a free dartboard is ours; every other press goes on untouched.
  addEventListener(
    'pointerdown',
    (e) => {
      if (passing) return;
      if (id >= 0 && e.pointerId !== id && last && e.target instanceof HTMLCanvasElement) {
        // The world never heard of the first finger: it hears it now, where it is, and then this one.
        const { pointerId, pointerType, isPrimary, clientX, clientY } = last;
        clear();
        passing = true;
        e.target.dispatchEvent(new PointerEvent('pointerdown', { pointerId, pointerType, isPrimary, clientX, clientY, button: 0, buttons: 1, bubbles: true, cancelable: true }));
        passing = false;
        return;
      }
      // A first touch outside the board is already with the camera.
      if (e.pointerType === 'touch' && !e.isPrimary) return;
      if (id >= 0 || (e.pointerType === 'mouse' && e.button !== 0) || !h.free()) return;
      if (!(e.target instanceof HTMLCanvasElement)) return;
      const at = { x: e.clientX, y: e.clientY };
      const hit = h.pick(h.rayAt(at));
      if (!hit || !h.isBoard(hit)) return;
      id = e.pointerId;
      last = e;
      item = hit;
      x0 = at.x;
      y0 = at.y;
      e.stopImmediatePropagation();
    },
    { capture: true },
  );
  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerId !== id) return;
      last = e;
      draw(e.clientX, e.clientY);
    },
    { capture: true },
  );
  const end = (e: PointerEvent, cancelled: boolean): void => {
    if (e.pointerId !== id || !item) return;
    const hit = item;
    const swipe = swipeToDart(e.clientX - x0, e.clientY - y0);
    const dragged = root !== null;
    clear();
    if (cancelled) return;
    if (swipe) h.throwAimed(hit, swipe);
    else if (dragged) h.cancelled();
    else h.tapFallback(hit);
  };
  addEventListener('pointerup', (e) => end(e, false), { capture: true });
  addEventListener('pointercancel', (e) => end(e, true), { capture: true });
}
