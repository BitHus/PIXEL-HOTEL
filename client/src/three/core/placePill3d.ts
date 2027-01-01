import { el } from '../../ui/dom.ts';
import { pixelIcon } from '../../ui/pixelIcons.ts';
import { TRAVEL_ROOMS_EVENT } from '../game/travelTabs.ts';
import { HUD_ICON } from './hudIcons.ts';
import './placePill3d.css';

export function showHotelRooms(): void {
  window.dispatchEvent(new Event(TRAVEL_ROOMS_EVENT));
}

/** One way into Rooms from the lobby, landing, own suite, residents and visits. */
export function createPlacePill(): HTMLButtonElement {
  const button = el('button', 'hud3d-pill hud3d-place');
  button.type = 'button';
  button.hidden = true;
  button.title = 'Rooms at the Grand Hotel';
  button.setAttribute('aria-label', button.title);
  button.append(pixelIcon(HUD_ICON.rooms), el('span', 'hud3d-place-label', 'Rooms'));
  button.addEventListener('click', showHotelRooms);
  return button;
}
