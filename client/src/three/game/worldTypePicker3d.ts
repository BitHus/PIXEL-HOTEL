// TW0 WORLD TYPE PICKER (R5-1, docs/PLAN-TRADE-WORLDS.md): a small row of chips in the Room panel of the SUITE: None / Trade / Farm /
// Hang out / Collection / Fishing. One tap = one GameAPI call (setWorldType); the panel redraws from what comes back. No rules here
// (shared/src/worldType.ts). Solo for now: the tag is stored on the room; the Trade worlds list reads it later (TW1).
import { WORLD_TYPES, WORLD_TYPE_NAMES, canTagRoom, worldTypeOf, type GameAPI, type Room, type WorldType } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import './worldTypePicker3d.css';

export interface WorldTypePickerHooks {
  api: GameAPI;
  /** The tag changed: the room that came back (the caller redraws the panel). */
  changed(room: Room): void;
  refused(): void;
}

/** The picker section for this room, or null when the room cannot carry a type (only the suite can). */
export function worldTypePicker(room: Room, h: WorldTypePickerHooks): HTMLElement | null {
  if (!canTagRoom(room)) return null;
  const current = worldTypeOf(room);
  const box = el('div', 'world-type');
  box.append(el('div', 'divider'), el('h3', '', 'World type'));
  box.append(el('div', 'panel-info', current === 'trade'
    ? 'A trade world: build stalls, signs and price boards. Visitors trade here once online trading opens.'
    : 'Tag your suite so visitors know what it is for.'));
  const row = el('div', 'world-type-row');
  row.setAttribute('role', 'radiogroup');
  row.setAttribute('aria-label', 'World type');
  const options: (WorldType | null)[] = [null, ...WORLD_TYPES];
  for (const t of options) {
    const on = t === current;
    const b = el('button', `ui-chip${on ? ' on' : ''}`, t === null ? 'None' : WORLD_TYPE_NAMES[t]);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(on));
    b.addEventListener('click', () => {
      if (on) return;
      void h.api.setWorldType(room.id, t).then((next) => (next ? h.changed(next) : h.refused()));
    });
    row.append(b);
  }
  box.append(row);
  return box;
}
