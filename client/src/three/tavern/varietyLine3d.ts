// K1 slice 1 (menu variety): one line at the top of the bar's Menu panel, e.g. "Variety: 4 things, +2 coins a guest (add 1 for +3)".
// Display only: the text comes from shared/src/houseBonus.ts menuVarietyLine; the bonus itself is paid by the guest rules.
import { menuStyle, menuVarietyLine, type MenuRowView } from '@pixel-hotel/shared';

/** Shows (or updates) the variety line above the panel's list. */
export function showVarietyLine(panel: HTMLElement, rows: readonly MenuRowView[]): void {
  const list = panel.querySelector('.catalog-list');
  if (!list?.parentElement) return;
  let line = panel.querySelector<HTMLElement>('.menu-variety');
  if (!line) {
    line = document.createElement('div');
    line.className = 'catalog-sub menu-variety';
    list.parentElement.insertBefore(line, list);
  }
  line.textContent = [menuStyle(rows), menuVarietyLine(rows)].filter(Boolean).join(' · ');
}
