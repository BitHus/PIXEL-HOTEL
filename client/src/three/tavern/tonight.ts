// The bar's Regulars fold. Only the known regulars with an evening today get a preparation shortcut.
import { eveningsLabel, getMaterialType, isDrinkId, isFoodId, regularLook, regularOf, regularsOn, weekdayOf, type DrinkId, type FoodId, type RegularRow, type SeenMap } from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { iconBox } from '../../ui/panelShell.ts';
import { disposeThumbs, thumbOf } from '../charMaker/thumbs3d.ts';
import { regularRowText } from './regularsText.ts';

export type PrepareFavourite = (item: FoodId | DrinkId) => { label: string; run(): void } | undefined;

export function tonightRows(at: number, seen: SeenMap, rows: readonly RegularRow[], prepare?: PrepareFavourite) {
  const tonight = regularsOn(weekdayOf(at), seen);
  const today = tonight.flatMap(guest => {
    const row = rows.find(r => r.met && r.id === guest.id);
    const item = guest.favourite;
    if (!row || (!isDrinkId(item) && !isFoodId(item))) return [];
    return [{ row, item, days: eveningsLabel(guest), action: row.favOnMenu ? undefined : prepare?.(item) }];
  });
  const others = rows.filter(r => r.met && !today.some(t => t.row.id === r.id));
  return { today, others };
}

/** Use one shared head renderer for the open fold. Its pictures survive disposal.
 * Phones without a spare WebGL context keep the favourite icon and the name. */
export function showTonightFaces(fold: HTMLElement): void {
  const faces = fold.querySelectorAll<HTMLImageElement>('.tonight-face:not([src])');
  if (!faces.length) return;
  try {
    for (const face of faces) {
      const guest = regularOf(face.dataset.regular);
      if (guest?.look) face.src = thumbOf(regularLook(guest), 'head');
      else face.remove();
    }
  } catch {
    for (const face of faces) if (!face.hasAttribute('src')) face.remove();
  } finally {
    disposeThumbs();
  }
}

/** Repeated menu refreshes should keep the same button under a finger, with the latest route. */
export function createTonightList() {
  let latest: ReturnType<typeof tonightRows>['today'] = [];
  let drawn: HTMLElement | undefined;
  let key = '';
  return (list: HTMLElement, at: number, seen: SeenMap, rows: readonly RegularRow[], prepare?: PrepareFavourite) => {
    const { today, others } = tonightRows(at, seen, rows, prepare);
    latest = today;
    const next = JSON.stringify([today.map(t => [t.row.id, t.row.favOnMenu, t.action?.label]), others.map(r => [r.id, r.favOnMenu])]);
    if (list === drawn && next === key) return;
    drawn = list;
    key = next;
    list.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr);gap:6px;padding-bottom:8px;overflow-wrap:anywhere';
    list.replaceChildren();
    if (!today.length && !others.length) {
      list.append(el('div', 'catalog-sub', 'Meet regulars here to learn their favourite dishes and drinks.'));
      return;
    }
    if (today.length) {
      const group = el('div', 'regulars-tonight');
      group.append(el('strong', 'catalog-name', 'Tonight'));
      for (const { row, item, days, action } of today) {
        const line = el('div', 'catalog-row regular-row' + (row.favOnMenu ? ' on-menu' : ''));
        line.dataset.favourite = item;
        line.style.flexWrap = 'wrap';
        const info = el('div', 'catalog-info');
        info.style.flex = '1 1 125px';
        const name = getMaterialType(item).name;
        info.append(el('strong', 'catalog-name', row.name),
          el('span', 'catalog-sub', row.favOnMenu ? name + ' on the menu' : 'Loves ' + name),
          el('span', 'catalog-sub', days));
        const icons = el('div');
        icons.style.cssText = 'display:grid;justify-items:center';
        const face = el('img', 'tonight-face');
        face.alt = '';
        face.draggable = false;
        face.width = face.height = 32;
        face.dataset.regular = row.id;
        icons.append(face, iconBox(materialIconUrl(item)));
        line.append(icons, info);
        if (action) {
          const button = textButton(action.label, () => latest.find(t => t.row.id === row.id)?.action?.run(), 'tonight-prepare');
          button.setAttribute('aria-label', [action.label, name, row.name].join(', '));
          line.append(button);
        }
        group.append(line);
      }
      list.append(group);
      if (list.closest('details[open]')) showTonightFaces(group);
    }
    if (today.length && others.length) list.append(el('strong', 'catalog-name', 'Other evenings'));
    for (const r of others) {
      const days = eveningsLabel(regularOf(r.id) ?? {});
      list.append(el('div', 'catalog-sub regular-row' + (r.favOnMenu ? ' on-menu' : ''),
        regularRowText(r) + (days ? ' · ' + days : '')));
    }
  };
}
