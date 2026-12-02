// ROTATE CONTROL (owner 2 Dec, FREE ROTATION: "rotating must be in, you cannot build without it"): a small Lantern Dark pill at the right edge,
// below the top bar: turn left, a COMPASS (the needle shows where the back wall is; a tap resets the view), turn right. Three 44 px discs. A tap turns
// one step (a free step, or a quarter with 'Snap to quarters'), a hold spins steadily and eases out; the two-finger twist and the keys do the same.
// It only calls the camera's turn / spin / resetYaw (a room rig, a run or the realm camera); no rules here, no loop of its own: tick() runs in the frame loop.
import { el } from '../../ui/dom.ts';
import './rotateControl3d.css';

/** What the control drives: the camera of the room, the crypt, the mine or the realm. */
export interface YawTarget {
  turn(dir: 1 | -1): void;
  spin(dir: -1 | 0 | 1): void;
  resetYaw(): void;
  readonly yaw: number;
}

/** A held button goes from one step to a steady spin after this long (ms); the same as the turn keys (input.ts). */
const SPIN_AFTER_MS = 350;
const SVG = 'http://www.w3.org/2000/svg';

function arrow(dir: -1 | 1): SVGSVGElement {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(SVG, 'path');
  // A circular arrow: an arc nearly all the way round with a head; mirrored for the other way.
  p.setAttribute('d', 'M18.5 12a6.5 6.5 0 1 1-2.1-4.8M18.8 4.6v4.4h-4.4');
  p.setAttribute('fill', 'none');
  p.setAttribute('stroke', 'currentColor');
  p.setAttribute('stroke-width', '2.2');
  p.setAttribute('stroke-linecap', 'round');
  p.setAttribute('stroke-linejoin', 'round');
  if (dir === -1) p.setAttribute('transform', 'translate(24 0) scale(-1 1)');
  s.append(p);
  return s;
}

export interface RotateControl3d {
  /** Frame loop: moves the compass needle (writes only when the yaw changed). */
  tick(): void;
  root: HTMLElement;
}

export function setupRotateControl3d(ui: HTMLElement, target: () => YawTarget): RotateControl3d {
  const root = el('div', 'rot3d');
  const make = (cls: string, label: string): HTMLButtonElement => {
    const b = el('button', `rot3d-btn ${cls}`);
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    return b;
  };
  const left = make('rot3d-left', 'Turn the room left (Z); hold to keep turning');
  const right = make('rot3d-right', 'Turn the room right (C); hold to keep turning');
  const compass = make('rot3d-compass', 'Compass: tap to turn back to the first view');
  left.append(arrow(-1));
  right.append(arrow(1));
  const needle = el('span', 'rot3d-needle');
  compass.append(needle);

  let timer = 0;
  let spinning = false;
  let held: HTMLButtonElement | null = null;
  const stop = (): void => {
    window.clearTimeout(timer);
    if (spinning) target().spin(0);
    spinning = false;
    held = null;
  };
  const hold = (b: HTMLButtonElement, dir: 1 | -1): void => {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      b.setPointerCapture?.(e.pointerId);
      stop();
      held = b;
      target().turn(dir);
      timer = window.setTimeout(() => {
        if (held !== b) return;
        spinning = true;
        target().spin(dir);
      }, SPIN_AFTER_MS);
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(t, stop);
  };
  hold(left, -1);
  hold(right, 1);
  compass.addEventListener('pointerdown', (e) => e.stopPropagation());
  compass.addEventListener('click', () => target().resetYaw());
  // The window lost focus mid-hold: nothing keeps spinning.
  window.addEventListener('blur', stop);

  root.append(left, compass, right);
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
