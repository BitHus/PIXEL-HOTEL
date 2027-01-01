// Q9 + Q10 FIGHT BUTTONS (owner 1 Dec), shared by the 3D crypt and the dig mine (there it digs and nets, no roll: 29 Dec) (draw + input only; the rules are shared/src/dungeon/combat.ts):
// - ATTACK (sword disc, 64 px): a press hits the nearest enemy in reach at once (dungeonInput 'attack' hold), HOLDING repeats at the weapon
//   pace until the finger lifts ('attack_release') or the target dies. PC: F held does the same.
// - DODGE (52 px disc with a cooldown ring): a short roll with a moment of safety (dungeonInput 'dodge'). PC: Space (or Shift).
// 27 DEC: their look, size and place are the shared hand button (core/handButton3d.ts + .css); the hand shows what you hold. Only while that run is on.
import './fightButtons3d.css';
import { dodgeReadyProgress, smashInReach, type DungeonRun } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { attackReady, type ActionLabel } from './actionAim.ts';
import { handFace, secondFace } from '../core/handButton3d.ts';
import { RollKey } from './rollKey.ts';
import type { IconName } from '../../ui/pixelIcons.ts';

export interface FightButtonsHooks {
  /** The attack button went down (hold = true: the rule repeats until release). */
  attack(): void;
  release(): void;
  dodge(): void;
  /** True while this run owns the input (not paused, no screen over it). */
  live(): boolean;
}

export interface FightButtons3d {
  clearHold(): void;
  show(on: boolean): void;
  /** After every run update: the dodge ring (ready share) and the run's place. */
  refresh(run: DungeonRun): void;
  /** C3: a press found nothing to hit or use: a short shake of the disc, no words. */
  miss(): void;
  /** TWO THUMBS: what ACTION does now (crypt/actionAim.ts actionLabel): data-act on the attack disc + a small word ('Use', 'Down', 'Dig');
   *  'none' dims it; null = the plain Attack disc (no word). */
  meaning(m: ActionLabel | null): void;
  readonly el: HTMLElement;
  /** The attack button (or F) is down now. */
  readonly held: boolean;
}

/** What the button says for each meaning, with its own picture when the hand is not what is used. */
const MEANING: Readonly<Record<ActionLabel, { word: string; icon?: IconName; title: string }>> = {
  attack: { word: 'Hit', title: 'Hit the nearest enemy (hold to keep swinging) [F]' },
  catch: { word: 'Catch', title: 'Net the insect beside you [F]' },
  dig: { word: 'Dig', title: 'Dig the block ahead (hold to keep digging) [F]' },
  none: { word: 'Hit', title: 'Nothing in reach [F]' },
  use: { word: 'Use', icon: 'act_use', title: 'Open the chest [F]' },
  smash: { word: 'Smash', title: 'Break the nearest object [F]' },
  down: { word: 'Down', icon: 'act_down', title: 'Climb down the ladder [F]' },
  exit: { word: 'Exit', icon: 'act_down', title: 'Choose whether to leave with your bag [F]' },
  stairs: { word: 'Stairs', icon: 'act_down', title: 'Choose whether to leave with your bag or go deeper [F]' },
};

const typing = (e: KeyboardEvent): boolean => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
};

export function createFightButtons3d(ui: HTMLElement, place: 'crypt' | 'mine', h: FightButtonsHooks): FightButtons3d {
  const wrap = el('div', `hb3d fb3d fb3d-${place}`);
  wrap.hidden = true;
  const attack = el('button', 'fb3d-btn fb3d-attack');
  attack.type = 'button';
  attack.title = 'Attack the nearest enemy (hold to keep swinging) [F]';
  attack.setAttribute('aria-label', 'Attack');
  const face = handFace(attack, 'Hit', place === 'mine' ? 'pickaxe' : 'sword');
  attack.append(el('span', 'key-hint', 'F'));
  const dodge = el('button', 'fb3d-btn fb3d-dodge');
  dodge.type = 'button';
  dodge.title = 'Dodge roll: a moment of safety [Space]';
  dodge.setAttribute('aria-label', 'Dodge');
  // RT1 (FIXLIST M-2): the roll arrow alone read as a 'refresh' button: the word 'Roll' is always with it.
  secondFace(dodge, 'dodge', 'Roll');
  dodge.append(el('span', 'key-hint', 'Space'));
  if (place === 'crypt') wrap.append(dodge); // THE CALM MINE: nothing to roll away from
  wrap.append(attack);
  ui.append(wrap);

  let holding: number | null = null;
  let keyHeld = false;
  const roll = new RollKey();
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
    if (place === 'crypt' && (k === ' ' || k === 'shift')) {
      const act = roll.down(k === ' ', e.repeat, h.live());
      if (act !== 'pass') e.preventDefault();
      if (act === 'roll') h.dodge();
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
    if (e.key === ' ' && roll.up()) e.preventDefault();
    if (e.key.toLowerCase() !== 'f' || !keyHeld) return;
    keyHeld = false;
    attack.classList.remove('down');
    h.release();
  });
  window.addEventListener('blur', () => {
    roll.up();
    if (keyHeld) {
      keyHeld = false;
      attack.classList.remove('down');
      h.release();
    }
  });

  const clearHold = (): void => {
    holding = null;
    keyHeld = false;
    attack.classList.remove('down');
  };
  let shown: ActionLabel | null = null;
  return {
    clearHold,
    el: wrap,
    get held() {
      return holding !== null || keyHeld;
    },
    meaning(m) {
      if (m === shown) return;
      shown = m;
      const say = MEANING[m ?? 'attack'];
      if (m === null) attack.removeAttribute('data-act');
      else attack.dataset.act = m;
      attack.classList.toggle('dim', m === 'none');
      face.set(say.word, say.icon ?? null);
      attack.setAttribute('aria-label', m === 'dig' ? 'Dig' : m === 'catch' ? 'Catch' : m === null ? 'Attack' : say.word);
      attack.title = say.title;
    },
    show(on) {
      wrap.hidden = !on;
      if (!on) clearHold();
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
      if (place === 'crypt') attack.classList.toggle('ready', attackReady(run) || smashInReach(run) !== null);
      attack.classList.toggle('open', (run.player.openUntil ?? 0) > run.timeMs + run.carryMs);
    },
  };
}
