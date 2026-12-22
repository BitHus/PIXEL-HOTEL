// Q9 + Q10 FIGHT BUTTONS (owner 1 Dec), shared by the 3D crypt and the dig mine (draw + input only; the rules are shared/src/dungeon/combat.ts):
// - ATTACK (sword disc, 64 px): a press hits the nearest enemy in reach at once (dungeonInput 'attack' hold), HOLDING repeats at the weapon
//   pace until the finger lifts ('attack_release') or the target dies. PC: F held does the same.
// - DODGE (52 px disc with a cooldown ring): a short roll with a moment of safety (dungeonInput 'dodge'). PC: Space (or Shift).
// Bottom-right, left of the run's corner stack (Potion, Food, Leave), under the right thumb. Shown only while that run is on.
import './fightButtons3d.css';
import { attackTarget, dodgeReadyProgress, type DungeonRun } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import type { ActionLabel } from './actionAim.ts';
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
  /** C3: a press found nothing to hit or use: a short shake of the disc, no words. */
  miss(): void;
  /** TWO THUMBS: what ACTION does now (crypt/actionAim.ts actionLabel): data-act on the attack disc + a small word ('Use', 'Down', 'Dig');
   *  'none' dims it; null = the plain Attack disc (no word). */
  meaning(m: ActionLabel | null): void;
  readonly el: HTMLElement;
}

/** The dodge icon (icon artist 2 Dec, assets/ui/icons/dodge.png); the class keeps the cooldown dim (fightButtons3d.css). */
function rollIcon(): SVGSVGElement {
  const svg = pixelIcon('dodge');
  svg.classList.add('fb3d-roll-icon');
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
  const actWord = el('span', 'fb3d-act-label', '');
  actWord.hidden = true;
  attack.append(pixelIcon('sword'), el('span', 'key-hint', 'F'), actWord);
  const dodge = el('button', 'fb3d-btn fb3d-dodge');
  dodge.type = 'button';
  dodge.title = 'Dodge roll: a moment of safety [Space]';
  dodge.setAttribute('aria-label', 'Dodge');
  // RT1 (FIXLIST M-2): the roll arrow alone read as a 'refresh' button: the word 'Roll' sits under it, always.
  dodge.append(rollIcon(), el('span', 'key-hint', 'Space'), el('span', 'fb3d-act-label fb3d-roll-label', 'Roll'));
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

  let shown: ActionLabel | null = null;
  return {
    el: wrap,
    meaning(m) {
      if (m === shown) return;
      shown = m;
      const word = m === 'exit' ? 'Exit' : m === 'stairs' ? 'Stairs' : m === 'use' ? 'Use' : m === 'down' ? 'Down' : m === 'dig' ? 'Dig' : '';
      if (m === null) attack.removeAttribute('data-act');
      else attack.dataset.act = m;
      attack.classList.toggle('dim', m === 'none');
      actWord.textContent = word;
      actWord.hidden = word === '';
      attack.setAttribute('aria-label', word || 'Attack');
      attack.title =
        m === 'exit' ? 'Choose whether to leave with your bag [F]' :
        m === 'stairs' ? 'Choose whether to leave with your bag or go deeper [F]' :
        m === 'use' ? 'Open the chest [F]' : m === 'down' ? 'Climb down the ladder [F]' : m === 'dig' ? 'Dig the block ahead (hold to keep digging) [F]' : 'Attack the nearest enemy (hold to keep swinging) [F]';
    },
    show(on) {
      wrap.hidden = !on;
      if (!on) {
        holding = null;
        keyHeld = false;
        attack.classList.remove('down');
      }
    },
    miss() {
      attack.classList.remove('miss');
      void attack.offsetWidth; // restart the shake
      attack.classList.add('miss');
    },
    refresh(run) {
      const k = dodgeReadyProgress(run.player, run.timeMs + run.carryMs);
      dodge.style.setProperty('--fb3d-ready', String(k));
      dodge.classList.toggle('cooling', k < 1);
      // C4 (fight2): while a roll has opened an enemy the Attack disc glows gold: the next hit is a finisher.
      // C3 (the crypt): a gold rim while a press would hit something.
      if (place === 'crypt') attack.classList.toggle('ready', run.status === 'active' && attackTarget(run) !== null);
      attack.classList.toggle('open', (run.player.openUntil ?? 0) > run.timeMs + run.carryMs);
    },
  };
}
