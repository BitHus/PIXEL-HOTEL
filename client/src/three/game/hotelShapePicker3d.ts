// FH-S (LF12 part, owner OK 14 Dec): the hotel room shape left the start flow; the Room panel of the EMPTY level 1 suite shows
// the shape cards instead (the same plans the maker drew). Ask before clearing a painted floor. The caller reopens the room.
// No rules here (shared/src/hotelShape.ts).
import { shapesFor, suiteShapeOpen, type FurnitureItem, type GameAPI, type Room } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { shapePlan } from '../charMaker/charMaker3d.ts';
import '../charMaker/charMaker3d.css';

export interface HotelShapePickerHooks {
  api: GameAPI;
  ui: HTMLElement;
  /** The shape changed: the room that came back (the caller reopens it). */
  changed(room: Room): void;
  refused(): void;
}

/** The shape section for the empty level 1 suite, or null for any other room (or once something stands in it). */
export function hotelShapePicker(room: Room, items: readonly FurnitureItem[], hotelRoomId: number, h: HotelShapePickerHooks): HTMLElement | null {
  if (!suiteShapeOpen(room, items, hotelRoomId)) return null;
  const box = el('div', 'hotel-shape');
  box.append(el('div', 'divider'), el('h3', '', 'Room shape'), el('div', 'panel-info', 'Choose for free before decorating. You can only change the shape in an empty level 1 room.'));
  const grid = el('div', 'cm3d-shapes');
  grid.setAttribute('role', 'radiogroup');
  grid.setAttribute('aria-label', 'Room shape');
  for (const shape of shapesFor('hotel')) {
    const on = shape.id === room.shape;
    const card = el('button', `cm3d-shape${on ? ' selected' : ''}`);
    card.type = 'button';
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', String(on));
    card.append(shapePlan(shape, 120, 84), el('span', 'cm3d-shape-name', shape.name));
    card.addEventListener('click', async () => {
      if (on) return;
      const floor = { ...room.floorCells };
      if (Object.keys(floor).length) {
        const erase = await confirmBuy(h.ui, {
          title: 'Change room shape?',
          name: shape.name,
          detail: 'Changing the shape will erase your entire painted floor pattern. You cannot undo this.',
          price: null, noPrice: true, risky: true, yes: 'Erase pattern',
        });
        if (erase !== true || !card.isConnected) return;
      }
      const next = await h.api.reshapeHotel(room.id, shape.id, floor);
      if (next) h.changed(next);
      else h.refused();
    });
    grid.append(card);
  }
  box.append(grid);
  return box;
}

const HINT_KEY = 'pb_shape_hint';

/** FH-S: on the first visit to the empty suite, ONE line says where the shape is picked (once per device; never in the save). */
export function maybeShapeHint(room: Room, items: readonly FurnitureItem[], hotelRoomId: number, toast: (text: string) => void): void {
  if (!suiteShapeOpen(room, items, hotelRoomId)) return;
  try {
    if (globalThis.localStorage?.getItem(HINT_KEY) === '1') return;
    globalThis.localStorage?.setItem(HINT_KEY, '1');
  } catch {
    return;
  }
  toast('Pick a shape in Menu, then Remodel. Your room must still be empty.');
}
