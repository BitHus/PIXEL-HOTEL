// YOUR BESTS card (2.16b F3): a chalk card in the bar's Menu panel, folded into "Tavern fun" by menuGroups3d.ts (class .bests-card).
// It reads the device prefs on every redraw, so a new best shows the next time the menu is drawn. The lines are the pure bestsLines (bests.ts).
import { loadPrefs } from '../../api/prefs.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { el } from '../../ui/dom.ts';
import { bestsLines } from './bests.ts';

export interface Bests3dHooks {
  /** The device storage the minigame bests are saved in. Without it the card shows not played. */
  storage?: SaveStorage;
}

export function setupBests3d(h: Bests3dHooks) {
  /** The card at the top of the Tavern fun fold's rows (tavernLife3d decorateMenu; groupMenu moves it into the fold). */
  const decorateMenu = (panel: HTMLElement): void => {
    const list = panel.querySelector('.catalog-list');
    if (!list?.parentElement) return;
    let card = panel.querySelector<HTMLElement>('.bests-card');
    if (!card) {
      card = el('div', 'bests-card catalog-sub mug-chalk');
      card.setAttribute('aria-label', 'Your bests');
      list.parentElement.insertBefore(card, list);
    }
    const p = h.storage ? loadPrefs(h.storage) : { mugTowerBest: 0, barrelBowlingBest: 0, bardBeatBest: 0 };
    const rows = bestsLines(p).map((l) => el('div', `bests-row${l.played ? '' : ' bests-none'}`, `${l.game}: ${l.value}`));
    card.replaceChildren(el('div', 'bests-title', 'Your bests'), ...rows);
  };

  return { decorateMenu };
}
