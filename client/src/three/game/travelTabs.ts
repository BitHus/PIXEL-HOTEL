// BIG-ALL-8 THE MAPS (owner 18 Dec, docs/PLAN-MAPS-18DEC.md, design option A): ONE Map screen with two clear tabs, WORLD (where you travel:
// game/travelMap3d.ts) and TOWN (where you walk in town: square/townMap3d.ts). A tab of the other panel swaps the panel in place
// (panels.show), so there is one name and one way. The Rooms list of the Grand Hotel lives under the World page (a button), not as a tab.
// (Was P4 ONE TRAVEL SHEET: 'Travel' with Town / Places / Rooms.) Words, the strip and its two little drawings only; no rules.
import { el } from '../../ui/dom.ts';
import { mapArtImg } from './mapArt.ts';

export type TravelTab = 'world' | 'town';

export const TRAVEL_SHEET_TITLE = 'Map';
export const TRAVEL_TAB_NAMES: Record<TravelTab, string> = { world: 'World', town: 'Town' };
/** The Map panel asks for its Rooms list (sent by the hotel desk / lift; places3d.ts listens). */
export const TRAVEL_ROOMS_EVENT = 'travel-rooms';
/** The Map panel opens with this staged place picked (detail = its StageId): Try next and the New cards; one tap on Go there travels. */
export const TRAVEL_PICK_EVENT = 'travel-pick';

/** The tabs shown: Town only while the town exists (the castle square is on). */
export function travelTabsShown(town: boolean): TravelTab[] {
  return town ? ['world', 'town'] : ['world'];
}

/** The strip; `pick` gets the tapped tab (the current one does nothing). Returns the strip, a setter for the lit tab and the buttons. */
export function travelTabStrip(tabs: readonly TravelTab[], pick: (t: TravelTab) => void): { el: HTMLElement; light(t: TravelTab): void; button(t: TravelTab): HTMLButtonElement | undefined } {
  const strip = el('div', 'tm-tabs');
  strip.setAttribute('role', 'tablist');
  const btns = tabs.map((t) => {
    const b = el('button', `btn tm-tab tab-${t}`);
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.append(mapArtImg(t === 'world' ? 'gate' : 'fountain', 1, 'tm-tab-pic'), el('span', 'tm-tab-word', TRAVEL_TAB_NAMES[t]));
    b.addEventListener('click', () => pick(t));
    strip.append(b);
    return [t, b] as const;
  });
  return {
    el: strip,
    light(t) {
      for (const [id, b] of btns) {
        b.classList.toggle('on', id === t);
        b.setAttribute('aria-selected', String(id === t));
      }
    },
    button(t) {
      return btns.find(([id]) => id === t)?.[1];
    },
  };
}
