// VOXEL PROTOTYPE touch HUD (HTML): the floating stick (and its faint resting ring), the big round ACTION button and the small
// "Move with" toggle. Buttons use pointer events: a second finger never fires 'click', and Action must work while the stick is held.
import type { Screen } from '../three/core/input.ts';
import { MOVE_MODES, type MoveMode } from './fingers.ts';

const MODE_LABEL: Readonly<Record<MoveMode, string>> = { joystick: 'Joystick', tap: 'Tap', both: 'Both' };

export interface TouchUi {
  stick(view: { base: Screen; thumb: Screen } | null): void;
  /** The resting ring shows where the thumb goes (only when the stick is on, on a touch screen). */
  rest(show: boolean): void;
  showAction(show: boolean): void;
  /** What Action does now; ready = there is a target. */
  action(label: 'Punch' | 'Place', ready: boolean): void;
  mode(m: MoveMode): void;
  /** Lets go of a held Action button. */
  release(): void;
}

export function createTouchUi(root: HTMLElement, hooks: { action(down: boolean): void; pickMode(m: MoveMode): void }): TouchUi {
  const div = (cls: string): HTMLDivElement => {
    const d = document.createElement('div');
    d.className = cls;
    return d;
  };
  const rest = div('vx-stick-rest');
  const baseEl = div('vx-stick-base');
  const thumbEl = div('vx-stick-thumb');
  baseEl.hidden = thumbEl.hidden = true;

  const act = document.createElement('button');
  act.type = 'button';
  act.className = 'vx-action';
  let finger: number | null = null;
  const release = (): void => {
    if (finger === null) return;
    finger = null;
    act.classList.remove('vx-down');
    hooks.action(false);
  };
  act.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (finger !== null) return;
    finger = e.pointerId;
    try {
      act.setPointerCapture(e.pointerId);
    } catch {
      // A pointer that is already gone cannot be captured.
    }
    act.classList.add('vx-down');
    hooks.action(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) act.addEventListener(type, (e) => e.pointerId === finger && release());

  const bar = div('vx-move');
  const title = document.createElement('span');
  title.textContent = 'Move with';
  bar.append(title);
  const buttons = MOVE_MODES.map((m) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = MODE_LABEL[m];
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      hooks.pickMode(m);
    });
    // detail 0 = a click from the keyboard.
    b.addEventListener('click', (e) => e.detail === 0 && hooks.pickMode(m));
    bar.append(b);
    return [m, b] as const;
  });

  root.append(rest, baseEl, thumbEl, act, bar);
  const put = (el: HTMLElement, p: Screen): void => {
    el.style.transform = `translate(${p.x}px, ${p.y}px)`;
  };
  let restWanted = false;
  let shown = '';
  return {
    stick(view) {
      baseEl.hidden = thumbEl.hidden = !view;
      rest.hidden = !!view || !restWanted;
      if (!view) return;
      put(baseEl, view.base);
      put(thumbEl, view.thumb);
    },
    rest(show) {
      restWanted = show;
      rest.hidden = !show || !baseEl.hidden;
    },
    showAction(show) {
      act.hidden = !show;
    },
    action(label, ready) {
      const key = `${label}${ready}`;
      if (key === shown) return;
      shown = key;
      act.textContent = label;
      act.classList.toggle('vx-idle', !ready);
    },
    mode(m) {
      for (const [k, b] of buttons) {
        b.classList.toggle('vx-on', k === m);
        b.setAttribute('aria-pressed', String(k === m));
      }
    },
    release,
  };
}
