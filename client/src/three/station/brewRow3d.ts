// THE BREW ROW (owner 27 Dec: "you just want to put your beer in a barrel", no minigame, no extra screen): a tap on an empty brewing barrel slides
// a low row of drinks up from the bottom, in the look of the station bag (stationBag3d.ts). One tap on a drink and it brews: the crops come out of
// the bag by themselves, the picture flies to the barrel, the row goes away. What cannot be brewed is grey, and a tap on it says what is missing.
// Hold (or right-click) shows the recipe: time, mugs, worth, where to get what is missing. Last brewed stands first. No rules here: the GameAPI decides.
import { brewCards, brewMs, brewMugsOf, getDrinkType, type Bonuses, type BrewCard, type DrinkId, type MaterialId, type SeenMap } from '@pixel-hotel/shared';
import { recipeViewer } from '../../api/recipeViewer.ts';
import type { AgainMemory } from '../../ui/againMemory.ts';
import { cookTimeText, needChip, recipeCraving, shortageLines } from '../../ui/cookingPanel.ts';
import { el } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { moneyWords } from '../../ui/moneyWord.ts';
import { guardPanelPress } from '../../ui/panelPress.ts';
import { cropWarning } from '../../ui/showFirst.ts';
import { buildSlot } from '../../ui/slot.ts';
import { audio3d } from '../audio/audio3d.ts';
import { haptic } from '../core/haptics3d.ts';
import { classifyPress, pressMs, TAP_MOVE_PX, TAP_MS } from '../core/mouseFeel.ts';
import { brewOrder, brewPurpose, brewWarning, missingLine } from './brewRowModel.ts';
import { flyPicture } from './stationBag3d.ts';
import './brewRow3d.css';

export interface BrewRowHooks {
  seen?(): SeenMap;
  /** The drink that goes with what the stove just got: it stands first once. */
  harvestDrink?(): DrinkId | undefined;
  skills?(): Bonuses;
  /** How long a brew started now takes (the first ones are short). */
  timeOf?(drink: DrinkId): number;
  craved?(drink: DrinkId): boolean;
  ingredientHint?(id: MaterialId): string | null;
  /** Event recipes show while this says their event runs. */
  eventDrinks?(): boolean;
  /** What each barrel brewed last. */
  again: AgainMemory<DrinkId>;
  /** Start it; false = refused. */
  start(barrelUid: number, drink: DrinkId): Promise<boolean>;
  /** It brews and the picture has landed. */
  done(): void;
  /** The barrel on screen (CSS px): the picture flies there. */
  anchor(barrelUid: number): { x: number; y: number } | null;
}

export interface BrewRow {
  readonly el: HTMLElement;
  readonly barrelUid: number | null;
  /** Before showing: the free barrel, and the drink you came for (it stands first). */
  open(barrelUid: number, drink?: DrinkId): void;
  /** What the player owns. */
  refresh(materials: Partial<Record<MaterialId, number>>): void;
}

export function createBrewRow(ui: HTMLElement, h: BrewRowHooks): BrewRow {
  const root = el('div', 'station-bag brew-row');
  root.dataset.station = 'barrel';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Brewing barrel');
  const card = el('div', 'ui-panel br-card');
  card.hidden = true;
  const sheet = el('div', 'ui-panel panel-frame sb-sheet');
  const head = el('div', 'sb-head');
  const line = el('div', 'sb-line');
  line.setAttribute('role', 'status');
  head.append(line, el('span', 'sb-more panel-strip'));
  const row = el('div', 'br-row');
  sheet.append(head, row);
  root.append(card, sheet);
  ui.append(root);
  guardPanelPress(sheet);

  let uid: number | null = null;
  let wanted: DrinkId | undefined;
  let materials: Partial<Record<MaterialId, number>> = {};
  let cards: BrewCard[] = [];
  /** Set by the first tap: from then on nothing moves under the finger. */
  let order: DrinkId[] | null = null;
  let said = '';
  /** The drink whose last crop a guest hopes for: the second tap brews it. */
  const warning = brewWarning();
  let busy = false;
  let drawn = '';

  const nameOf = (id: DrinkId): string => getDrinkType(id).name;
  const draw = (): void => {
    const all = brewCards(materials, h.eventDrinks?.() ?? false, recipeViewer());
    cards = brewOrder(all, order ?? [wanted, h.harvestDrink?.(), h.again.last(uid)], order === null);
    line.textContent = said || (cards.some((c) => c.can) ? 'Tap a drink to brew it. Hold it for the recipe.' : 'Missing ingredients. Tap a drink to see what you need.');
    const craved = cards.map((c) => h.craved?.(c.id) ?? false);
    const key = JSON.stringify([cards, craved]);
    if (key === drawn) return;
    drawn = key;
    const left = row.scrollLeft;
    row.replaceChildren(...cards.map((c, i) => {
      const b = buildSlot({ cls: `br-item ${c.can ? 'can' : 'cant'}`, icon: materialIconUrl(c.id), name: nameOf(c.id), label: `${nameOf(c.id)}. ${c.can ? 'Tap to brew' : missingLine(c.inputs)}`, marks: craved[i] ? [el('span', 'br-star', '★')] : [] });
      b.dataset.id = c.id;
      b.setAttribute('aria-disabled', String(!c.can));
      const needs = el('span', 'br-needs');
      for (const n of c.inputs) needs.append(needChip(n.id, n.have, n.need));
      b.append(needs);
      return b;
    }));
    row.scrollLeft = left;
  };
  const say = (text: string): void => {
    said = text;
    draw();
  };

  const cellOf = (id: string): HTMLElement | null => row.querySelector(`[data-id="${id}"]`);
  async function brew(id: DrinkId): Promise<void> {
    const c = cards.find((x) => x.id === id);
    if (busy || uid === null || !c) return;
    order ??= cards.map((x) => x.id);
    if (!c.can) {
      warning.clear();
      const b = cellOf(id);
      b?.classList.remove('no');
      void b?.offsetWidth;
      b?.classList.add('no');
      return say(`${nameOf(id)}: ${missingLine(c.inputs, h.ingredientHint)}`);
    }
    const hint = cropWarning(h.seen?.(), materials)(getDrinkType(id).inputs);
    if (warning.tap(id, hint)) {
      return say(`${hint}. Tap again to brew it.`);
    }
    busy = true;
    haptic('tap');
    audio3d.sfx('click');
    const at = uid;
    const cell = cellOf(id);
    cell?.classList.add('go');
    const to = h.anchor(at);
    const flight = cell && to ? flyPicture(root, materialIconUrl(id), (cell.querySelector('.slot-icon') ?? cell).getBoundingClientRect(), new DOMRect(to.x - 22, to.y - 22, 44, 44)) : null;
    const [ok] = await Promise.all([h.start(at, id).catch(() => false), flight]);
    busy = false;
    cell?.classList.remove('go');
    if (uid !== at) return;
    if (ok) h.done();
    else say('That did not work. Is the barrel still free?');
  }

  // ---- Hold = the recipe. It stays until the next press.
  const hideCard = (): void => { card.hidden = true; };
  const showCard = (id: DrinkId): void => {
    const c = cards.find((x) => x.id === id);
    if (!c) return;
    if (warning.preview(id)) say('');
    const d = getDrinkType(id);
    const skills = h.skills?.();
    const own = materials[id] ?? 0;
    const needs = el('div', 'recipe-needs');
    for (const n of c.inputs) needs.append(needChip(n.id, n.have, n.need));
    const top = el('div', 'br-top');
    const img = el('img');
    img.src = materialIconUrl(id);
    img.alt = '';
    const words = el('div');
    const purpose = brewPurpose(id, h.seen?.() ?? {});
    words.append(
      el('strong', 'br-name', own > 0 ? `${d.name} (${own} in bag)` : d.name),
      ...(purpose ? [el('div', '', purpose)] : []),
      el('div', '', `${brewMugsOf(c.mugs, skills)} mugs in ${cookTimeText(h.timeOf?.(id) ?? brewMs(id, skills))}`),
      el('div', '', `One mug is worth ${c.value} ${moneyWords()}.${d.tip > 0 ? ' Guests tip extra.' : ''}`),
    );
    top.append(img, words);
    const hint = cropWarning(h.seen?.(), materials)(d.inputs);
    card.replaceChildren(top, needs, ...shortageLines(c.inputs, h.ingredientHint), ...(h.craved?.(id) ? [recipeCraving(d.name)] : []), ...(hint ? [el('div', '', hint)] : []));
    card.style.bottom = `${sheet.offsetHeight + 8}px`;
    card.hidden = false;
    haptic('tap');
  };
  let press: { x: number; y: number; stamp: number; now: number; timer: number } | null = null;
  /** The click that ends a hold or a drag brews nothing. */
  let held = false;
  let tapped = false;
  const letGo = (): void => {
    window.clearTimeout(press?.timer);
    press = null;
  };
  const itemAt = (e: Event): DrinkId | undefined => (e.target as HTMLElement).closest<HTMLElement>('.br-item')?.dataset.id as DrinkId | undefined;
  root.addEventListener('pointerdown', hideCard, true);
  row.addEventListener('pointerdown', (e) => {
    letGo();
    held = false;
    tapped = false;
    const id = itemAt(e);
    if (!id || e.button !== 0) return;
    press = { x: e.clientX, y: e.clientY, stamp: e.timeStamp, now: performance.now(), timer: window.setTimeout(() => {
      letGo();
      held = true;
      showCard(id);
    }, TAP_MS) };
  });
  row.addEventListener('pointermove', (e) => {
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) >= TAP_MOVE_PX) {
      letGo();
      held = true;
    }
  });
  row.addEventListener('pointerup', (e) => {
    // A busy frame can delay the hold timer until after the release.
    tapped = !!press && classifyPress(Math.hypot(e.clientX - press.x, e.clientY - press.y),
      pressMs(press.stamp, e.timeStamp, press.now, performance.now()), true) === 'tap';
    letGo();
  });
  for (const t of ['pointercancel', 'pointerleave'] as const) row.addEventListener(t, letGo);
  row.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const id = itemAt(e);
    if (id && !held) showCard(id);
  });
  row.addEventListener('scroll', () => {
    letGo();
    hideCard();
  }, { passive: true });
  row.addEventListener('click', (e) => {
    const id = itemAt(e);
    if (id && (e.detail === 0 || tapped)) void brew(id);
    tapped = false;
    held = false;
  });
  // A mouse wheel turns the row.
  row.addEventListener('wheel', (e) => {
    if (e.deltaX || row.scrollWidth <= row.clientWidth) return;
    e.preventDefault();
    row.scrollLeft += e.deltaY;
  }, { passive: false });

  return {
    el: root,
    get barrelUid() { return uid; },
    open(u, drink) {
      uid = u;
      wanted = drink;
      order = null;
      said = '';
      warning.clear();
      drawn = '';
      hideCard();
      draw();
      row.scrollLeft = 0;
    },
    refresh(m) {
      materials = m;
      if (uid !== null) draw();
    },
  };
}
