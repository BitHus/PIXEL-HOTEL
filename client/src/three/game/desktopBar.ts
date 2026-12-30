import { HOTBAR_SLOTS } from '@pixel-hotel/shared';

export const DESKTOP_SLOTS = 9;

/** Slots beyond the saved row are device shortcuts. The stack itself stays in the bag. */
export function desktopRow(saved: readonly (string | null)[], shortcuts: readonly (string | null)[], bag: readonly string[]): (string | null)[] {
  const row = [...saved];
  for (let i = 0; i < DESKTOP_SLOTS - HOTBAR_SLOTS; i++) {
    const id = shortcuts[i];
    row.push(id && bag.includes(id) && !row.includes(id) ? id : null);
  }
  return row;
}
