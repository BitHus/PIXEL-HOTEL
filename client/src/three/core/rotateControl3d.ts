// ROTATE CONTROL = THE COMPASS (owner 2 Dec, real-phone review: "people turn the world themselves"): the turn-left / turn-right buttons
// are gone; turning is the two-finger twist, PC right-drag and Z / C (core/input.ts). What stays is ONE small compass disc at the right
// edge under the top bar: the needle shows where the back wall is, a tap turns the view back to the first view (resetYaw).
// It only calls the camera's resetYaw (a room rig, a run or the realm camera); no rules here, no loop of its own: tick() runs in the frame loop.
import { el } from '../../ui/dom.ts';
import { ISO_YAW0 } from './isoCamera.ts';
import { compassShown, compassStale } from './compassShow.ts';
import './rotateControl3d.css';

/** What the control drives: the camera of the room, the crypt, the mine or the realm. */
export interface YawTarget {
  turn(dir: 1 | -1): void;
  spin(dir: -1 | 0 | 1): void;
  resetYaw(): void;
  readonly yaw: number;
  /** CALM SCREEN 20 DEC: the first view's yaw (none = the usual ISO_YAW0, what a plain reset turns to). */
  readonly homeYaw?: number;
}

export interface RotateControl3d {
  /** Frame loop: moves the compass needle (writes only when the yaw or the place's first view changed). */
  tick(): void;
  root: HTMLElement;
}

export function setupRotateControl3d(ui: HTMLElement, target: () => YawTarget): RotateControl3d {
  const root = el('div', 'rot3d');
  const compass = el('button', 'rot3d-btn rot3d-compass');
  compass.type = 'button';
  const label = 'Compass: tap to turn back to the first view (turn with two fingers, right-drag or Z / C)';
  compass.title = label;
  compass.setAttribute('aria-label', label);
  const needle = el('span', 'rot3d-needle');
  compass.append(needle);
  compass.addEventListener('pointerdown', (e) => e.stopPropagation());
  compass.addEventListener('click', () => target().resetYaw());
  root.append(compass);
  ui.append(root);
  // LF2: the compass is the last disc of the LEFT column: 6 px under the lowest of the player chip, the folded guide (an open guide card
  // counts as its folded 48 px; it lies over the compass for a moment), the letter disc, a first-evening chip and a quest chip there.
  const place = (): void => {
    let bottom = 0;
    for (const sel of ['.hud3d-info', '.g2:not([hidden])', '.letter-env.letter-env-shown', '.sb3-chip:not([hidden])', '.quest-card:not([hidden])']) {
      const box = ui.querySelector<HTMLElement>(sel);
      const r = box?.getBoundingClientRect();
      if (!box || !r || r.width === 0 || r.left > 120 || getComputedStyle(box).visibility === 'hidden') continue;
      const b = box.classList.contains('open') ? r.top + 48 : r.bottom;
      bottom = Math.max(bottom, b);
    }
    const top = bottom > 0 ? `${Math.round(bottom + 6)}px` : '';
    if (root.style.top !== top) root.style.top = top;
  };
  window.setInterval(place, 400);
  window.addEventListener('resize', place);

  let shown: { yaw: number; home: number } | null = null;
  let turned: boolean | null = null;
  return {
    root,
    tick() {
      const t = target();
      const y = t.yaw;
      const home = t.homeYaw ?? ISO_YAW0;
      if (!compassStale(shown, y, home)) return;
      shown = { yaw: y, home };
      // CALM SCREEN 20 DEC: the compass only shows while the view is turned off its first view (a tap there would do nothing).
      const on = compassShown(y, home);
      if (on !== turned) {
        turned = on;
        root.classList.toggle('rot3d-home', !on);
      }
      // North = the back wall (-z): on screen it points up at yaw 0 and turns clockwise with the yaw.
      needle.style.transform = `rotate(${y}rad)`;
    },
  };
}
