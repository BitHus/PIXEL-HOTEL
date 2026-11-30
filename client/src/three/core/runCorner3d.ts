// RUN HUDS in the room language (PLAN-3D-UI slice 6): the run bar's Potion (Q), Food (E) and Leave / Rope up / Abandon buttons move out
// of the bottom bar into a corner stack bottom-right (52 px discs, like Worlds / Catalog / Build at home), each with its own icon
// (hudIcons.ts). The run bar (ui/runBar.ts, shared with 2D) keeps the bag pill and the run's money; its refresh still drives the moved
// buttons (hidden, disabled, counts), only their place and picture change. Shown only while a run is on (body.in-crypt3d / in-mine3d).
import type { DungeonRun } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { pixelIcon } from '../../ui/pixelIcons.ts';
import { HUD_ICON, type HudIcon } from './hudIcons.ts';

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
      b.append(pixelIcon(HUD_ICON.leave));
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
    pill.title = run.place === 'crypt' ? 'Gems found on this run (half is lost if you die)' : 'Gems found on this run';
    pill.setAttribute('aria-label', `${text.textContent} gems found on this run`);
  };
}
