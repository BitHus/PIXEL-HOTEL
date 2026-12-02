// ROTATE CONTROL = THE COMPASS (owner 2 Dec, real-phone review: "people turn the world themselves"): the turn-left / turn-right buttons
// are gone; turning is the two-finger twist, PC right-drag and Z / C (core/input.ts). What stays is ONE small compass disc at the right
// edge under the top bar: the needle shows where the back wall is, a tap turns the view back to the first view (resetYaw).
// It only calls the camera's resetYaw (a room rig, a run or the realm camera); no rules here, no loop of its own: tick() runs in the frame loop.
import { el } from '../../ui/dom.ts';
import './rotateControl3d.css';

/** What the control drives: the camera of the room, the crypt, the mine or the realm. */
export interface YawTarget {
  turn(dir: 1 | -1): void;
  spin(dir: -1 | 0 | 1): void;
  resetYaw(): void;
  readonly yaw: number;
}

export interface RotateControl3d {
  /** Frame loop: moves the compass needle (writes only when the yaw changed). */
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

  let shown = Number.NaN;
  return {
    root,
    tick() {
      const y = target().yaw;
      if (Math.abs(y - shown) < 0.002) return;
      shown = y;
      // North = the back wall (-z): on screen it points up at yaw 0 and turns clockwise with the yaw.
      needle.style.transform = `rotate(${y}rad)`;
    },
  };
}
