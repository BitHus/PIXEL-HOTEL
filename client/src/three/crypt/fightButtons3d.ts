// Q9 + Q10 FIGHT BUTTONS (owner 1 Dec), shared by the 3D crypt and the dig mine (draw + input only; the rules are shared/src/dungeon/combat.ts):
// - ATTACK (sword disc, 64 px): a press hits the nearest enemy in reach at once (dungeonInput 'attack' hold), HOLDING repeats at the weapon
//   pace until the finger lifts ('attack_release') or the target dies. PC: F held does the same.
// - DODGE (52 px disc with a cooldown ring): a short roll with a moment of safety (dungeonInput 'dodge'). PC: Space (or Shift).
// Bottom-right, left of the run's corner stack (Potion, Food, Leave), under the right thumb. Shown only while that run is on.
import './fightButtons3d.css';
import { dodgeReadyProgress, type DungeonRun } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { pixelIcon } from '../../ui/pixelIcons.ts';

export interface FightButtonsHooks {
  /** The attack button went down (hold = true: the rule repeats until release). */
  attack(): void;
  release(): void;
  dodge(): void;
  /** True while this run owns the input (not paused, no screen over it). */
  live(): boolean;
}

export interface FightButtons3d {
  show(on: boolean): void;
  /** After every run update: the dodge ring (ready share) and the run's place. */
  refresh(run: DungeonRun): void;
  readonly el: HTMLElement;
}

const SVG = 'http://www.w3.org/2000/svg';
/** A code-drawn roll glyph (two chevrons, pixel steps) until the artist draws a 'dodge' icon. */
function rollIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('pixel-icon', 'fb3d-roll-icon');
  const path = document.createElementNS(SVG, 'path');
  // >> made of 2 px steps, outline-free (the disc gives the contrast).
  path.setAttribute('d', 'M2 3h2v2h2v2h2v2h-2v2h-2v2h-2v-2h2v-2h2v-2h-2v-2h-2zM8 3h2v2h2v2h2v2h-2v2h-2v2h-2v-2h2v-2h2v-2h-2v-2h-2z');
  path.setAttribute('fill', '#f4f4f4');
  svg.append(path);
  return svg;
}

const typing = (e: KeyboardEvent): boolean => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
};

export function createFightButtons3d(ui: HTMLElement, place: 'crypt' | 'mine', h: FightButtonsHooks): FightButtons3d {
  const wrap = el('div', `fb3d fb3d-${place}`);
  wrap.hidden = true;
  const attack = el('button', 'fb3d-btn fb3d-attack');
  attack.type = 'button';
  attack.title = 'Attack the nearest enemy (hold to keep swinging) [F]';
  attack.setAttribute('aria-label', 'Attack');
  attack.append(pixelIcon('sword'), el('span', 'key-hint', 'F'));
  const dodge = el('button', 'fb3d-btn fb3d-dodge');
  dodge.type = 'button';
  dodge.title = 'Dodge roll: a moment of safety [Space]';
  dodge.setAttribute('aria-label', 'Dodge');
  dodge.append(rollIcon(), el('span', 'key-hint', 'Space'));
  wrap.append(dodge, attack);
  ui.append(wrap);

  let holding: number | null = null;
  let keyHeld = false;
  const down = (fn: () => void) => (e: PointerEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    if (!h.live()) return;
    fn();
  };
  attack.addEventListener('pointerdown', (e) => {
    down(() => {
      holding = e.pointerId;
      try {
        attack.setPointerCapture(e.pointerId); // the hold survives a thumb sliding off the disc
      } catch {
        /* no such pointer (a synthetic event): no capture */
      }
      attack.classList.add('down');
      h.attack();
    })(e);
  });
  const up = (e: PointerEvent): void => {
    if (holding !== e.pointerId) return;
    holding = null;
    attack.classList.remove('down');
    h.release();
  };
  attack.addEventListener('pointerup', up);
  attack.addEventListener('pointercancel', up);
  attack.addEventListener('lostpointercapture', up);
  dodge.addEventListener('pointerdown', down(() => h.dodge()));
  // No click, context menu or text selection from a long press.
  for (const b of [attack, dodge]) {
    b.addEventListener('click', (e) => e.stopPropagation());
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  window.addEventListener('keydown', (e) => {
    if (wrap.hidden || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'shift') {
      e.preventDefault();
      if (!e.repeat && h.live()) h.dodge();
    } else if (k === 'f') {
      e.preventDefault();
      if (!e.repeat && !keyHeld && h.live()) {
        keyHeld = true;
        attack.classList.add('down');
        h.attack();
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() !== 'f' || !keyHeld) return;
    keyHeld = false;
    attack.classList.remove('down');
    h.release();
  });
  window.addEventListener('blur', () => {
    if (keyHeld) {
      keyHeld = false;
      attack.classList.remove('down');
      h.release();
    }
  });

  return {
    el: wrap,
    show(on) {
      wrap.hidden = !on;
      if (!on) {
        holding = null;
        keyHeld = false;
        attack.classList.remove('down');
      }
    },
    refresh(run) {
      const k = dodgeReadyProgress(run.player, run.timeMs + run.carryMs);
      dodge.style.setProperty('--fb3d-ready', String(k));
      dodge.classList.toggle('cooling', k < 1);
    },
  };
}
