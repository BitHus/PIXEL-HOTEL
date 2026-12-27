// RUN HUDS in the room language (PLAN-3D-UI slice 6): the run bar's Potion (Q), Food (E) and Leave / Rope up / Abandon buttons move out
// of the bottom bar into a stack of their own (27 DEC: the way out stands top right, Potion and Food are slots of the bar: game/runSlots.ts), each with its own icon
// (hudIcons.ts). The run bar (ui/runBar.ts, shared with 2D) keeps the bag pill and the run's money; its refresh still drives the moved
// buttons (hidden, disabled, counts), only their place and picture change. Shown only while a run is on (body.in-crypt3d / in-mine3d).
import type { DungeonRun } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { pixelIcon } from '../../ui/pixelIcons.ts';
import { HUD_ICON, type HudIcon } from './hudIcons.ts';
import { moneyWords } from '../../ui/moneyWord.ts';

/** P24-4 (24 Dec): everything the run bar, its corner discs and the money pill draw, as one word. The HUD is asked every frame; writing the
 *  same texts and titles again made the browser restyle the whole page each time (about 60% of a frame on a slow processor), so the
 *  caller writes only when this changes. */
export function runBarKey(run: DungeonRun): string {
  const p = run.player;
  const slots = run.bag.slots.map((s) => (!s ? '' : s.kind === 'material' ? `${s.id}*${s.qty}` : s.typeId)).join(',');
  return [run.place, run.status, slots, run.bag.gold, run.bag.gems, p.bagSlots ?? '', p.potions, p.hp >= p.maxHp, p.food.join(',')].join('|');
}

export function dockRunButtons(ui: HTMLElement, bar: HTMLElement, place: 'crypt' | 'mine'): HTMLElement {
  const stack = el('div', `side-buttons hud3d-col run3d-corner run3d-${place}`);
  const moved = bar.querySelector<HTMLElement>('.run-buttons');
  if (!moved) return stack;
  const pick = (b: HTMLElement): HudIcon => (b.classList.contains('food-btn') ? 'food' : b.classList.contains('potion-btn') ? 'potion' : 'leave');
  for (const b of [...moved.children] as HTMLElement[]) {
    const icon = pick(b);
    if (icon === 'leave') {
      // A text button (Leave, Rope up, Abandon) becomes a disc: its word goes to the tooltip and the aria-label.
      const word = b.textContent?.trim() ?? 'Leave';
      b.textContent = '';
      b.classList.add('icon-btn');
      b.setAttribute('aria-label', `${word}: ${b.title}`);
      b.dataset.word = word;
      // 27 DEC: the way out has its word on it, at one place in both runs (crypt/fightButtons3d.css).
      b.append(pixelIcon(HUD_ICON.leave), el('span', 'run3d-out', word === 'Abandon' ? 'Leave' : word));
    } else {
      b.querySelector('.pixel-icon')?.replaceWith(pixelIcon(HUD_ICON[icon]));
    }
    stack.append(b);
  }
  moved.remove();
  ui.append(stack);
  return stack;
}

/**
 * RUN 3D-3 #13: Potion and Food at 0 look greyed (grayscale, dim) but stay tappable, and a tap says where to get them (`say` = the
 * toast). Call the returned function after runBar.refresh (it undoes the bar's `disabled` only for the 0-stock case).
 */
export function emptyRunButtons(stack: HTMLElement, say: (text: string) => void, hide = false): (run: DungeonRun) => void {
  const why = (b: HTMLElement): string =>
    b.classList.contains('food-btn') ? 'Lunch box empty: pack food at the tavern door.' : 'No potions: buy them at the Blacksmith.';
  stack.addEventListener(
    'click',
    (e) => {
      const b = (e.target as HTMLElement | null)?.closest<HTMLElement>('.run3d-empty');
      if (!b) return;
      e.stopPropagation();
      e.preventDefault();
      say(why(b));
    },
    true,
  );
  return (run) => {
    for (const b of stack.querySelectorAll<HTMLButtonElement>('.potion-btn')) {
      const n = b.classList.contains('food-btn') ? run.player.food.length : run.player.potions;
      const empty = n <= 0 && run.status === 'active';
      if (hide) b.hidden = n <= 0; // C3 (the crypt): no disc for what you do not have
      b.classList.toggle('run3d-empty', empty);
      b.style.filter = empty ? 'grayscale(1)' : '';
      b.style.opacity = empty ? '0.4' : '';
      if (empty) {
        b.disabled = false;
        b.setAttribute('aria-disabled', 'true');
      } else b.removeAttribute('aria-disabled');
    }
  };
}

/** How far (CSS px) round a corner disc a chest still counts as under it. */
export const LOOT_CLEAR_PAD = 10;

/** True when screen point p lies inside rect r grown by pad (pure, tested). */
export function underRect(p: { x: number; y: number }, r: { left: number; top: number; right: number; bottom: number }, pad = LOOT_CLEAR_PAD): boolean {
  return p.x >= r.left - pad && p.x <= r.right + pad && p.y >= r.top - pad && p.y <= r.bottom + pad;
}

/**
 * TESTER 4 DEC DAY 3 #6: a chest drawn under the Potion / Food disc (bottom-right corner). A corner disc with an unopened chest under it
 * goes see-through and lets taps through (class .over-loot), so the chest is seen and tapped; it comes back when the chest is clear.
 * Call every frame with the screen points of the chests in view.
 */
export function lootClear(stack: HTMLElement): (pts: readonly { x: number; y: number }[]) => void {
  return (pts) => {
    for (const b of stack.children as HTMLCollectionOf<HTMLElement>) {
      const over = pts.length > 0 && !b.hidden && pts.some((p) => underRect(p, b.getBoundingClientRect()));
      if (b.classList.contains('over-loot') !== over) b.classList.toggle('over-loot', over);
    }
  };
}

/** A screen-edge arrow toward a world point that is off screen (the mine's portal arrow, the crypt's stairs): `near` 0..1 = stronger. */
export function edgeArrow(arrow: HTMLElement, show: boolean, from: { x: number; y: number }, to: { x: number; y: number }, near: number, t: number): void {
  const onScreen = to.x > 24 && to.y > 60 && to.x < innerWidth - 24 && to.y < innerHeight - 90;
  if (!show || onScreen) {
    arrow.hidden = true;
    return;
  }
  arrow.hidden = false;
  const a = Math.atan2(to.y - from.y, to.x - from.x);
  const x = innerWidth / 2 + Math.cos(a) * (innerWidth / 2 - 34);
  const y = innerHeight / 2 + Math.sin(a) * (innerHeight / 2 - 90);
  const pulse = 0.5 + 0.5 * Math.sin(t * (3 + near * 6));
  arrow.style.transform = `translate(${x - 18}px, ${y - 18}px) rotate(${a}rad) scale(${1 + pulse * 0.12 * (0.5 + near)})`;
  arrow.style.opacity = String(Math.min(1, 0.45 + near * 0.55));
}

/**
 * RUN 3D-2 #4 (ECON-1): ONE money counter in a run. Run coins pay gems at home, so the coin pill hides and the gem pill shows the coins
 * plus the gems found (run.bag.gold + run.bag.gems). Call the returned function after runBar.refresh.
 */
export function oneRunMoney(bar: HTMLElement): (run: DungeonRun) => void {
  bar.querySelector<HTMLElement>('.run-gold:not(.run-gems)')?.classList.add('run3d-coins-off');
  const pill = bar.querySelector<HTMLElement>('.run-gems');
  const text = pill?.querySelector('span');
  return (run) => {
    if (!pill || !text) return;
    text.textContent = String(run.bag.gold + run.bag.gems);
    pill.title = run.place === 'crypt' ? `${moneyWords(true)} found on this run (half is lost if you die)` : `${moneyWords(true)} found on this run`;
    pill.setAttribute('aria-label', `${text.textContent} ${moneyWords()} found on this run`);
  };
}
