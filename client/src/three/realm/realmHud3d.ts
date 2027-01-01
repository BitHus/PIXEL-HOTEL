// REALM HUD (B1 S3): the ACTION button (Punch / Place / Plant, on the one highlighted target; holding repeats; PC: E or F held) and the
// JUMP button (PC: Space): the shared hand button and second button (core/handButton3d.ts); the body class that hides the room-only HUD. The
// stick is core/stick3d.ts (left thumb). Draw + input only.
import './realm3d.css';
import { actionKey, el } from '../../ui/dom.ts';
import { handFace, secondFace } from '../core/handButton3d.ts';

export interface RealmHudHooks {
  /** The Action button (or E / F) went down (true) or up (false). */
  action(down: boolean): void;
  /** Space reels and R casts again while fishing on the land. */
  holdingRod(): boolean;
  jump(): void;
  rotateRoof(): void;
}

export interface RealmHud3d {
  show(on: boolean): void;
  /** The Action label ('Punch', 'Place', 'Plant') and whether there is a target. */
  label(text: string, has: boolean, roofFacing?: number, fist?: boolean): void;
  /** ?stats: the realm numbers (draw calls, chunk rebuild ms); null hides them. */
  stats(text: string | null): void;
}

const typing = (e: KeyboardEvent): boolean => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
};

export function createRealmHud3d(ui: HTMLElement, h: RealmHudHooks): RealmHud3d {
  const wrap = el('div', 'hb3d rl3d');
  wrap.hidden = true;
  const act = el('button', 'fb3d-btn rl3d-act');
  act.type = 'button';
  act.title = 'Act on the yellow block (hold to repeat) [E]';
  const face = handFace(act, 'Punch');
  act.append(el('span', 'key-hint', 'E'));
  const jump = el('button', 'fb3d-btn rl3d-jump');
  secondFace(jump, 'jump', 'Jump');
  jump.type = 'button';
  jump.title = 'Jump [Space]';
  const turn = el('button', 'hb3d-extra rl3d-roof-turn');
  turn.type = 'button';
  turn.hidden = true;
  const rise = el('span', 'rl3d-rise');
  turn.append(el('span', '', 'Turn'), rise);
  turn.addEventListener('click', () => h.rotateRoof());
  wrap.append(turn, jump, act);
  let shownFacing: number | undefined;
  const statsEl = el('div', 'rl3d-stats');
  statsEl.hidden = true;
  ui.append(wrap, statsEl);

  let on = false;
  let down: number | null = null;
  let keyDown = false;
  const up = (): void => {
    if (down === null) return;
    down = null;
    act.classList.remove('down');
    h.action(false);
  };
  act.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (down !== null) return; // a second finger: the first one keeps the button
    try {
      act.setPointerCapture?.(e.pointerId);
    } catch {
      // A pointer the browser no longer tracks: the button still works, it just does not capture.
    }
    down = e.pointerId;
    act.classList.add('down');
    h.action(true);
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) act.addEventListener(t, (e) => {
    if (e.pointerId === down) up();
  });
  jump.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    h.jump();
  });
  addEventListener('keydown', (e) => {
    if (!on || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    if ((e.key.toLowerCase() === 'r' || e.code === 'Space') && h.holdingRod()) return;
    if (actionKey(e, 'r', turn)) return turn.click();
    if (e.code === 'KeyE' || e.code === 'KeyF') {
      e.preventDefault();
      keyDown = true;
      h.action(true);
    } else if (e.code === 'Space') {
      e.preventDefault();
      h.jump();
    }
  });
  const keyUp = (): void => {
    if (!keyDown) return;
    keyDown = false;
    h.action(false);
  };
  addEventListener('keyup', (e) => {
    if (e.code === 'KeyE' || e.code === 'KeyF') keyUp();
  });
  addEventListener('blur', () => {
    up();
    keyUp();
  });

  return {
    show(v) {
      on = v;
      wrap.hidden = !v;
      document.body.classList.toggle('in-realm3d', v);
      if (!v) {
        up();
        keyUp();
        statsEl.hidden = true;
      }
    },
    label(text, has, roofFacing, fist) {
      if (shownFacing !== roofFacing) {
        shownFacing = roofFacing;
        turn.hidden = roofFacing === undefined;
        if (roofFacing !== undefined) {
          const direction = ['North', 'East', 'South', 'West'][roofFacing]!;
          rise.textContent = direction;
          turn.title = 'Turn roof clockwise [R]. Rises ' + direction.toLowerCase() + '.';
          turn.setAttribute('aria-label', turn.title);
        }
      }
      face.set(text, fist ? 'punch' : null);
      act.classList.toggle('dim', !has);
    },
    stats(text) {
      statsEl.hidden = text === null;
      if (text !== null && statsEl.textContent !== text) statsEl.textContent = text;
    },
  };
}
