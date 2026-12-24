// THE FISHING BOX in the game: puts the drawing (fishDraw.ts) on screen while a line is out, feeds it with what the fishing bar shows, and lays the
// bar's own touch targets (the window, the tube, the crank) over the drawn ones (fishDraw.css). Look only.
import { FISH_BAR, FISH_REEL_FULL } from '@pixel-hotel/shared';
import type { FishPicture, FishPictureState } from '../../ui/fishBar.ts';
import { setWorldCovered } from '../drawn/cover.ts';
import { reducedMotion } from '../kit.ts';
import { outsideNow } from './outsideNow.ts';
import { FishDrawing, fishPlace, type FishLook, type FishPlace } from './fishDraw.ts';
import './fishDraw.css';

export interface FishPictureHooks {
  ui: HTMLElement;
  angler(): FishLook['angler'];
  /** Rank and chest colours (null = common). */
  rank(s: FishPictureState): string | null;
  chest(s: FishPictureState): string | null;
}

/** How long the end stays in the picture: the catch leaps into the hands, or the ring closes over the one that got away. */
export const END_MS = { caught: 640, find: 640, away: 900 } as const;

export function createFishPicture(h: FishPictureHooks): FishPicture & {
  /** A press holds the crank (the crank itself, the window, Space or anywhere on the screen). */
  held: boolean;
  /** The framed picture's left edge (CSS px), or null: it fills the screen or is not there. */
  readonly besideX: number | null;
  /** Once a frame. */
  update(): void;
  /** How the line ended: the picture stays a moment. Call it before the bar goes. */
  end(how: keyof typeof END_MS): void;
  /** Gone at once (the room is left, a new cast walks to its spot). */
  drop(): void;
} {
  const drawing = new FishDrawing();
  const pic = drawing.canvas;
  pic.className = 'fish-view';
  pic.hidden = true;
  h.ui.prepend(pic); // under every other part of the HUD
  let look: FishLook | null = null;
  let live = false;
  let endAt = 0;
  let shownAt = 0;
  let cover = false;
  let bar: HTMLElement | null = null;
  let place: FishPlace | null = null;
  const placeNow = (): FishPlace => {
    const p = fishPlace(innerWidth, innerHeight);
    if (place && p.k === place.k && p.w === place.w && p.h === place.h && p.uy === place.uy) return place;
    pic.classList.toggle('framed', !p.full);
    pic.style.cssText = `left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px`;
    // One unit of the drawing, and where its corner lies: the bar's parts are placed with these.
    if (bar) for (const [name, v] of [['--fk', p.k], ['--fx', p.x - p.ux * p.k], ['--fy', p.y - p.uy * p.k], ['--ft', p.full ? 0 : p.y], ['--fl', p.x], ['--fw', p.w]] as const) bar.style.setProperty(name, `${v.toFixed(4)}px`);
    return (place = p);
  };
  const setCover = (on: boolean): void => {
    if (on !== cover) setWorldCovered('fish', (cover = on));
  };
  const drop = (): void => {
    live = false;
    look = null;
    pic.hidden = true;
    setCover(false);
  };
  return {
    held: false,
    get besideX() {
      return live && place && !place.full ? place.x : null;
    },
    live(on, el) {
      bar = el;
      live = on;
      if (!on) return void (look?.end ? 0 : drop());
      drawing.reset();
      this.held = false;
      place = null;
      endAt = 0;
      shownAt = performance.now();
      placeNow();
    },
    show(s) {
      if (!live) return;
      const r = s.reel;
      look = {
        phase: s.phase, nibble: s.nibble, rank: h.rank(s), chest: h.chest(s), tension: s.tension, catching: s.catching, held: false, end: null,
        reel: r ? { fish: r.fishPos / FISH_BAR, box: r.boxPos / FISH_BAR, size: r.boxSize / FISH_BAR, fill: Math.max(0, Math.min(1, r.fill / FISH_REEL_FULL)) } : null,
        angler: look?.angler ?? h.angler(),
        out: look?.out ?? outsideNow(),
      };
    },
    end(how) {
      if (!look || !live) return;
      look = { ...look, reel: null, phase: 'done', tension: 0, catching: false, held: false, end: how };
      endAt = performance.now() + END_MS[how];
      window.setTimeout(() => look?.end && performance.now() >= endAt && drop(), END_MS[how] + 250); // also when the frames stopped (the room was left)
    },
    drop,
    update() {
      if (!look) return;
      const now = performance.now();
      if (look.end && now >= endAt) return drop();
      pic.hidden = false;
      const p = placeNow();
      look.held = this.held && look.phase === 'reel';
      drawing.draw(look, p, now, reducedMotion());
      setCover(p.full && now - shownAt > 200);
    },
  };
}
