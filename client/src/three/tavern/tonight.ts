// The bar's Regulars fold. Future preparation is an explicit choice, separate from tonight.
import {
  addSeen, CROP_TYPES, eveningsLabel, getDrinkType, getFoodType, getMaterialType, isDrinkId, isFoodId, isMaterialId,
  openRequest, pendingAsk, regularKey, regularLook, regularOf, regularPalate, regularRows, type Guest, type NightCard,
  regularsOn, requestDue, weekdayOf, WEEKDAY_NAMES, WORLD_ASK_REGULARS, type DrinkId, type FoodId, type Inventory, type MaterialId, type RegularRow, type SeenMap,
} from '@pixel-hotel/shared';
import { el, textButton } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { iconBox } from '../../ui/panelShell.ts';
import { disposeThumbs, thumbOf } from '../charMaker/thumbs3d.ts';
import { regularRowText } from './regularsText.ts';

export type PrepareFavourite = (item: FoodId | DrinkId) => { label: string; run(): void } | undefined;

// A pending ask can predate today's seam or tide. Name the place, not a daily prediction.
const findPlaces: Readonly<Record<string, string>> = {
  brannoc_flint: 'Mine',
  nell_brackwater: 'South Beach',
  odo_lantry: "Clear today's crypt",
  fenna_dibble: 'Your garden',
};

/** A find stays in the bag. A later visit can replace a missing find. */
export function requestedFinds(seen: SeenMap, rows: readonly RegularRow[], bag: Inventory['materials']) {
  return rows.flatMap(row => {
    if (!row.met || !WORLD_ASK_REGULARS.includes(row.id)) return [];
    const item = pendingAsk(seen, row.id)?.item;
    if (!item || !isMaterialId(item)) return [];
    const count = bag[item] ?? 0;
    const hint = count === 1 ? 'Keep one to show' : count > 1 ? '' : findPlaces[row.id];
    return [{ id: row.id, name: row.name, item, ready: count > 0, hint }];
  });
}

type Visitors = readonly Pick<Guest, 'regular' | 'phase'>[];

export function tonightRows(at: number, seen: SeenMap, rows: readonly RegularRow[], menu: readonly string[], prepare?: PrepareFavourite, guests: Visitors = []) {
  // Match guests.ts: a request needs the exact item. A favourite can be an aged variant.
  const known = rows.filter(r => r.met).map(row => {
    const guest = regularOf(row.id);
    // meetRegular increments visits before ordering. A diner already eating has finished
    // this order. A last-round reorder will return to settle on the same visit.
    const here = guests.some(g => g.regular === row.id && g.phase !== 'leave' && g.phase !== 'eat');
    const visit = here ? seen : addSeen(seen, regularKey(row.id), 1, at);
    const ask = guest && requestDue(visit, guest);
    const request = ask && (isDrinkId(ask) || isFoodId(ask)) ? ask : null;
    const timing = request ? (here ? 'Request' : 'Next visit') : null;
    const later = guest && !request ? openRequest(seen, guest) : null;
    return { ...row, request, timing, later, onMenu: request ? menu.includes(request) : row.favOnMenu };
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

/** Reuse the exact actions shown under Regulars, without running one. A guest
 * on the night card visited the room, but may not have been served. */
export function nightPlan(card: Pick<NightCard, 'ended' | 'regulars'>, at: number, seen: SeenMap,
  menu: readonly string[], prepare: PrepareFavourite | undefined, guests: Visitors) {
  if (card.ended !== 'done' || !card.regulars.length) return;
  const { today } = tonightRows(at, seen, regularRows(seen, menu), menu, prepare, guests);
  const pick = today.find(t => t.action && card.regulars.includes(t.row.id) && t.row.timing !== 'Request');
  if (pick) return { id: pick.row.id, label: 'Plan for ' + pick.row.name.split(' ')[0] };
}

/** Compare one batch of each requested recipe. Never count a possible Thrifty cook saving in advance. */
export function jointShortfall(today: ReturnType<typeof tonightRows>['today'], bag: Inventory['materials'], missingSeeds?: MaterialId[]): string {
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
    if (crop) missingSeeds?.push(crop.seed);
    if (crop && (bag[crop.seed] ?? 0) > 0) seeds.push(crop.seedName);
  }
  if (!missing.length) return '';
  const hint = missing.length === 2 && seeds.length === 2 ? ' Seeds for both in bag.'
    : seeds.length ? ' ' + seeds[0] + ' in bag.' : '';
  return 'For both recipes, add ' + missing.join(' + ') + '.' + hint;
}

function updateShortfall(group: HTMLElement, text: string, missingSeeds: MaterialId[]) {
  let line = group.querySelector<HTMLElement>('.tonight-shortfall');
  if (!text) {
    line?.remove();
    group.querySelector('.tonight-garden')?.remove();
    return;
  }
  if (!line) group.append(line = el('div', 'catalog-sub tonight-shortfall'));
  if (line.textContent !== text) line.textContent = text;
  const seeds = missingSeeds.join(' ');
  if (line.dataset.seeds !== seeds) line.dataset.seeds = seeds;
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

/** The next evening among Other evenings. Keep today's guests in their own section.
 * The existing request forecast already accounts for the next arrival. Don't advance it again. */
export function nextRegularEvening(at: number, seen: SeenMap, others: ReturnType<typeof tonightRows>['others'], guests: Visitors) {
  const away = others.filter(row => !guests.some(g => g.regular === row.id && g.phase !== 'leave'));
  if (!away.length) return;
  for (let d = 1; d < 7; d++) {
    const weekday = (weekdayOf(at) + d) % 7;
    const entries = regularsOn(weekday, seen).flatMap(r => {
      const row = away.find(o => o.id === r.id);
      const item = row?.request ?? r.favourite;
      return row && (isFoodId(item) || isDrinkId(item)) ? [{ row, item, days: eveningsLabel(r) }] : [];
    });
    if (entries.length) return { day: WEEKDAY_NAMES[weekday]!, entries };
  }
}

/** Repeated menu refreshes should keep the same button under a finger, with the latest route. */
export function createTonightList() {
  let latest: ReturnType<typeof tonightRows>['today'] = [];
  let drawn: HTMLElement | undefined;
  let key = '';
  let chosen = '';
  let refresh: () => void;
  return function draw(list: HTMLElement, at: number, seen: SeenMap, rows: readonly RegularRow[], menu: readonly string[], prepare: PrepareFavourite | undefined, bag: Inventory['materials'], guests: Visitors) {
    const { today, others } = tonightRows(at, seen, rows, menu, prepare, guests);
    const evening = nextRegularEvening(at, seen, others, guests);
    if (list !== drawn || chosen !== evening?.day) chosen = '';
    refresh = () => draw(list, at, seen, rows, menu, prepare, bag, guests);
    const future = chosen && evening ? evening.entries.map(t => ({
      ...t, action: t.row.onMenu ? undefined : prepare?.(t.item),
    })) : [];
    const finds = requestedFinds(seen, rows, bag);
    const missingSeeds: MaterialId[] = [];
    const shortfall = jointShortfall(today, bag, missingSeeds);
    latest = [...today, ...future];
    const next = JSON.stringify([finds, evening?.day, chosen, today.length, latest.map(t => [t.row.id, t.row.request, t.row.timing, t.row.later, t.row.onMenu, t.action?.label]),
      others.map(r => [r.id, r.request, r.timing, r.onMenu])]);
    if (list === drawn && next === key) {
      // Changing only the crop counts must not replace a button under a finger.
      const group = list.querySelector<HTMLElement>('.regulars-tonight');
      if (group) updateShortfall(group, shortfall, missingSeeds);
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
        el('div', 'catalog-sub', 'They look when they sit down. You keep the item.'));
      for (const { id, name, item, ready, hint } of finds) {
        const line = el('div', 'catalog-row regular-row' + (ready ? ' on-menu' : ''));
        line.dataset.find = item;
        line.dataset.regular = id;
        const info = el('div', 'catalog-info');
        info.append(el('strong', 'catalog-name', name),
          el('span', 'catalog-sub', (ready ? 'In bag · ' : 'Bring · ') + getMaterialType(item).name + (hint ? ' · ' + hint : '')));
        line.append(iconBox(materialIconUrl(item)), info);
        group.append(line);
      }
      list.append(group);
    }
    const cards = (entries: typeof latest, ahead: boolean) => {
      const group = el('div', ahead ? 'regulars-ahead' : 'regulars-tonight');
      if (ahead) group.append(el('div', 'catalog-sub', 'Usual evening · Visits may vary.'));
      else group.append(el('strong', 'catalog-name', 'Tonight'));
      for (const { row, item, days, action } of entries) {
        const line = el('div', 'catalog-row regular-row' + (row.onMenu ? ' on-menu' : ''));
        if (row.request) line.dataset.request = item;
        else line.dataset.favourite = item;
        line.style.flexWrap = 'wrap';
        const info = el('div', 'catalog-info');
        info.style.flex = '1 1 125px';
        const name = getMaterialType(item).name;
        const regular = regularOf(row.id);
        const palate = regular && row.met ? regularPalate(regular) : '';
        info.append(el('strong', 'catalog-name', row.name),
          el('span', 'catalog-sub', row.request ? row.timing + ' · ' + name + (row.onMenu ? ' (on the menu)' : '')
            : row.onMenu ? name + ' on the menu' : 'Loves ' + name),
          el('span', 'catalog-sub', [days, palate].filter(Boolean).join(' · ')));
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
          const button = textButton(row.later ? action.label + ' · ' + name : action.label, () => {
            if (!list.contains(button)) return;
            const current = latest.find(t => t.row.id === row.id && t.item === item)?.action;
            if (current?.label === action.label) current.run();
          }, 'tonight-prepare');
          button.setAttribute('aria-label', [action.label, name, row.name].join(', '));
          line.append(button);
        }
        if (row.later) {
          const later = el('span', 'catalog-sub', 'Later · ' + getMaterialType(row.later).name);
          later.dataset.later = row.later;
          later.style.flexBasis = '100%';
          line.append(later);
        }
        group.append(line);
      }
      if (!ahead) updateShortfall(group, shortfall, missingSeeds);
      list.append(group);
      if (list.closest('details[open]')) showTonightFaces(group);
    };
    if (today.length) cards(today, false);
    if (today.length && others.length) list.append(el('strong', 'catalog-name', 'Other evenings'));
    if (evening) {
      const button = textButton((chosen ? 'Hide ' : 'Prepare for ') + evening.day, () => {
        if (!list.contains(button)) return;
        chosen = chosen ? '' : evening.day;
        refresh();
        const toggle = list.querySelector<HTMLButtonElement>('.regulars-plan-day');
        toggle?.focus({ preventScroll: true });
        toggle?.scrollIntoView({ block: chosen ? 'start' : 'nearest' });
      }, 'regulars-plan-day');
      button.setAttribute('aria-expanded', String(!!chosen));
      button.style.minHeight = '44px';
      list.append(button);
      if (future.length) cards(future, true);
    }
    for (const r of others) {
      if (future.some(t => t.row.id === r.id)) continue;
      const days = eveningsLabel(regularOf(r.id) ?? {});
      const text = r.request ? r.name + ' · ' + r.timing + ' · ' + getMaterialType(r.request).name + (r.onMenu ? ' (on the menu)' : '') : regularRowText(r);
      list.append(el('div', 'catalog-sub regular-row' + (r.onMenu ? ' on-menu' : ''), text + (days ? ' · ' + days : '')));
    }
  };
}
