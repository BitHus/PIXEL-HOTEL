// The bar's Regulars fold. Only the known regulars with an evening today get a preparation shortcut.
import {
  CROP_TYPES, eveningsLabel, getDrinkType, getFoodType, getMaterialType, isDrinkId, isFoodId, isMaterialId, pendingAsk, regularLook, regularOf,
  regularsOn, requestDue, weekdayOf, WORLD_ASK_REGULARS, type DrinkId, type FoodId, type Inventory, type MaterialId, type RegularRow, type SeenMap,
} from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { iconBox } from '../../ui/panelShell.ts';
import { disposeThumbs, thumbOf } from '../charMaker/thumbs3d.ts';
import { regularRowText } from './regularsText.ts';

export type PrepareFavourite = (item: FoodId | DrinkId) => { label: string; run(): void } | undefined;

/** A find stays in the bag. A later visit can replace a missing find. */
export function requestedFinds(seen: SeenMap, rows: readonly RegularRow[], bag: Inventory['materials']) {
  return rows.flatMap(row => {
    if (!row.met || !WORLD_ASK_REGULARS.includes(row.id)) return [];
    const item = pendingAsk(seen, row.id)?.item;
    if (!item || !isMaterialId(item)) return [];
    return [{ id: row.id, name: row.name, item, ready: (bag[item] ?? 0) > 0 }];
  });
}

export function tonightRows(at: number, seen: SeenMap, rows: readonly RegularRow[], menu: readonly string[], prepare?: PrepareFavourite) {
  // Match guests.ts: a request needs the exact item. A favourite can be an aged variant.
  const known = rows.filter(r => r.met).map(row => {
    const guest = regularOf(row.id);
    const ask = guest && requestDue(seen, guest);
    const request = ask && (isDrinkId(ask) || isFoodId(ask)) ? ask : null;
    return { ...row, request, onMenu: request ? menu.includes(request) : row.favOnMenu };
  });
  const tonight = regularsOn(weekdayOf(at), seen);
  const today = tonight.flatMap(guest => {
    const row = known.find(r => r.id === guest.id);
    const item = row?.request ?? guest.favourite;
    if (!row || (!isDrinkId(item) && !isFoodId(item))) return [];
    return [{ row, item, days: eveningsLabel(guest), action: row.onMenu ? undefined : prepare?.(item) }];
  });
  // Keep requests above favourites on short screens, preserving the usual order within each group.
  today.sort((a, b) => Number(!!b.row.request) - Number(!!a.row.request));
  const others = known.filter(r => !today.some(t => t.row.id === r.id));
  return { today, others };
}

/** Compare one batch of each requested recipe. Never count a possible Thrifty cook saving in advance. */
export function jointShortfall(today: ReturnType<typeof tonightRows>['today'], bag: Inventory['materials']): string {
  const requests = today.filter(t => t.row.request);
  const [a, b] = requests;
  if (requests.length !== 2 || !a || !b || a.item === b.item) return '';
  const totals = new Map<MaterialId, number>();
  for (const { item, action } of requests) {
    // Both station routes use Recipe only for a new batch, never for stock or a running batch.
    if (action?.label !== 'Recipe' || bag[item]) return '';
    const recipe = isFoodId(item) ? getFoodType(item) : getDrinkType(item);
    for (const [id, count] of Object.entries(recipe.inputs) as [MaterialId, number][]) {
      if ((bag[id] ?? 0) < count) return '';
      totals.set(id, (totals.get(id) ?? 0) + count);
    }
  }
  const missing: string[] = [];
  const seeds: string[] = [];
  for (const [id, total] of totals) {
    const extra = total - (bag[id] ?? 0);
    if (extra <= 0) continue;
    missing.push(extra + ' ' + getMaterialType(id).name);
    const crop = CROP_TYPES.find(c => c.id === id);
    if (crop && (bag[crop.seed] ?? 0) > 0) seeds.push(crop.seedName);
  }
  if (!missing.length) return '';
  const hint = missing.length === 2 && seeds.length === 2 ? ' Seeds for both in bag.'
    : seeds.length ? ' ' + seeds[0] + ' in bag.' : '';
  return 'For both recipes, add ' + missing.join(' + ') + '.' + hint;
}

function updateShortfall(group: HTMLElement, text: string) {
  const line = group.querySelector('.tonight-shortfall');
  if (!text) line?.remove();
  else if (!line) group.append(el('div', 'catalog-sub tonight-shortfall', text));
  else if (line.textContent !== text) line.textContent = text;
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
  return (list: HTMLElement, at: number, seen: SeenMap, rows: readonly RegularRow[], menu: readonly string[], prepare: PrepareFavourite | undefined, bag: Inventory['materials']) => {
    const { today, others } = tonightRows(at, seen, rows, menu, prepare);
    const finds = requestedFinds(seen, rows, bag);
    const shortfall = jointShortfall(today, bag);
    latest = today;
    const next = JSON.stringify([finds, today.map(t => [t.row.id, t.row.request, t.row.onMenu, t.action?.label]), others.map(r => [r.id, r.request, r.onMenu])]);
    if (list === drawn && next === key) {
      // Changing only the crop counts must not replace a button under a finger.
      const group = list.querySelector<HTMLElement>('.regulars-tonight');
      if (group) updateShortfall(group, shortfall);
      return;
    }
    drawn = list;
    key = next;
    list.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr);gap:6px;padding-bottom:8px;overflow-wrap:anywhere';
    list.replaceChildren();
    if (!today.length && !others.length) {
      list.append(el('div', 'catalog-sub', 'Meet regulars here to learn their favourite dishes and drinks.'));
      return;
    }
    if (finds.length) {
      const group = el('div', 'regulars-finds');
      group.append(el('strong', 'catalog-name', 'Finds to show'),
        el('div', 'catalog-sub', 'Show these at a table. You keep them in your bag.'));
      for (const { id, name, item, ready } of finds) {
        const line = el('div', 'catalog-row regular-row' + (ready ? ' on-menu' : ''));
        line.dataset.find = item;
        line.dataset.regular = id;
        const info = el('div', 'catalog-info');
        info.append(el('strong', 'catalog-name', name),
          el('span', 'catalog-sub', (ready ? 'In bag · ' : 'Bring · ') + getMaterialType(item).name));
        line.append(iconBox(materialIconUrl(item)), info);
        group.append(line);
      }
      list.append(group);
    }
    if (today.length) {
      const group = el('div', 'regulars-tonight');
      group.append(el('strong', 'catalog-name', 'Tonight'));
      for (const { row, item, days, action } of today) {
        const line = el('div', 'catalog-row regular-row' + (row.onMenu ? ' on-menu' : ''));
        if (row.request) line.dataset.request = item;
        else line.dataset.favourite = item;
        line.style.flexWrap = 'wrap';
        const info = el('div', 'catalog-info');
        info.style.flex = '1 1 125px';
        const name = getMaterialType(item).name;
        info.append(el('strong', 'catalog-name', row.name),
          el('span', 'catalog-sub', row.request ? 'Request · ' + name + (row.onMenu ? ' (on the menu)' : '')
            : row.onMenu ? name + ' on the menu' : 'Loves ' + name),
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
          const button = textButton(action.label, () => {
            const current = latest.find(t => t.row.id === row.id && t.item === item)?.action;
            if (current?.label === action.label) current.run();
          }, 'tonight-prepare');
          button.setAttribute('aria-label', [action.label, name, row.name].join(', '));
          line.append(button);
        }
        group.append(line);
      }
      updateShortfall(group, shortfall);
      list.append(group);
      if (list.closest('details[open]')) showTonightFaces(group);
    }
    if (today.length && others.length) list.append(el('strong', 'catalog-name', 'Other evenings'));
    for (const r of others) {
      const days = eveningsLabel(regularOf(r.id) ?? {});
      const text = r.request ? r.name + ' · Request · ' + getMaterialType(r.request).name + (r.onMenu ? ' (on the menu)' : '') : regularRowText(r);
      list.append(el('div', 'catalog-sub regular-row' + (r.onMenu ? ' on-menu' : ''), text + (days ? ' · ' + days : '')));
    }
  };
}
