// P4 ONE TRAVEL SHEET (ROADMAP FH-S): the Town map (square/townMap3d.ts, on the castle square) and the Travel map (travelMap3d.ts) read as
// ONE sheet titled Travel with the same tab strip: Town (only on the square) / Places / Rooms. A tab of the other panel swaps the panel in
// place (panels.show), so there is one name and one way. Words and the strip only; no rules.
import { el } from '../../ui/dom.ts';

export type TravelTab = 'town' | 'places' | 'rooms';

export const TRAVEL_SHEET_TITLE = 'Travel';
export const TRAVEL_TAB_NAMES: Record<TravelTab, string> = { town: 'Town', places: 'Places', rooms: 'Rooms' };
/** The Travel panel asks for its Rooms tab (sent by the Town map's Rooms tab; places3d.ts listens). */
export const TRAVEL_ROOMS_EVENT = 'travel-rooms';

/** The tabs shown: Town only while the town map can be opened (on the square). */
export function travelTabsShown(town: boolean): TravelTab[] {
  return town ? ['town', 'places', 'rooms'] : ['places', 'rooms'];
}

/** The strip; `pick` gets the tapped tab (the current one does nothing). Returns the strip and a setter for the lit tab. */
export function travelTabStrip(tabs: readonly TravelTab[], pick: (t: TravelTab) => void): { el: HTMLElement; light(t: TravelTab): void } {
  const strip = el('div', 'tm-tabs');
  strip.setAttribute('role', 'tablist');
  const btns = tabs.map((t) => {
    const b = el('button', 'btn tm-tab', TRAVEL_TAB_NAMES[t]);
    b.type = 'button';
    b.setAttribute('role', 'tab');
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
  };
}
