// STIRRING, close by (24 Dec): while the hand holds the spoon button the stove fills the picture (three/drawn/stoveDraw.ts): the spoon goes round
// with the hold and the dial in the bricks shows the turn and its green part. After letting go it stays a moment for the result. Look only.
import type { Cook, StirGrade } from '@pixel-hotel/shared';
import { setWorldCovered } from '../drawn/cover.ts';
import { closePlace, type Place } from '../drawn/place.ts';
import { dishArt } from '../drawn/dishDraw.ts';
import { drawnWorld } from '../drawn/scene.ts';
import { STOVE_VIEW, StoveDrawing, type StoveLook } from '../drawn/stoveDraw.ts';
import { reducedMotion } from '../kit.ts';
import { STIR_GREEN } from './stirPlan.ts';

const RESULT_MS = 1_000;

export function createStirPicture(ui: HTMLElement) {
  const drawing = new StoveDrawing();
  const pic = drawing.canvas;
  pic.className = 'pour3d-view stir3d-view';
  pic.hidden = true;
  ui.prepend(pic);
  let place: Place | null = null;
  let look: StoveLook | null = null;
  let until = 0;
  const hide = (): void => {
    if (pic.hidden) return;
    pic.hidden = true;
    place = look = null;
    until = 0;
    setWorldCovered('stir', false);
  };
  return {
    /** The hold now: degrees on the dial and how it stands. */
    turn(food: Cook['food'], deg: number, tone: StoveLook['tone']): void {
      until = 0;
      look = { dish: dishArt(food), mode: 'stir', done: 0, turn: deg, green: STIR_GREEN, tone, cook: drawnWorld.cook(), out: drawnWorld.outside() };
      if (!pic.hidden) return;
      place = closePlace(STOVE_VIEW, innerWidth, innerHeight, innerHeight - 150);
      pic.classList.toggle('framed', !place.full);
      pic.style.cssText = `left:${place.x}px;top:${place.y}px;width:${place.w}px;height:${place.h}px`;
      pic.hidden = false;
      setWorldCovered('stir', place.full);
    },
    /** Let go: the dial stays where it is; answers where the grade word goes (null = no picture was up). */
    result(grade: StirGrade): { x: number; y: number } | null {
      if (!look || !place || pic.hidden) return null;
      look.tone = grade === 'good' ? 'good' : grade === 'long' ? 'over' : 'plain';
      until = performance.now() + RESULT_MS;
      return { x: place.x + (512 - place.ux) * place.k, y: place.y + (150 - place.uy) * place.k };
    },
    /** The hand let go and the answer is on its way: hold still. */
    wait(): void {
      if (!pic.hidden) until = performance.now() + RESULT_MS;
    },
    hide,
    update(now = performance.now()): void {
      if (pic.hidden || !look || !place) return;
      if (until && now > until) return hide();
      drawing.draw(look, place, now, reducedMotion());
    },
  };
}
