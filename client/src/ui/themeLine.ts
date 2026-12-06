// DH1: the read-only "Theme" line of the Room panel: the best matching room theme, what is missing and the badge once it is complete.
import { bestTheme, themeAppealBonus, themeBadge, themeSummary, type FurnitureItem, type Room } from '@pixel-hotel/shared';
import { el } from './dom.ts';

export function themeLine(room: Room, items: readonly FurnitureItem[]): HTMLElement {
  const p = bestTheme(items, room.id);
  const row = el('div', 'room-theme');
  const badge = themeBadge(p);
  const bonus = themeAppealBonus(p);
  row.append(el('span', 'room-theme-label', 'Theme: '), el('span', 'room-theme-text', themeSummary(p)));
  if (bonus > 0) row.append(el('span', 'room-theme-bonus', ` +${bonus} appeal`));
  if (badge) row.title = `Badge: ${badge}`;
  return row;
}
