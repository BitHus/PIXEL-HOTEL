// The drawn station in its panel (24 Dec): the stove or the brewing corner at work, one canvas each, that keeps moving while the panel is on screen
// and rests when it is not. Shapes: three/drawn/stoveDraw.ts and brewDraw.ts (no three.js in there). Look only.
import type { Cook, MaterialId } from '@pixel-hotel/shared';
import { itemColor } from '../three/core/itemColor.ts';
import { BREW_SHELF, BREW_VIEW, BrewDrawing } from '../three/drawn/brewDraw.ts';
import { panelView } from '../three/drawn/place.ts';
import { dishLook, drawnWorld } from '../three/drawn/scene.ts';
import { STOVE_VIEW, StoveDrawing } from '../three/drawn/stoveDraw.ts';
import { el } from './dom.ts';

export interface StationNow { item: MaterialId; pct: number; ready: boolean }

function picture(paint: (canvas: HTMLCanvasElement) => (k: StationNow, w: number, h: number, now: number, still: boolean) => void): (k: StationNow) => HTMLCanvasElement {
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

export const stationPicture: Record<'stove' | 'barrel', (k: StationNow) => HTMLCanvasElement> = {
  stove: picture((canvas) => {
    const d = new StoveDrawing(canvas);
    return (k, w, h, now, still) => d.draw(
      { ...dishLook(k.item as Cook['food']), mode: k.ready ? 'ready' : 'work', done: k.pct / 100, turn: 0, green: [0, 0], tone: 'plain', cook: drawnWorld.cook(), out: drawnWorld.outside() },
      panelView(STOVE_VIEW, w, h), now, still,
    );
  }),
  barrel: picture((canvas) => {
    const d = new BrewDrawing(canvas);
    return (k, w, h, now, still) => {
      const at = panelView(BREW_VIEW, w, h);
      // Where the drawn shelf is, for the crops that stand on it (activityUi.css .station-crops).
      const stage = canvas.parentElement?.style;
      stage?.setProperty('--shelf-x', `${(BREW_SHELF.x + 20 - at.ux) * at.k}px`);
      stage?.setProperty('--shelf-y', `${(BREW_SHELF.y - at.uy) * at.k}px`);
      d.draw({ drink: itemColor(k.item), done: k.pct / 100, ready: k.ready }, at, now, still);
    };
  }),
};
