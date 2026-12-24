// The drawn station in its panel (24 Dec): the stove, the brewing corner and the forge, waiting or at work, one canvas each, that keeps moving while the panel is on screen
// and rests when it is not. Shapes: three/drawn/stoveDraw.ts, brewDraw.ts and forgeDraw.ts (no three.js in there). Look only.
import type { Cook, MaterialId } from '@pixel-hotel/shared';
import { itemColor } from '../three/core/itemColor.ts';
import { BREW_HEAD, BREW_SHELF, BREW_VIEW, BrewDrawing } from '../three/drawn/brewDraw.ts';
import { FORGE_VIEW, ForgeDrawing } from '../three/drawn/forgeDraw.ts';
import { headView, panelView } from '../three/drawn/place.ts';
import { dishArt } from '../three/drawn/dishDraw.ts';
import { drawnWorld } from '../three/drawn/scene.ts';
import { STOVE_VIEW, StoveDrawing } from '../three/drawn/stoveDraw.ts';
import { el } from './dom.ts';

export interface StationNow { item: MaterialId | null; pct: number; ready: boolean }
type Frame = (k: StationNow, w: number, h: number, now: number, still: boolean) => void;

function picture(paint: (canvas: HTMLCanvasElement) => Frame): (k: StationNow) => HTMLCanvasElement {
  let canvas: HTMLCanvasElement | null = null;
  let look: StationNow;
  return (k) => {
    look = k;
    if (canvas) return canvas;
    canvas = el('canvas', 'station-view');
    if (typeof IntersectionObserver === 'undefined') return canvas;
    const c = canvas;
    const draw = paint(c);
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0;
    const frame = (now: number): void => {
      raf = requestAnimationFrame(frame);
      if (c.clientWidth > 0) draw(look, c.clientWidth, c.clientHeight, now, calm.matches);
    };
    new IntersectionObserver((seen) => {
      cancelAnimationFrame(raf);
      if (seen.at(-1)!.isIntersecting) raf = requestAnimationFrame(frame);
    }).observe(c);
    return c;
  };
}

const modeOf = (k: StationNow): 'idle' | 'work' | 'ready' => (k.item === null ? 'idle' : k.ready ? 'ready' : 'work');
/** Beside a waiting station the panel's first choices need this much room (activityUi.css .station-side). */
const SIDE_PX = 188;
const leftOf = (w: number): number => Math.max(92, Math.min(150, w - SIDE_PX));

/** `head` = the picture behind the first choices of a waiting station: its object stands at the left. */
const stove = (head: boolean) => picture((canvas) => {
  const d = new StoveDrawing(canvas);
  return (k, w, h, now, still) => d.draw(
    { dish: k.item === null ? null : dishArt(k.item as Cook['food']), bare: head, mode: modeOf(k), done: k.pct / 100, turn: 0, green: [0, 0], tone: 'plain', cook: drawnWorld.cook(), out: drawnWorld.outside() },
    head ? headView(STOVE_VIEW, w, h, leftOf(w)) : panelView(STOVE_VIEW, w, h), now, still,
  );
});
const barrel = (head: boolean) => picture((canvas) => {
  const d = new BrewDrawing(canvas);
  return (k, w, h, now, still) => {
    const at = head ? headView(BREW_HEAD, w, h, leftOf(w)) : panelView(BREW_VIEW, w, h);
    if (!head) {
      // Where the drawn shelf is, for the crops that stand on it (activityUi.css .station-crops).
      const stage = canvas.parentElement?.style;
      stage?.setProperty('--shelf-x', `${(BREW_SHELF.x + 20 - at.ux) * at.k}px`);
      stage?.setProperty('--shelf-y', `${(BREW_SHELF.y - at.uy) * at.k}px`);
    }
    d.draw({ drink: k.item === null ? '#000000' : itemColor(k.item), mode: modeOf(k), done: k.pct / 100, alone: head, brewer: drawnWorld.cook(), out: drawnWorld.outside() }, at, now, still);
  };
});
/** What the smith last made (forgeMade); it stands on the anvil until the panel is left. */
let made: { url: string; at: number } | null = null;
const forge = picture((canvas) => {
  const d = new ForgeDrawing(canvas);
  return (_, w, h, now, still) => d.draw({ smith: drawnWorld.cook(), made: made?.url ?? null, since: made ? now - made.at : 0 }, panelView(FORGE_VIEW, w, h), now, still);
});
/** The bar or tool that was just made: the smith heats, strikes and shows it. null = waiting again. */
export function forgeMade(url: string | null): void {
  made = url === null ? null : { url, at: performance.now() };
}
export const stationPicture = { stove: stove(false), barrel: barrel(false), forge };
export const headPicture = { stove: stove(true), barrel: barrel(true) };
